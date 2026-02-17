import { BaseAgent, AgentExecutionResult } from './base.agent';
import { websiteAnalysisService, WebsiteAnalysisResult } from '../services/websiteAnalysis.service';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class WebsiteAnalysisAgent extends BaseAgent {
  constructor() {
    super('ANALYSIS');
  }

  async execute(): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    this.logger.info('Starting website analysis agent');

    try {
      // Get pending businesses (those without analysis)
      const pendingBusinesses = await prisma.business.findMany({
        where: {
          status: 'PENDING',
          website: {
            not: null,
          },
          websiteAnalysis: null,
        },
        take: 10, // Limit to 10 per execution to avoid timeout
        orderBy: {
          discoveredAt: 'asc',
        },
      });

      if (pendingBusinesses.length === 0) {
        this.logger.info('No pending businesses for analysis');
        const duration = this.calculateDuration(startTime);
        
        await this.logExecution('SUCCESS', 0, 0, { message: 'No pending businesses' });
        
        return {
          success: true,
          itemsProcessed: 0,
          itemsFailed: 0,
          details: { message: 'No pending businesses for analysis' },
          duration,
        };
      }

      this.logger.info(`Analyzing ${pendingBusinesses.length} websites`);

      const { processed, failed } = await this.batchProcess(
        pendingBusinesses,
        business => this.analyzeBusinessWebsite(business),
        3, // Process 3 at a time
        2000 // 2 second delay between batches
      );

      const duration = this.calculateDuration(startTime);
      const successCount = processed.filter(r => r.success).length;
      const failCount = failed.length + processed.filter(r => !r.success).length;

      await this.logExecution(
        failCount === 0 ? 'SUCCESS' : successCount > 0 ? 'PARTIAL_SUCCESS' : 'FAILED',
        successCount,
        failCount,
        {
          analyzed: successCount,
          failed: failCount,
          businesses: pendingBusinesses.map(b => ({ id: b.id, name: b.name })),
        }
      );

      this.logger.info('Website analysis agent completed', {
        duration,
        analyzed: successCount,
        failed: failCount,
      });

      return {
        success: successCount > 0,
        itemsProcessed: successCount,
        itemsFailed: failCount,
        details: {
          analyzed: successCount,
          failed: failCount,
          results: processed,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Website analysis agent failed', { error, duration });
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsFailed: 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
      };
    }
  }

  private async analyzeBusinessWebsite(business: any): Promise<{
    success: boolean;
    businessId: string;
    businessName: string;
    analysis?: WebsiteAnalysisResult;
    error?: string;
  }> {
    try {
      if (!business.website) {
        throw new Error('No website URL available');
      }

      this.logger.info(`Analyzing website: ${business.website} for ${business.name}`);

      const analysis = await websiteAnalysisService.analyzeWebsite(business.website);

      // Save analysis to database
      await prisma.websiteAnalysis.create({
        data: {
          businessId: business.id,
          url: business.website,
          screenshotPath: analysis.screenshotPath,
          statusCode: analysis.statusCode,
          loadTime: analysis.loadTime,
          hasContactForm: analysis.hasContactForm,
          hasBookingSystem: analysis.hasBookingSystem,
          hasEcommerce: analysis.hasEcommerce,
          mobileFriendly: analysis.mobileFriendly,
          seoScore: analysis.seoScore,
          performanceScore: analysis.performanceScore,
          accessibilityScore: analysis.accessibilityScore,
          technologies: analysis.technologies,
          pageTitle: analysis.pageTitle,
          metaDescription: analysis.metaDescription,
          wordCount: analysis.wordCount,
          hasBlog: analysis.hasBlog,
          hasPortfolio: analysis.hasPortfolio,
          hasTestimonials: analysis.hasTestimonials,
          issues: analysis.issues,
          recommendations: analysis.recommendations,
        },
      });

      // Update business status
      await prisma.business.update({
        where: { id: business.id },
        data: { status: 'ANALYZED' },
      });

      this.logger.info(`Successfully analyzed website for ${business.name}`, {
        seoScore: analysis.seoScore,
        performanceScore: analysis.performanceScore,
      });

      return {
        success: true,
        businessId: business.id,
        businessName: business.name,
        analysis,
      };
    } catch (error) {
      this.logger.error(`Failed to analyze website for ${business.name}`, {
        error,
        website: business.website,
      });

      // Mark as analyzed even if failed to prevent infinite retries
      await prisma.business.update({
        where: { id: business.id },
        data: { status: 'ANALYZED' },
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

  async analyzeSpecificWebsite(businessId: string): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    
    try {
      const business = await prisma.business.findUnique({
        where: { id: businessId },
        include: { websiteAnalysis: true },
      });

      if (!business) {
        throw new Error(`Business not found: ${businessId}`);
      }

      if (!business.website) {
        throw new Error(`Business has no website: ${business.name}`);
      }

      this.logger.info(`Analyzing specific website: ${business.website}`);

      const analysis = await websiteAnalysisService.analyzeWebsite(business.website);

      // Update or create analysis
      if (business.websiteAnalysis) {
        await prisma.websiteAnalysis.update({
          where: { id: business.websiteAnalysis.id },
          data: {
            url: business.website,
            screenshotPath: analysis.screenshotPath,
            statusCode: analysis.statusCode,
            loadTime: analysis.loadTime,
            hasContactForm: analysis.hasContactForm,
            hasBookingSystem: analysis.hasBookingSystem,
            hasEcommerce: analysis.hasEcommerce,
            mobileFriendly: analysis.mobileFriendly,
            seoScore: analysis.seoScore,
            performanceScore: analysis.performanceScore,
            accessibilityScore: analysis.accessibilityScore,
            technologies: analysis.technologies,
            pageTitle: analysis.pageTitle,
            metaDescription: analysis.metaDescription,
            wordCount: analysis.wordCount,
            hasBlog: analysis.hasBlog,
            hasPortfolio: analysis.hasPortfolio,
            hasTestimonials: analysis.hasTestimonials,
            issues: analysis.issues,
            recommendations: analysis.recommendations,
            analyzedAt: new Date(),
          },
        });
      } else {
        await prisma.websiteAnalysis.create({
          data: {
            businessId: business.id,
            url: business.website,
            screenshotPath: analysis.screenshotPath,
            statusCode: analysis.statusCode,
            loadTime: analysis.loadTime,
            hasContactForm: analysis.hasContactForm,
            hasBookingSystem: analysis.hasBookingSystem,
            hasEcommerce: analysis.hasEcommerce,
            mobileFriendly: analysis.mobileFriendly,
            seoScore: analysis.seoScore,
            performanceScore: analysis.performanceScore,
            accessibilityScore: analysis.accessibilityScore,
            technologies: analysis.technologies,
            pageTitle: analysis.pageTitle,
            metaDescription: analysis.metaDescription,
            wordCount: analysis.wordCount,
            hasBlog: analysis.hasBlog,
            hasPortfolio: analysis.hasPortfolio,
            hasTestimonials: analysis.hasTestimonials,
            issues: analysis.issues,
            recommendations: analysis.recommendations,
          },
        });
      }

      // Update business status
      await prisma.business.update({
        where: { id: business.id },
        data: { status: 'ANALYZED' },
      });

      const duration = this.calculateDuration(startTime);
      
      await this.logExecution(
        'SUCCESS',
        1,
        0,
        {
          businessId: business.id,
          businessName: business.name,
          analysis: {
            seoScore: analysis.seoScore,
            performanceScore: analysis.performanceScore,
            accessibilityScore: analysis.accessibilityScore,
          },
        }
      );

      this.logger.info(`Successfully analyzed specific website for ${business.name}`);

      return {
        success: true,
        itemsProcessed: 1,
        itemsFailed: 0,
        details: {
          businessId: business.id,
          businessName: business.name,
          analysis,
        },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Failed to analyze specific website', { error, businessId });
      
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

export const websiteAnalysisAgent = new WebsiteAnalysisAgent();