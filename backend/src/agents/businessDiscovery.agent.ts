import { BaseAgent, AgentExecutionResult } from './base.agent';
import { businessDiscoveryService } from '../services/businessDiscovery.service';
import { PrismaClient } from '@prisma/client';
import config from '../config';
import { BusinessType } from '../../../shared/src/types/business';

const prisma = new PrismaClient();

export class BusinessDiscoveryAgent extends BaseAgent {
  constructor() {
    super('DISCOVERY');
  }

  async execute(): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    this.logger.info('Starting business discovery agent');

    try {
      const cities = config.TARGET_CITIES;
      const businessTypes = config.BUSINESS_TYPES as BusinessType[];
      
      let totalDiscovered = 0;
      let totalFailed = 0;
      const discoveryDetails: any[] = [];

      for (const city of cities) {
        for (const businessType of businessTypes) {
          try {
            this.logger.info(`Discovering ${businessType} businesses in ${city}`);
            
            const result = await businessDiscoveryService.discoverBusinesses(
              city,
              businessType,
              20 // Limit per city/type
            );

            const savedBusinesses = await this.saveDiscoveredBusinesses(
              result.businesses,
              city,
              businessType
            );

            discoveryDetails.push({
              city,
              businessType,
              discovered: result.businesses.length,
              saved: savedBusinesses.saved,
              skipped: savedBusinesses.skipped,
              failed: savedBusinesses.failed,
            });

            totalDiscovered += savedBusinesses.saved;
            totalFailed += savedBusinesses.failed;

            // Rate limiting between API calls
            await new Promise(resolve => setTimeout(resolve, 2000));
          } catch (error) {
            this.logger.error(`Failed to discover ${businessType} in ${city}`, { error });
            totalFailed++;
          }
        }
      }

      const duration = this.calculateDuration(startTime);
      
      await this.logExecution(
        totalFailed === 0 ? 'SUCCESS' : totalDiscovered > 0 ? 'PARTIAL_SUCCESS' : 'FAILED',
        totalDiscovered,
        totalFailed,
        discoveryDetails
      );

      this.logger.info('Business discovery agent completed', {
        duration,
        discovered: totalDiscovered,
        failed: totalFailed,
      });

      return {
        success: totalDiscovered > 0,
        itemsProcessed: totalDiscovered,
        itemsFailed: totalFailed,
        details: discoveryDetails,
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
      this.logger.error('Business discovery agent failed', { error, duration });
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsFailed: 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
      };
    }
  }

  private async saveDiscoveredBusinesses(
    businesses: any[],
    city: string,
    businessType: BusinessType
  ): Promise<{ saved: number; skipped: number; failed: number }> {
    let saved = 0;
    let skipped = 0;
    let failed = 0;

    for (const business of businesses) {
      try {
        // Check if business already exists
        const existingBusiness = await prisma.business.findFirst({
          where: {
            OR: [
              { googlePlaceId: business.place_id },
              { 
                AND: [
                  { name: business.name },
                  { city },
                  { businessType },
                ]
              }
            ]
          }
        });

        if (existingBusiness) {
          skipped++;
          continue;
        }

        // Extract website from business data
        let website = business.website;
        if (!website && business.formatted_address) {
          // Try to extract domain from name for mock data
          const cleanName = business.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          website = `https://www.${cleanName}.ie`;
        }

        // Create new business record
        await prisma.business.create({
          data: {
            name: business.name,
            address: business.formatted_address,
            city,
            country: 'Ireland',
            businessType,
            googlePlaceId: business.place_id,
            latitude: business.geometry?.location?.lat,
            longitude: business.geometry?.location?.lng,
            rating: business.rating,
            totalReviews: business.user_ratings_total,
            website,
            phone: business.international_phone_number,
            status: 'PENDING',
          },
        });

        saved++;
        this.logger.debug(`Saved business: ${business.name}`, { city, businessType });
      } catch (error) {
        failed++;
        this.logger.error(`Failed to save business: ${business.name}`, { error, business });
      }
    }

    return { saved, skipped, failed };
  }

  async discoverSpecificBusiness(
    city: string,
    businessType: BusinessType,
    query?: string
  ): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    
    try {
      const searchQuery = query || `${businessType} in ${city}`;
      this.logger.info(`Discovering specific business: ${searchQuery}`);

      // For now, use the general discovery with limit 1
      const result = await businessDiscoveryService.discoverBusinesses(
        city,
        businessType,
        1
      );

      const savedBusinesses = await this.saveDiscoveredBusinesses(
        result.businesses,
        city,
        businessType
      );

      const duration = this.calculateDuration(startTime);
      
      await this.logExecution(
        savedBusinesses.saved > 0 ? 'SUCCESS' : 'FAILED',
        savedBusinesses.saved,
        savedBusinesses.failed,
        { city, businessType, query, result: savedBusinesses }
      );

      return {
        success: savedBusinesses.saved > 0,
        itemsProcessed: savedBusinesses.saved,
        itemsFailed: savedBusinesses.failed,
        details: { city, businessType, query, businesses: result.businesses },
        duration,
      };
    } catch (error) {
      const duration = this.calculateDuration(startTime);
      await this.logExecution('FAILED', 0, 1, null, error instanceof Error ? error.message : 'Unknown error');
      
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

export const businessDiscoveryAgent = new BusinessDiscoveryAgent();