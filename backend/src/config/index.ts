import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3001'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  
  // Database
  DATABASE_URL: z.string().url(),
  SQLITE_PATH: z.string().default('./data/development.db'),
  
  // Google Places API
  GOOGLE_PLACES_API_KEY: z.string().optional(),
  GOOGLE_PLACES_MOCK_MODE: z.string().transform(val => val === 'true').default('true'),
  
  // AI APIs
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_API_URL: z.string().url().default('https://api.deepseek.com'),
  TENSORIX_API_KEY: z.string().optional(),
  TENSORIX_API_URL: z.string().url().default('https://api.tensorix.ai'),
  
  // Business Discovery
  TARGET_CITIES: z.string().default('Dublin,Cork,Galway').transform(val => val.split(',')),
  TARGET_COUNTRY: z.string().default('Ireland'),
  BUSINESS_TYPES: z.string().default('restaurant,hotel,retail,service,professional').transform(val => val.split(',')),
  
  // Lead Scoring
  MIN_DEAL_VALUE: z.string().transform(Number).default('2000'),
  MAX_DEAL_VALUE: z.string().transform(Number).default('5000'),
  SCORING_WEBSITE_QUALITY: z.string().transform(Number).default('0.3'),
  SCORING_BUSINESS_SIZE: z.string().transform(Number).default('0.25'),
  SCORING_INDUSTRY_POTENTIAL: z.string().transform(Number).default('0.25'),
  SCORING_LOCATION: z.string().transform(Number).default('0.2'),
  
  // Website Analysis
  PUPPETEER_EXECUTABLE_PATH: z.string().default('/usr/bin/chromium'),
  PLAYWRIGHT_BROWSER_PATH: z.string().default('/usr/bin/chromium'),
  SCREENSHOT_QUALITY: z.string().transform(Number).default('80'),
  MAX_ANALYSIS_TIME: z.string().transform(Number).default('30000'),
  
  // Authentication & Security
  JWT_SECRET: z.string().min(32).default('your_jwt_secret_key_here_change_in_production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  API_RATE_LIMIT: z.string().transform(Number).default('100'),
  
  // Monitoring
  SENTRY_DSN: z.string().optional(),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

const config = configSchema.parse(process.env);

export default config;