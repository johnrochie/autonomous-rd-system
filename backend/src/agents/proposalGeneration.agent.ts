import { BaseAgent, AgentExecutionResult } from './base.agent';
import { proposalGenerationService, ProposalInput } from '../services/proposalGeneration.service';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class ProposalGenerationAgent extends BaseAgent {
  constructor() {
    super('PROPOSAL');
  }

  async execute(): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    this.logger.info('Starting proposal generation agent');

    try {
      // Get high-priority leads without proposals
      const leadsForProposals = await prisma.lead.findMany({
        where: {
          priority: {
            in: ['HIGH', 'CRITICAL'],
          },
          status: 'NEW',
          proposal: null,
        },
        include: {
          business: {
            include: {
              websiteAnalysis: true,
            },
          },
        },
        take: 5, // Limit to 5 per execution (AI API costs)
        orderBy: [
          { priority: 'desc' },
          { score: 'desc' },
        ],
      });

      if (leadsForProposals.length === 0) {
        this.logger.info('No high-priority leads need proposals');
        const duration = this.calculateDuration(startTime);
        
        await this.logExecution('SUCCESS', 0, 0, { message: 'No high-priority leads need proposals' });
        
        return {
          success: true,
          itemsProcessed: 0,
          itemsFailed: 0,
          details: { message: 'No high-priority leads need proposals' },
          duration,
        };
      }

      this.logger.info(`Generating proposals for ${leadsForProposals.length} leads`);

      const { processed, failed } = await this.batchProcess(
        leadsForProposals,
        lead => this.generateProposalForLead(lead),
        2, // Process 2 at a time (AI rate limiting)
        3000 // 3 second delay between AI calls
      );

      const duration = this.calculateDuration(startTime);
      const successCount = processed.filter(r => r.success).length;
      const failCount = failed.length + processed.filter(r => !r.success).length;

      // Calculate total proposal value
      const generatedProposals = await prisma.proposal.findMany({
        where: {
          leadId: {
            in: processed.filter(r => r.success).map(r => r.leadId),
          },
        },
      });

      const totalProposalValue = generatedProposals.reduce((sum, proposal) => sum + proposal.investment, 0);

      await this.logExecution(
        failCount === 0 ? 'SUCCESS' : successCount > 0 ? 'PARTIAL_SUCCESS' : 'FAILED',
        successCount,
        failCount,
        {
          generated: successCount,
          failed: failCount,
          totalProposalValue,
          leads: leadsForProposals.map(l => ({ id: l.id, businessName: l.business.name, score: l.score })),
        }
      );

      this.logger.info('Proposal generation agent completed', {
        duration,
        generated: successCount,
        failed: failCount,
        totalProposalValue: `€${totalProposalValue}`,
      });

      return {
        success: successCount > 0,
        itemsProcessed: successCount,
        itemsFailed: failCount,
        details: {
          generated: successCount,
          failed: failCount,
          totalProposalValue,
          results: processed,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Proposal generation agent failed', { error, duration });
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsFailed: 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
      };
    }
  }

  private async generateProposalForLead(lead: any): Promise<{
    success: boolean;
    leadId: string;
    businessName: string;
    proposalId?: string;
    investment?: number;
    error?: string;
  }> {
    try {
      if (!lead.business.websiteAnalysis) {
        throw new Error('No website analysis available for proposal generation');
      }

      this.logger.info(`Generating proposal for ${lead.business.name}`);

      const proposalInput: ProposalInput = {
        businessName: lead.business.name,
        businessType: lead.business.businessType,
        city: lead.business.city,
        leadScore: {
          score: lead.score,
          priority: lead.priority,
          dealValue: lead.dealValue,
          confidence: lead.confidence,
          websiteQuality: lead.websiteQuality,
          businessSize: lead.businessSize,
          industryPotential: lead.industryPotential,
          locationScore: lead.locationScore,
        },
        websiteAnalysis: {
          url: lead.business.websiteAnalysis.url,
          screenshotPath: lead.business.websiteAnalysis.screenshotPath || undefined,
          statusCode: lead.business.websiteAnalysis.statusCode || 0,
          loadTime: lead.business.websiteAnalysis.loadTime || 0,
          hasContactForm: lead.business.websiteAnalysis.hasContactForm,
          hasBookingSystem: lead.business.websiteAnalysis.hasBookingSystem,
          hasEcommerce: lead.business.websiteAnalysis.hasEcommerce,
          mobileFriendly: lead.business.websiteAnalysis.mobileFriendly,
          seoScore: lead.business.websiteAnalysis.seoScore || 0,
          performanceScore: lead.business.websiteAnalysis.performanceScore || 0,
          accessibilityScore: lead.business.websiteAnalysis.accessibilityScore || 0,
          technologies: lead.business.websiteAnalysis.technologies,
          pageTitle: lead.business.websiteAnalysis.pageTitle || undefined,
          metaDescription: lead.business.websiteAnalysis.metaDescription || undefined,
          wordCount: lead.business.websiteAnalysis.wordCount || 0,
          hasBlog: lead.business.websiteAnalysis.hasBlog,
          hasPortfolio: lead.business.websiteAnalysis.hasPortfolio,
          hasTestimonials: lead.business.websiteAnalysis.hasTestimonials,
          issues: lead.business.websiteAnalysis.issues,
          recommendations: lead.business.websiteAnalysis.recommendations,
        },
      };

      const generatedProposal = await proposalGenerationService.generateProposal(proposalInput);

      // Save proposal to database
      const proposal = await prisma.proposal.create({
        data: {
          leadId: lead.id,
          title: generatedProposal.title,
          content: generatedProposal.content,
          summary: generatedProposal.summary,
          services: generatedProposal.services,
          timeline: generatedProposal.timeline,
          investment: generatedProposal.investment,
          paymentTerms: generatedProposal.paymentTerms,
          generatedBy: generatedProposal.generatedBy as any,
          model: generatedProposal.model,
          tokensUsed: generatedProposal.tokensUsed,
          status: 'DRAFT',
        },
      });

      // Update lead status
      await prisma.lead.update({
        where: { id: lead.id },
        data: { status: 'PROPOSAL_SENT' },
      });

      this.logger.info(`Successfully generated proposal for ${lead.business.name}`, {
        proposalId: proposal.id,
        investment: proposal.investment,
        generatedBy: generatedProposal.generatedBy,
      });

      return {
        success: true,
        leadId: lead.id,
        businessName: lead.business.name,
        proposalId: proposal.id,
        investment: proposal.investment,
      };
    } catch (error) {
      this.logger.error(`Failed to generate proposal for ${lead.business.name}`, {
        error,
        leadId: lead.id,
      });

      return {
        success: false,
        leadId: lead.id,
        businessName: lead.business.name,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async generateSpecificProposal(leadId: string): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    
    try {
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        include: {
          business: {
            include: {
              websiteAnalysis: true,
            },
          },
          proposal: true,
        },
      });

      if (!lead) {
        throw new Error(`Lead not found: ${leadId}`);
      }

      if (!lead.business.websiteAnalysis) {
        throw new Error(`Business has no website analysis: ${lead.business.name}`);
      }

      this.logger.info(`Generating specific proposal for ${lead.business.name}`);

      const proposalInput: ProposalInput = {
        businessName: lead.business.name,
        businessType: lead.business.businessType,
        city: lead.business.city,
        leadScore: {
          score: lead.score,
          priority: lead.priority,
          dealValue: lead.dealValue,
          confidence: lead.confidence,
          websiteQuality: lead.websiteQuality,
          businessSize: lead.businessSize,
          industryPotential: lead.industryPotential,
          locationScore: lead.locationScore,
        },
        websiteAnalysis: {
          url: lead.business.websiteAnalysis.url,
          screenshotPath: lead.business.websiteAnalysis.screenshotPath || undefined,
          statusCode: lead.business.websiteAnalysis.statusCode || 0,
          loadTime: lead.business.websiteAnalysis.loadTime || 0,
          hasContactForm: lead.business.websiteAnalysis.hasContactForm,
          hasBookingSystem: lead.business.websiteAnalysis.hasBookingSystem,
          hasEcommerce: lead.business.websiteAnalysis.hasEcommerce,
          mobileFriendly: lead.business.websiteAnalysis.mobileFriendly,
          seoScore: lead.business.websiteAnalysis.seoScore || 0,
          performanceScore: lead.business.websiteAnalysis.performanceScore || 0,
          accessibilityScore: lead.business.websiteAnalysis.accessibilityScore || 0,
          technologies: lead.business.websiteAnalysis.technologies,
          pageTitle: lead.business.websiteAnalysis.pageTitle || undefined,
          metaDescription: lead.business.websiteAnalysis.metaDescription || undefined,
          wordCount: lead.business.websiteAnalysis.wordCount || 0,
          hasBlog: lead.business.websiteAnalysis.hasBlog,
          hasPortfolio: lead.business.websiteAnalysis.hasPortfolio,
          hasTestimonials: lead.business.websiteAnalysis.hasTestimonials,
          issues: lead.business.websiteAnalysis.issues,
          recommendations: lead.business.websiteAnalysis.recommendations,
        },
      };

      const generatedProposal = await proposalGenerationService.generateProposal(proposalInput);

      let proposal;
      if (lead.proposal) {
        // Update existing proposal
        proposal = await prisma.proposal.update({
          where: { id: lead.proposal.id },
          data: {
            title: generatedProposal.title,
            content: generatedProposal.content,
            summary: generatedProposal.summary,
            services: generatedProposal.services,
            timeline: generatedProposal.timeline,
            investment: generatedProposal.investment,
            paymentTerms: generatedProposal.paymentTerms,
            generatedBy: generatedProposal.generatedBy as any,
            model: generatedProposal.model,
            tokensUsed: generatedProposal.tokensUsed,
            status: 'DRAFT',
            updatedAt: new Date(),
          },
        });
      } else {
        // Create new proposal
        proposal = await prisma.proposal.create({
          data: {
            leadId: lead.id,
            title: generatedProposal.title,
            content: generatedProposal.content,
            summary: generatedProposal.summary,
            services: generatedProposal.services,
            timeline: generatedProposal.timeline,
            investment: generatedProposal.investment,
            paymentTerms: generatedProposal.paymentTerms,
            generatedBy: generatedProposal.generatedBy as any,
            model: generatedProposal.model,
            tokensUsed: generatedProposal.tokensUsed,
            status: 'DRAFT',
          },
        });

        // Update lead status if this is the first proposal
        await prisma.lead.update({
          where: { id: lead.id },
          data: { status: 'PROPOSAL_SENT' },
        });
      }

      const duration = this.calculateDuration(startTime);
      
      await this.logExecution(
        'SUCCESS',
        1,
        0,
        {
          leadId,
          businessName: lead.business.name,
          proposalId: proposal.id,
          investment: proposal.investment,
          generatedBy: generatedProposal.generatedBy,
        }
      );

      this.logger.info(`Successfully generated specific proposal for ${lead.business.name}`, {
        proposalId: proposal.id,
        investment: proposal.investment,
      });

      return {
        success: true,
        itemsProcessed: 1,
        itemsFailed: 0,
        details: {
          leadId,
          businessName: lead.business.name,
          proposalId: proposal.id,
          investment: proposal.investment,
          generatedBy: generatedProposal.generatedBy,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Failed to generate specific proposal', { error, leadId });
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsFailed: 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
      };
    }
  }
}

export const proposalGenerationAgent = new ProposalGenerationAgent();