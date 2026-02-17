import { businessDiscoveryService } from '../src/services/businessDiscovery.service';
import { BusinessType } from '../../shared/src/types/business';

describe('BusinessDiscoveryService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('discoverBusinesses', () => {
    it('should discover businesses using mock mode', async () => {
      const result = await businessDiscoveryService.discoverBusinesses(
        'Dublin',
        BusinessType.RESTAURANT,
        3
      );

      expect(result).toBeDefined();
      expect(result.businesses).toBeInstanceOf(Array);
      expect(result.businesses.length).toBeGreaterThan(0);
      expect(result.businesses[0]).toHaveProperty('name');
      expect(result.businesses[0]).toHaveProperty('place_id');
      expect(result.businesses[0]).toHaveProperty('formatted_address');
    });

    it('should limit results based on limit parameter', async () => {
      const limit = 2;
      const result = await businessDiscoveryService.discoverBusinesses(
        'Cork',
        BusinessType.HOTEL,
        limit
      );

      expect(result.businesses.length).toBeLessThanOrEqual(limit);
    });

    it('should include website and phone number in mock data', async () => {
      const result = await businessDiscoveryService.discoverBusinesses(
        'Galway',
        BusinessType.RETAIL,
        1
      );

      const business = result.businesses[0];
      expect(business.website).toBeDefined();
      expect(business.international_phone_number).toBeDefined();
    });
  });

  describe('discoverBusinessesInAllCities', () => {
    it('should discover businesses in all target cities', async () => {
      const results = await businessDiscoveryService.discoverBusinessesInAllCities();

      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBeGreaterThan(0);
      
      results.forEach(result => {
        expect(result).toHaveProperty('city');
        expect(result).toHaveProperty('businessType');
        expect(result).toHaveProperty('result');
        expect(result.result.businesses).toBeInstanceOf(Array);
      });
    });
  });
});