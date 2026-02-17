import { createLogger } from '../utils/logger';
import config from '../config';
import { WebsiteAnalysisResult } from './websiteAnalysis.service';
import { BusinessType } from '../../../shared/src/types/business';
import { Priority } from '../../../shared/src/types/lead';

const logger = createLogger('leadScoring');

export interface LeadScoringInput {
  websiteAnalysis: WebsiteAnalysisResult;
  businessType: BusinessType;
  city: string;
  rating?: number;
  totalReviews?: number;
}

export interface LeadScore {
  score: number; // 0-100
  priority: Priority;
  dealValue: number; // EUR
  confidence: number; // 0-100
  websiteQuality: number; // 0-100
  businessSize: number; // 0-100
  industryPotential: number; // 0-100
  locationScore: number; // 0-100
}

export class LeadScoringService {
  private readonly minDealValue: number;
  private readonly maxDealValue: number;
  private readonly weights: {
    websiteQuality: number;
    businessSize: number;
    industryPotential: number;
    locationScore: number;
  };

  constructor() {
    this.minDealValue = config.MIN_DEAL_VALUE;
    this.maxDealValue = config.MAX_DEAL_VALUE;
    this.weights = {
      websiteQuality: config.SCORING_WEBSITE_QUALITY,
      businessSize: config.SCORING_BUSINESS_SIZE,
      industryPotential: config.SCORING_INDUSTRY_POTENTIAL,
      locationScore: config.SCORING_LOCATION,
    };
  }

  calculateScore(input: LeadScoringInput): LeadScore {
    logger.info('Calculating lead score', { businessType: input.businessType, city: input.city });

    // Calculate individual component scores
    const websiteQuality = this.calculateWebsiteQualityScore(input.websiteAnalysis);
    const businessSize = this.calculateBusinessSizeScore(input);
    const industryPotential = this.calculateIndustryPotentialScore(input.businessType);
    const locationScore = this.calculateLocationScore(input.city);

    // Calculate weighted total score
    const totalScore = Math.round(
      websiteQuality * this.weights.websiteQuality +
      businessSize * this.weights.businessSize +
      industryPotential * this.weights.industryPotential +
      locationScore * this.weights.locationScore
    );

    // Determine priority
    const priority = this.determinePriority(totalScore);

    // Calculate deal value based on score
    const dealValue = this.calculateDealValue(totalScore);

    // Calculate confidence based on data completeness
    const confidence = this.calculateConfidence(input);

    return {
      score: totalScore,
      priority,
      dealValue,
      confidence,
      websiteQuality,
      businessSize,
      industryPotential,
      locationScore,
    };
  }

  private calculateWebsiteQualityScore(analysis: WebsiteAnalysisResult): number {
    let score = 50; // Base score

    // SEO score contribution
    score += analysis.seoScore * 0.2;

    // Performance score contribution
    score += analysis.performanceScore * 0.15;

    // Accessibility score contribution
    score += analysis.accessibilityScore * 0.1;

    // Feature bonuses
    if (analysis.hasContactForm) score += 10;
    if (analysis.hasBookingSystem) score += 15;
    if (analysis.hasEcommerce) score += 10;
    if (analysis.mobileFriendly) score += 10;
    if (analysis.hasBlog) score += 5;
    if (analysis.hasPortfolio) score += 5;
    if (analysis.hasTestimonials) score += 5;

    // Penalties for issues
    if (analysis.issues.length > 3) score -= 10;
    if (analysis.statusCode !== 200) score -= 20;
    if (analysis.loadTime > 5000) score -= 10;

    return Math.max(0, Math.min(100, score));
  }

  private calculateBusinessSizeScore(input: LeadScoringInput): number {
    let score = 50; // Base score

    // Rating influence
    if (input.rating) {
      score += (input.rating - 3) * 10; // +10 for each star above 3, -10 for each below
    }

    // Review count influence
    if (input.totalReviews) {
      if (input.totalReviews > 100) score += 20;
      else if (input.totalReviews > 50) score += 10;
      else if (input.totalReviews > 10) score += 5;
    }

    // Business type adjustments
    const typeMultipliers: Record<BusinessType, number> = {
      restaurant: 1.2,
      hotel: 1.3,
      retail: 1.1,
      service: 1.0,
      professional: 1.4,
    };
    
    score *= typeMultipliers[input.businessType] || 1.0;

    return Math.max(0, Math.min(100, score));
  }

  private calculateIndustryPotentialScore(businessType: BusinessType): number {
    // Industry potential scores based on market research
    const industryScores: Record<BusinessType, number> = {
      restaurant: 80,  // High competition but always in demand
      hotel: 85,       // Tourism industry in Ireland
      retail: 70,      // Competitive but evolving
      service: 75,     // Steady demand
      professional: 90, // High-value services
    };

    return industryScores[businessType] || 70;
  }

  private calculateLocationScore(city: string): number {
    // Location scores based on Irish city economic activity
    const cityScores: Record<string, number> = {
      Dublin: 90,   // Capital, high economic activity
      Cork: 80,     // Second largest city
      Galway: 75,   // Tourism and tech hub
      Limerick: 70,
      Waterford: 65,
      // Default for other cities
    };

    return cityScores[city] || 60;
  }

  private determinePriority(score: number): Priority {
    if (score >= 85) return Priority.CRITICAL;
    if (score >= 70) return Priority.HIGH;
    if (score >= 50) return Priority.MEDIUM;
    return Priority.LOW;
  }

  private calculateDealValue(score: number): number {
    // Linear interpolation between min and max based on score
    const range = this.maxDealValue - this.minDealValue;
    const value = this.minDealValue + (score / 100) * range;
    
    // Round to nearest 500
    return Math.round(value / 500) * 500;
  }

  private calculateConfidence(input: LeadScoringInput): number {
    let confidence = 70; // Base confidence

    // Increase confidence with more data
    if (input.websiteAnalysis.statusCode === 200) confidence += 10;
    if (input.rating !== undefined) confidence += 5;
    if (input.totalReviews !== undefined) confidence += 5;
    if (input.websiteAnalysis.seoScore > 0) confidence += 5;
    if (input.websiteAnalysis.performanceScore > 0) confidence += 5;

    // Decrease confidence with issues
    if (input.websiteAnalysis.issues.length > 0) confidence -= 5;
    if (input.websiteAnalysis.loadTime > 10000) confidence -= 10;

    return Math.max(0, Math.min(100, confidence));
  }

  batchScoreLeads(inputs: LeadScoringInput[]): LeadScore[] {
    return inputs.map(input => this.calculateScore(input));
  }

  getScoringWeights() {
    return { ...this.weights };
  }

  updateScoringWeights(newWeights: Partial<typeof this.weights>) {
    Object.assign(this.weights, newWeights);
    logger.info('Updated scoring weights', { newWeights });
  }
}

export const leadScoringService = new LeadScoringService();