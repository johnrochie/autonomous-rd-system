import { BaseAgent, AgentExecutionResult } from './base.agent';
import { leadScoringService, LeadScoringInput } from '../services/leadScoring.service';
import { PrismaClient } from '@prisma/client';
import { BusinessType } from '../../../shared/src/types/business';

const prisma = new PrismaClient();

export class LeadScoringAgent extends BaseAgent {
  constructor() {
    super('SCORING');
  }

  async execute(): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    this.logger.info('Starting lead scoring agent');

    try {
      // Get analyzed businesses without leads
      const businessesToScore = await prisma.business.findMany({
        where: {
          status: 'ANALYZED',
          websiteAnalysis: {
            isNot: null,
          },
          lead: null,
        },
        include: {
          websiteAnalysis: true,
        },
        take: 20, // Limit per execution
        orderBy: {
          analyzedAt: 'desc',
        },
      });

      if (businessesToScore.length === 0) {
        this.logger.info('No businesses need scoring');
        const duration = this.calculateDuration(startTime);
        
        await this.logExecution('SUCCESS', 0, 0, { message: 'No businesses need scoring' });
        
        return {
          success: true,
          itemsProcessed: 0,
          itemsFailed: 0,
          details: { message: 'No businesses need scoring' },
          duration,
        };
      }

      this.logger.info(`Scoring ${businessesToScore.length} leads`);

      const { processed, failed } = await this.batchProcess(
        businessesToScore,
        business => this.scoreBusinessLead(business),
        5, // Process 5 at a time
        1000 // 1 second delay between batches
      );

      const duration = this.calculateDuration(startTime);
      const successCount = processed.filter(r => r.success).length;
      const failCount = failed.length + processed.filter(r => !r.success).length;

      // Calculate pipeline value
      const scoredLeads = await prisma.lead.findMany({
        where: {
          businessId: {
            in: processed.filter(r => r.success).map(r => r.businessId),
          },
        },
      });

      const pipelineValue = scoredLeads.reduce((sum, lead) => sum + lead.dealValue, 0);
      const avgScore = scoredLeads.length > 0 
        ? scoredLeads.reduce((sum, lead) => sum + lead.score, 0) / scoredLeads.length
        : 0;

      await this.logExecution(
        failCount === 0 ? 'SUCCESS' : successCount > 0 ? 'PARTIAL_SUCCESS' : 'FAILED',
        successCount,
        failCount,
        {
          scored: successCount,
          failed: failCount,
          pipelineValue,
          avgScore: Math.round(avgScore * 10) / 10,
          businesses: businessesToScore.map(b => ({ id: b.id, name: b.name })),
        }
      );

      this.logger.info('Lead scoring agent completed', {
        duration,
        scored: successCount,
        failed: failCount,
        pipelineValue: `€${pipelineValue}`,
        avgScore,
      });

      return {
        success: successCount > 0,
        itemsProcessed: successCount,
        itemsFailed: failCount,
        details: {
          scored: successCount,
          failed: failCount,
          pipelineValue,
          avgScore,
          results: processed,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Lead scoring agent failed', { error, duration });
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsFailed: 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
      };
    }
  }

  private async scoreBusinessLead(business: any): Promise<{
    success: boolean;
    businessId: string;
    businessName: string;
    score?: number;
    dealValue?: number;
    priority?: string;
    error?: string;
  }> {
    try {
      if (!business.websiteAnalysis) {
        throw new Error('No website analysis available');
      }

      this.logger.info(`Scoring lead for ${business.name}`);

      const scoringInput: LeadScoringInput = {
        websiteAnalysis: {
          url: business.websiteAnalysis.url,
          screenshotPath: business.websiteAnalysis.screenshotPath || undefined,
          statusCode: business.websiteAnalysis.statusCode || 0,
          loadTime: business.websiteAnalysis.loadTime || 0,
          hasContactForm: business.websiteAnalysis.hasContactForm,
          hasBookingSystem: business.websiteAnalysis.hasBookingSystem,
          hasEcommerce: business.websiteAnalysis.hasEcommerce,
          mobileFriendly: business.websiteAnalysis.mobileFriendly,
          seoScore: business.websiteAnalysis.seoScore || 0,
          performanceScore: business.websiteAnalysis.performanceScore || 0,
          accessibilityScore: business.websiteAnalysis.accessibilityScore || 0,
          technologies: business.websiteAnalysis.technologies,
          pageTitle: business.websiteAnalysis.pageTitle || undefined,
          metaDescription: business.websiteAnalysis.metaDescription || undefined,
          wordCount: business.websiteAnalysis.wordCount || 0,
          hasBlog: business.websiteAnalysis.hasBlog,
          hasPortfolio: business.websiteAnalysis.hasPortfolio,
          hasTestimonials: business.websiteAnalysis.hasTestimonials,
          issues: business.websiteAnalysis.issues,
          recommendations: business.websiteAnalysis.recommendations,
        },
        businessType: business.businessType as BusinessType,
        city: business.city,
        rating: business.rating || undefined,
        totalReviews: business.totalReviews || undefined,
      };

      const leadScore = leadScoringService.calculateScore(scoringInput);

      // Save lead to database
      await prisma.lead.create({
        data: {
          businessId: business.id,
          score: leadScore.score,
          priority: leadScore.priority,
          dealValue: leadScore.dealValue,
          confidence: leadScore.confidence,
          websiteQuality: leadScore.websiteQuality,
          businessSize: leadScore.businessSize,
          industryPotential: leadScore.industryPotential,
          locationScore: leadScore.locationScore,
          status: 'NEW',
          scoredAt: new Date(),
        },
      });

      // Update business status
      await prisma.business.update({
        where: { id: business.id },
        data: { status: 'SCORED' },
      });

      this.logger.info(`Successfully scored lead for ${business.name}`, {
        score: leadScore.score,
        priority: leadScore.priority,
        dealValue: leadScore.dealValue,
      });

      return {
        success: true,
        businessId: business.id,
        businessName: business.name,
        score: leadScore.score,
        dealValue: leadScore.dealValue,
        priority: leadScore.priority,
      };
    } catch (error) {
      this.logger.error(`Failed to score lead for ${business.name}`, {
        error,
        businessId: business.id,
      });

      // Mark as scored even if failed to prevent infinite retries
      await prisma.business.update({
        where: { id: business.id },
        data: { status: 'SCORED' },
      }).catch(() => {
        // Ignore update errors
      });

      return {
        success: false,
        businessId: business.id,
        businessName: business.name,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async rescoreLead(leadId: string): Promise<AgentExecutionResult> {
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
        },
      });

      if (!lead) {
        throw new Error(`Lead not found: ${leadId}`);
      }

      if (!lead.business.websiteAnalysis) {
        throw new Error(`Business has no website analysis: ${lead.business.name}`);
      }

      this.logger.info(`Re-scoring lead for ${lead.business.name}`);

      const scoringInput: LeadScoringInput = {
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
        businessType: lead.business.businessType as BusinessType,
        city: lead.business.city,
        rating: lead.business.rating || undefined,
        totalReviews: lead.business.totalReviews || undefined,
      };

      const newScore = leadScoringService.calculateScore(scoringInput);

      // Update lead with new score
      await prisma.lead.update({
        where: { id: leadId },
        data: {
          score: newScore.score,
          priority: newScore.priority,
          dealValue: newScore.dealValue,
          confidence: newScore.confidence,
          websiteQuality: newScore.websiteQuality,
          businessSize: newScore.businessSize,
          industryPotential: newScore.industryPotential,
          locationScore: newScore.locationScore,
          updatedAt: new Date(),
        },
      });

      const duration = this.calculateDuration(startTime);
      
      await this.logExecution(
        'SUCCESS',
        1,
        0,
        {
          leadId,
          businessName: lead.business.name,
          oldScore: lead.score,
          newScore: newScore.score,
          oldDealValue: lead.dealValue,
          newDealValue: newScore.dealValue,
        }
      );

      this.logger.info(`Successfully re-scored lead for ${lead.business.name}`, {
        oldScore: lead.score,
        newScore: newScore.score,
        change: newScore.score - lead.score,
      });

      return {
        success: true,
        itemsProcessed: 1,
        itemsFailed: 0,
        details: {
          leadId,
          businessName: lead.business.name,
          oldScore: lead.score,
          newScore: newScore.score,
          oldDealValue: lead.dealValue,
          newDealValue: newScore.dealValue,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Failed to re-score lead', { error, leadId });
      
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

export const leadScoringAgent = new LeadScoringAgent();