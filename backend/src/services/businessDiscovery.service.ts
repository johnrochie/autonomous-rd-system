import axios from 'axios';
import { createLogger } from '../utils/logger';
import config from '../config';
import { BusinessType } from '../../../shared/src/types/business';

const logger = createLogger('businessDiscovery');

export interface GooglePlace {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  user_ratings_total?: number;
  types: string[];
  website?: string;
  international_phone_number?: string;
}

export interface DiscoveryResult {
  businesses: GooglePlace[];
  nextPageToken?: string;
  total: number;
}

export class BusinessDiscoveryService {
  private readonly apiKey: string | undefined;
  private readonly mockMode: boolean;

  constructor() {
    this.apiKey = config.GOOGLE_PLACES_API_KEY;
    this.mockMode = config.GOOGLE_PLACES_MOCK_MODE;
    
    if (!this.mockMode && !this.apiKey) {
      logger.warn('Google Places API key not found, but mock mode is disabled');
    }
  }

  async discoverBusinesses(
    city: string,
    businessType: BusinessType,
    limit: number = 20
  ): Promise<DiscoveryResult> {
    if (this.mockMode) {
      return this.mockDiscoverBusinesses(city, businessType, limit);
    }

    if (!this.apiKey) {
      throw new Error('Google Places API key is required when mock mode is disabled');
    }

    try {
      const searchQuery = this.buildSearchQuery(city, businessType);
      const url = `https://maps.googleapis.com/maps/api/place/textsearch/json`;
      
      const response = await axios.get(url, {
        params: {
          query: searchQuery,
          key: this.apiKey,
          language: 'en',
          region: 'ie',
        },
      });

      if (response.data.status !== 'OK') {
        logger.error(`Google Places API error: ${response.data.status}`, {
          error_message: response.data.error_message,
        });
        throw new Error(`Google Places API error: ${response.data.status}`);
      }

      const businesses = response.data.results.slice(0, limit);
      
      // Enrich with place details for websites and phone numbers
      const enrichedBusinesses = await Promise.all(
        businesses.map(async (place: any) => {
          try {
            const details = await this.getPlaceDetails(place.place_id);
            return {
              ...place,
              website: details.website,
              international_phone_number: details.international_phone_number,
            };
          } catch (error) {
            logger.warn(`Failed to get details for place ${place.place_id}`, { error });
            return place;
          }
        })
      );

      return {
        businesses: enrichedBusinesses,
        nextPageToken: response.data.next_page_token,
        total: response.data.results.length,
      };
    } catch (error) {
      logger.error('Failed to discover businesses', { error, city, businessType });
      throw error;
    }
  }

  private async getPlaceDetails(placeId: string): Promise<{
    website?: string;
    international_phone_number?: string;
  }> {
    if (!this.apiKey) {
      return {};
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json`;
      const response = await axios.get(url, {
        params: {
          place_id: placeId,
          key: this.apiKey,
          fields: 'website,international_phone_number',
        },
      });

      if (response.data.status === 'OK') {
        return response.data.result;
      }
      return {};
    } catch (error) {
      logger.warn(`Failed to get place details for ${placeId}`, { error });
      return {};
    }
  }

  private buildSearchQuery(city: string, businessType: BusinessType): string {
    const typeMapping: Record<BusinessType, string> = {
      restaurant: 'restaurant',
      hotel: 'hotel',
      retail: 'store shop retail',
      service: 'service business',
      professional: 'professional services',
    };

    const typeQuery = typeMapping[businessType] || businessType;
    return `${typeQuery} in ${city}, Ireland`;
  }

  private mockDiscoverBusinesses(
    city: string,
    businessType: BusinessType,
    limit: number
  ): Promise<DiscoveryResult> {
    logger.info('Using mock data for business discovery', { city, businessType, limit });

    const mockBusinesses: GooglePlace[] = [
      {
        place_id: 'mock_1',
        name: `Example ${businessType.charAt(0).toUpperCase() + businessType.slice(1)} 1`,
        formatted_address: `123 Main St, ${city}, Ireland`,
        geometry: {
          location: {
            lat: 53.3498 + Math.random() * 0.1,
            lng: -6.2603 + Math.random() * 0.1,
          },
        },
        rating: 4.2 + Math.random() * 0.8,
        user_ratings_total: Math.floor(Math.random() * 100) + 10,
        types: [businessType, 'point_of_interest', 'establishment'],
        website: `https://www.example${businessType}1.ie`,
        international_phone_number: `+353 ${Math.floor(Math.random() * 900000000) + 100000000}`,
      },
      {
        place_id: 'mock_2',
        name: `Premium ${businessType} ${city}`,
        formatted_address: `456 High St, ${city}, Ireland`,
        geometry: {
          location: {
            lat: 53.3498 + Math.random() * 0.1,
            lng: -6.2603 + Math.random() * 0.1,
          },
        },
        rating: 4.5 + Math.random() * 0.5,
        user_ratings_total: Math.floor(Math.random() * 200) + 50,
        types: [businessType, 'point_of_interest', 'establishment'],
        website: `https://www.premium${businessType}.ie`,
        international_phone_number: `+353 ${Math.floor(Math.random() * 900000000) + 100000000}`,
      },
      {
        place_id: 'mock_3',
        name: `${city} ${businessType} Co.`,
        formatted_address: `789 Market St, ${city}, Ireland`,
        geometry: {
          location: {
            lat: 53.3498 + Math.random() * 0.1,
            lng: -6.2603 + Math.random() * 0.1,
          },
        },
        rating: 3.8 + Math.random() * 0.7,
        user_ratings_total: Math.floor(Math.random() * 50) + 5,
        types: [businessType, 'point_of_interest', 'establishment'],
        website: `https://www.${city.toLowerCase()}${businessType}.ie`,
        international_phone_number: `+353 ${Math.floor(Math.random() * 900000000) + 100000000}`,
      },
    ];

    // Generate additional mock businesses if needed
    while (mockBusinesses.length < limit && mockBusinesses.length < 10) {
      mockBusinesses.push({
        place_id: `mock_${mockBusinesses.length + 1}`,
        name: `${businessType} Business ${mockBusinesses.length + 1}`,
        formatted_address: `${mockBusinesses.length + 1}${['st', 'nd', 'rd', 'th'][mockBusinesses.length % 4]} Ave, ${city}, Ireland`,
        geometry: {
          location: {
            lat: 53.3498 + Math.random() * 0.2,
            lng: -6.2603 + Math.random() * 0.2,
          },
        },
        rating: 3.5 + Math.random() * 1.5,
        user_ratings_total: Math.floor(Math.random() * 150) + 1,
        types: [businessType, 'point_of_interest', 'establishment'],
        website: Math.random() > 0.3 ? `https://www.business${mockBusinesses.length + 1}.ie` : undefined,
        international_phone_number: Math.random() > 0.2 ? `+353 ${Math.floor(Math.random() * 900000000) + 100000000}` : undefined,
      });
    }

    return Promise.resolve({
      businesses: mockBusinesses.slice(0, limit),
      total: mockBusinesses.length,
    });
  }

  async discoverBusinessesInAllCities(): Promise<{
    city: string;
    result: DiscoveryResult;
  }[]> {
    const cities = config.TARGET_CITIES;
    const businessTypes = config.BUSINESS_TYPES as BusinessType[];
    
    const results = [];
    
    for (const city of cities) {
      for (const businessType of businessTypes) {
        try {
          logger.info(`Discovering ${businessType} businesses in ${city}`);
          const result = await this.discoverBusinesses(city, businessType as BusinessType, 10);
          results.push({
            city,
            businessType,
            result,
          });
          
          // Rate limiting simulation
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          logger.error(`Failed to discover ${businessType} in ${city}`, { error });
        }
      }
    }
    
    return results;
  }
}

export const businessDiscoveryService = new BusinessDiscoveryService();