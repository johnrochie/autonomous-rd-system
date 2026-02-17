import puppeteer, { Browser, Page } from 'puppeteer';
import { createLogger } from '../utils/logger';
import config from '../config';
import fs from 'fs/promises';
import path from 'path';

const logger = createLogger('websiteAnalysis');

export interface WebsiteAnalysisResult {
  url: string;
  screenshotPath?: string;
  statusCode: number;
  loadTime: number; // milliseconds
  hasContactForm: boolean;
  hasBookingSystem: boolean;
  hasEcommerce: boolean;
  mobileFriendly: boolean;
  seoScore: number; // 0-100
  performanceScore: number; // 0-100
  accessibilityScore: number; // 0-100
  technologies: string[];
  pageTitle?: string;
  metaDescription?: string;
  wordCount: number;
  hasBlog: boolean;
  hasPortfolio: boolean;
  hasTestimonials: boolean;
  issues: string[];
  recommendations: string[];
}

export class WebsiteAnalysisService {
  private browser: Browser | null = null;
  private readonly screenshotDir: string;
  private readonly maxAnalysisTime: number;

  constructor() {
    this.screenshotDir = path.join(process.cwd(), 'screenshots');
    this.maxAnalysisTime = config.MAX_ANALYSIS_TIME;
    
    // Ensure screenshot directory exists
    fs.mkdir(this.screenshotDir, { recursive: true }).catch(err => {
      logger.warn(`Failed to create screenshot directory: ${err.message}`);
    });
  }

  async initialize(): Promise<void> {
    if (this.browser) {
      return;
    }

    try {
      const launchOptions: any = {
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
        ],
      };

      if (config.PUPPETEER_EXECUTABLE_PATH) {
        launchOptions.executablePath = config.PUPPETEER_EXECUTABLE_PATH;
      }

      this.browser = await puppeteer.launch(launchOptions);
      logger.info('Puppeteer browser initialized');
    } catch (error) {
      logger.error('Failed to initialize Puppeteer browser', { error });
      throw error;
    }
  }

  async analyzeWebsite(url: string): Promise<WebsiteAnalysisResult> {
    await this.initialize();
    
    if (!this.browser) {
      throw new Error('Browser not initialized');
    }

    let page: Page | null = null;
    const startTime = Date.now();

    try {
      page = await this.browser.newPage();
      
      // Set timeout for page operations
      page.setDefaultTimeout(this.maxAnalysisTime);
      
      // Set viewport for mobile-friendly testing
      await page.setViewport({ width: 1280, height: 800 });
      
      // Navigate to URL with timeout
      const response = await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: this.maxAnalysisTime,
      });

      const statusCode = response?.status() || 0;
      const loadTime = Date.now() - startTime;

      // Take screenshot
      const screenshotPath = await this.captureScreenshot(page, url);
      
      // Analyze page content
      const analysis = await this.analyzePageContent(page, url);
      
      // Check for specific features
      const features = await this.detectFeatures(page);
      
      // Calculate scores
      const scores = await this.calculateScores(page, analysis, features);
      
      // Generate issues and recommendations
      const { issues, recommendations } = this.generateFeedback(scores, analysis, features);

      return {
        url,
        screenshotPath,
        statusCode,
        loadTime,
        ...features,
        ...scores,
        ...analysis,
        issues,
        recommendations,
      };
    } catch (error) {
      logger.error(`Failed to analyze website: ${url}`, { error });
      
      // Return basic analysis even if full analysis failed
      return {
        url,
        statusCode: 0,
        loadTime: Date.now() - startTime,
        hasContactForm: false,
        hasBookingSystem: false,
        hasEcommerce: false,
        mobileFriendly: false,
        seoScore: 0,
        performanceScore: 0,
        accessibilityScore: 0,
        technologies: [],
        wordCount: 0,
        hasBlog: false,
        hasPortfolio: false,
        hasTestimonials: false,
        issues: ['Failed to load website', 'Analysis timeout or error'],
        recommendations: ['Check website availability', 'Verify URL is correct'],
      };
    } finally {
      if (page) {
        await page.close().catch(err => {
          logger.warn(`Failed to close page: ${err.message}`);
        });
      }
    }
  }

  private async captureScreenshot(page: Page, url: string): Promise<string | undefined> {
    try {
      const urlObj = new URL(url);
      const filename = `${urlObj.hostname.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.png`;
      const filepath = path.join(this.screenshotDir, filename);
      
      await page.screenshot({
        path: filepath,
        fullPage: true,
        quality: config.SCREENSHOT_QUALITY as number,
      });
      
      return filepath;
    } catch (error) {
      logger.warn(`Failed to capture screenshot for ${url}`, { error });
      return undefined;
    }
  }

  private async analyzePageContent(page: Page, url: string): Promise<{
    pageTitle?: string;
    metaDescription?: string;
    wordCount: number;
    hasBlog: boolean;
    hasPortfolio: boolean;
    hasTestimonials: boolean;
  }> {
    try {
      const content = await page.evaluate(() => {
        // Get page title
        const title = document.title;
        
        // Get meta description
        const metaDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') || 
                               document.querySelector('meta[property="og:description"]')?.getAttribute('content');
        
        // Count words in body
        const bodyText = document.body.innerText || '';
        const wordCount = bodyText.split(/\s+/).filter(word => word.length > 0).length;
        
        // Check for blog
        const hasBlog = !!document.querySelector('[class*="blog"], [id*="blog"], [href*="blog"], [class*="post"], [class*="article"]');
        
        // Check for portfolio
        const hasPortfolio = !!document.querySelector('[class*="portfolio"], [id*="portfolio"], [href*="portfolio"], [class*="gallery"]');
        
        // Check for testimonials
        const hasTestimonials = !!document.querySelector('[class*="testimonial"], [class*="review"], [class*="quote"], [class*="feedback"]');
        
        return {
          title,
          metaDescription,
          wordCount,
          hasBlog,
          hasPortfolio,
          hasTestimonials,
        };
      });

      return content;
    } catch (error) {
      logger.warn(`Failed to analyze page content for ${url}`, { error });
      return {
        wordCount: 0,
        hasBlog: false,
        hasPortfolio: false,
        hasTestimonials: false,
      };
    }
  }

  private async detectFeatures(page: Page): Promise<{
    hasContactForm: boolean;
    hasBookingSystem: boolean;
    hasEcommerce: boolean;
    mobileFriendly: boolean;
    technologies: string[];
  }> {
    try {
      const features = await page.evaluate(() => {
        // Check for contact form
        const hasContactForm = !!document.querySelector('form input[type="email"], form input[type="tel"], form textarea, [class*="contact-form"], [id*="contact-form"]');
        
        // Check for booking system
        const hasBookingSystem = !!document.querySelector('[class*="booking"], [id*="booking"], [href*="book"], [class*="reservation"], [class*="calendar"]');
        
        // Check for ecommerce
        const hasEcommerce = !!document.querySelector('[class*="cart"], [class*="shop"], [class*="product"], [class*="add-to-cart"], [class*="checkout"]');
        
        // Check mobile friendliness (simplified)
        const viewportMeta = document.querySelector('meta[name="viewport"]');
        const hasViewport = !!viewportMeta;
        const viewportContent = viewportMeta?.getAttribute('content') || '';
        const mobileFriendly = hasViewport && (viewportContent.includes('width=device-width') || viewportContent.includes('initial-scale=1'));
        
        // Detect technologies (simplified)
        const technologies: string[] = [];
        
        // Check for React
        if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
          technologies.push('React');
        }
        
        // Check for jQuery
        if (window.jQuery) {
          technologies.push('jQuery');
        }
        
        // Check for WordPress
        if (document.querySelector('link[href*="wp-content"], link[href*="wordpress"]')) {
          technologies.push('WordPress');
        }
        
        // Check for Bootstrap
        if (document.querySelector('link[href*="bootstrap"]')) {
          technologies.push('Bootstrap');
        }
        
        return {
          hasContactForm,
          hasBookingSystem,
          hasEcommerce,
          mobileFriendly,
          technologies,
        };
      });

      return features;
    } catch (error) {
      logger.warn('Failed to detect features', { error });
      return {
        hasContactForm: false,
        hasBookingSystem: false,
        hasEcommerce: false,
        mobileFriendly: false,
        technologies: [],
      };
    }
  }

  private async calculateScores(
    page: Page,
    content: { wordCount: number; pageTitle?: string; metaDescription?: string },
    features: { mobileFriendly: boolean; technologies: string[] }
  ): Promise<{
    seoScore: number;
    performanceScore: number;
    accessibilityScore: number;
  }> {
    // Simplified scoring - in production, use Lighthouse or other tools
    
    let seoScore = 50; // Base score
    
    // SEO factors
    if (content.pageTitle && content.pageTitle.length > 10 && content.pageTitle.length < 60) {
      seoScore += 10;
    }
    
    if (content.metaDescription && content.metaDescription.length > 50 && content.metaDescription.length < 160) {
      seoScore += 10;
    }
    
    if (content.wordCount > 300) {
      seoScore += 10;
    }
    
    if (features.technologies.includes('WordPress')) {
      seoScore += 5; // WordPress often has good SEO plugins
    }
    
    // Performance score (simplified)
    let performanceScore = 60;
    if (features.technologies.includes('React') || features.technologies.includes('Bootstrap')) {
      performanceScore += 10;
    }
    
    // Accessibility score (simplified)
    let accessibilityScore = 50;
    if (features.mobileFriendly) {
      accessibilityScore += 20;
    }
    
    // Cap scores at 100
    return {
      seoScore: Math.min(100, seoScore),
      performanceScore: Math.min(100, performanceScore),
      accessibilityScore: Math.min(100, accessibilityScore),
    };
  }

  private generateFeedback(
    scores: { seoScore: number; performanceScore: number; accessibilityScore: number },
    content: { wordCount: number; pageTitle?: string; metaDescription?: string },
    features: { hasContactForm: boolean; hasBookingSystem: boolean; hasEcommerce: boolean; mobileFriendly: boolean }
  ): { issues: string[]; recommendations: string[] } {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // SEO issues
    if (scores.seoScore < 60) {
      issues.push('Low SEO score');
      recommendations.push('Improve meta tags and page content');
    }
    
    if (!content.pageTitle || content.pageTitle.length < 10) {
      issues.push('Missing or short page title');
      recommendations.push('Add descriptive page title (50-60 characters)');
    }
    
    if (!content.metaDescription) {
      issues.push('Missing meta description');
      recommendations.push('Add meta description (150-160 characters)');
    }
    
    if (content.wordCount < 300) {
      issues.push('Low word count');
      recommendations.push('Add more content to improve SEO');
    }

    // Performance issues
    if (scores.performanceScore < 60) {
      issues.push('Performance could be improved');
      recommendations.push('Optimize images and reduce page load time');
    }

    // Accessibility issues
    if (scores.accessibilityScore < 60) {
      issues.push('Accessibility needs improvement');
      recommendations.push('Ensure mobile responsiveness and proper contrast ratios');
    }

    // Feature-based recommendations
    if (!features.hasContactForm) {
      recommendations.push('Add contact form to capture leads');
    }
    
    if (!features.hasBookingSystem && (features.hasEcommerce || scores.seoScore > 70)) {
      recommendations.push('Consider adding online booking system');
    }
    
    if (!features.mobileFriendly) {
      issues.push('Not mobile-friendly');
      recommendations.push('Implement responsive design');
    }

    return { issues, recommendations };
  }

  async cleanup(): Promise<void> {
    if (this.browser) {
      try {
        await this.browser.close();
        this.browser = null;
        logger.info('Browser closed');
      } catch (error) {
        logger.error('Failed to close browser', { error });
      }
    }
  }
}

export const websiteAnalysisService = new WebsiteAnalysisService();