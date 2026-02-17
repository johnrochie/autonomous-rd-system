# Autonomous R&D System - Agent Documentation

## Project Overview

An autonomous system for discovering businesses, analyzing websites, generating leads, and creating proposals with AI-powered automation.

## Architecture

### Technology Stack
- **Backend**: Node.js/Express, TypeScript, PostgreSQL/Prisma
- **Frontend**: Next.js 16, Tailwind CSS v4, TypeScript
- **AI**: DeepSeek API (primary), Tensorix API (fallback)
- **Automation**: Puppeteer for website analysis
- **Deployment**: Docker, Vercel, GitHub Actions

### Database Schema
Key entities:
- `Business` - Discovered businesses with contact info
- `WebsiteAnalysis` - Website analysis results
- `Lead` - Scored and prioritized leads
- `Proposal` - Generated proposals with AI
- `Analytics` - System performance metrics
- `AgentExecution` - Agent run logs

## Development Commands

### Backend
```bash
cd backend
npm install          # Install dependencies
npm run dev          # Start development server
npm run build        # Build for production
npm start            # Start production server
npm test             # Run tests
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Run migrations
npm run prisma:studio    # Open Prisma Studio
```

### Frontend
```bash
cd frontend
npm install          # Install dependencies
npm run dev          # Start development server
npm run build        # Build for production
npm start            # Start production server
npm run lint         # Run ESLint
npm run type-check   # TypeScript type checking
```

### Docker
```bash
# Development
docker-compose -f docker-compose.dev.yml up --build

# Production
docker-compose up --build

# Stop all services
docker-compose down
```

## Autonomous Agents

### 1. Business Discovery Agent
**Purpose**: Discovers businesses using Google Places API
**Schedule**: Every 6 hours
**Location**: `backend/src/agents/businessDiscovery.agent.ts`

**Features**:
- Searches for businesses in target cities (Dublin, Cork, Galway)
- Supports multiple business types (restaurant, hotel, retail, service, professional)
- Mock mode available for testing
- Saves discovered businesses to database

**API Endpoints**:
- `POST /api/agents/run/DISCOVERY` - Run discovery agent
- `POST /api/agents/run/DISCOVERY?force=true` - Force discover specific business

### 2. Website Analysis Agent
**Purpose**: Analyzes business websites using Puppeteer
**Schedule**: Every 2 hours
**Location**: `backend/src/agents/websiteAnalysis.agent.ts`

**Features**:
- Captures screenshots of websites
- Analyzes SEO, performance, accessibility
- Detects technologies and features
- Identifies issues and recommendations
- Saves analysis results to database

**API Endpoints**:
- `POST /api/agents/run/ANALYSIS` - Run analysis agent
- `POST /api/agents/run/ANALYSIS?force=true` - Force analyze specific website

### 3. Lead Scoring Agent
**Purpose**: Scores and prioritizes discovered leads
**Schedule**: Every hour
**Location**: `backend/src/agents/leadScoring.agent.ts`

**Features**:
- Calculates lead score (0-100) based on multiple factors
- Estimates deal value (€2,000-€5,000)
- Assigns priority (LOW, MEDIUM, HIGH, CRITICAL)
- Considers website quality, business size, industry potential, location
- Updates lead status and pipeline value

**API Endpoints**:
- `POST /api/agents/run/SCORING` - Run scoring agent
- `POST /api/agents/run/SCORING?force=true` - Force rescore specific lead

### 4. Proposal Generation Agent
**Purpose**: Creates customized proposals using AI
**Schedule**: Every 4 hours (for high-priority leads)
**Location**: `backend/src/agents/proposalGeneration.agent.ts`

**Features**:
- Uses DeepSeek API (primary) or Tensorix API (fallback)
- Generates industry-specific proposals
- Includes services, timeline, investment amount
- Creates executive summary and full proposal content
- Tracks AI usage and tokens

**API Endpoints**:
- `POST /api/agents/run/PROPOSAL` - Run proposal agent
- `POST /api/agents/run/PROPOSAL?force=true` - Force generate specific proposal

## Agent Scheduler

**Location**: `backend/src/agents/agentScheduler.ts`

**Features**:
- Manages agent execution schedules
- Provides status monitoring
- Supports manual agent execution
- Logs all agent executions
- Configurable intervals

**API Endpoints**:
- `GET /api/agents/status` - Get scheduler status
- `POST /api/agents/scheduler/start` - Start scheduler
- `POST /api/agents/scheduler/stop` - Stop scheduler
- `POST /api/agents/run-all` - Run all agents
- `GET /api/agents/executions` - Get execution history
- `PUT /api/agents/schedule/:agentType` - Update agent schedule

## Configuration

### Environment Variables
See `.env.example` for all available options.

**Key Configuration**:
- `GOOGLE_PLACES_MOCK_MODE=true` - Use mock data for testing
- `DEEPSEEK_API_KEY` - AI API key for proposal generation
- `TARGET_CITIES` - Comma-separated list of target cities
- `MIN_DEAL_VALUE`/`MAX_DEAL_VALUE` - Deal value range (2000-5000)
- `SCORING_WEIGHTS` - Lead scoring weight configuration

### Lead Scoring Weights
Default weights (sum to 1.0):
- Website Quality: 0.3
- Business Size: 0.25
- Industry Potential: 0.25
- Location Score: 0.2

## API Documentation

### Base URL
- Development: `http://localhost:3001`
- Production: `https://api.yourdomain.com`

### Health Check
```
GET /health
```

### API Documentation
```
GET /api-docs
```

### Business API
```
GET    /api/businesses           # List businesses
GET    /api/businesses/:id       # Get business details
POST   /api/businesses           # Create business
PUT    /api/businesses/:id       # Update business
DELETE /api/businesses/:id       # Delete business
GET    /api/businesses/stats/summary  # Business statistics
```

### Lead API
```
GET    /api/leads                # List leads
GET    /api/leads/:id            # Get lead details
POST   /api/leads                # Create lead
PUT    /api/leads/:id            # Update lead
DELETE /api/leads/:id            # Delete lead
GET    /api/leads/stats/pipeline # Pipeline statistics
```

### Proposal API
```
GET    /api/proposals            # List proposals
GET    /api/proposals/:id        # Get proposal details
POST   /api/proposals            # Create proposal
PUT    /api/proposals/:id        # Update proposal
DELETE /api/proposals/:id        # Delete proposal
POST   /api/proposals/:id/send   # Send proposal
```

### Analytics API
```
GET    /api/analytics/daily      # Daily analytics
GET    /api/analytics/overview   # System overview
GET    /api/analytics/conversion # Conversion metrics
```

## Testing

### Backend Tests
```bash
cd backend
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

### Test Coverage
- Business discovery service
- Website analysis service
- Lead scoring service
- Proposal generation service
- Agent execution
- API endpoints

## Deployment

### Docker Deployment
```bash
# Build and run
docker-compose up --build

# Production with specific file
docker-compose -f docker-compose.prod.yml up --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Vercel Deployment (Frontend)
1. Connect GitHub repository to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push to main

### Railway/Heroku Deployment (Backend)
1. Connect GitHub repository
2. Set environment variables
3. Configure database (PostgreSQL)
4. Deploy automatically

### Environment Variables for Production
- `NODE_ENV=production`
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secure secret for authentication
- `GOOGLE_PLACES_API_KEY` - Real API key (disable mock mode)
- `DEEPSEEK_API_KEY` - AI API key
- `CORS_ORIGIN` - Frontend URL

## Monitoring & Maintenance

### Logs
- Application logs: `backend/logs/`
- Agent execution logs: Database `AgentExecution` table
- Error tracking: Sentry integration available

### Performance Metrics
- Uptime monitoring
- API response times
- Agent execution duration
- Database query performance
- AI API usage and costs

### Health Checks
- Database connectivity
- External API availability
- Disk space and memory usage
- Agent scheduler status

## Troubleshooting

### Common Issues

1. **Puppeteer fails to launch**
   - Ensure Chromium is installed in Docker
   - Check `PUPPETEER_EXECUTABLE_PATH`
   - Run with `--no-sandbox` flag in production

2. **Google Places API errors**
   - Verify API key is valid
   - Check rate limits
   - Enable mock mode for testing

3. **Database connection issues**
   - Verify `DATABASE_URL` is correct
   - Check PostgreSQL is running
   - Run migrations with `npm run prisma:migrate`

4. **AI API failures**
   - Check API key validity
   - Verify network connectivity
   - Monitor rate limits and costs
   - Fallback to mock mode if needed

### Debugging Agents
```bash
# Check agent execution logs
GET /api/agents/executions?limit=10

# Run specific agent manually
POST /api/agents/run/DISCOVERY

# Check scheduler status
GET /api/agents/status
```

## Security Considerations

1. **API Keys**: Store in environment variables, never in code
2. **Database**: Use strong passwords, enable SSL in production
3. **CORS**: Configure properly for production domains
4. **Rate Limiting**: Implement to prevent abuse
5. **Input Validation**: Validate all user inputs
6. **Error Handling**: Don't expose sensitive information in errors

## Performance Optimization

1. **Database Indexing**: Ensure proper indexes on frequently queried fields
2. **Caching**: Implement Redis for frequent queries
3. **Batch Processing**: Process items in batches to reduce API calls
4. **Connection Pooling**: Configure database connection pooling
5. **Asset Optimization**: Compress images and assets

## Future Enhancements

1. **Advanced AI**: Integrate more AI models for better proposal generation
2. **Multi-language Support**: Support for non-English websites and proposals
3. **Social Media Analysis**: Analyze social media presence
4. **Competitor Analysis**: Compare with competitors
5. **Predictive Analytics**: Predict lead conversion probability
6. **Mobile App**: Native mobile application
7. **Webhooks**: Real-time notifications for important events
8. **API Rate Limiting**: More granular rate limiting
9. **Advanced Reporting**: Custom report generation
10. **Integration**: CRM integration (Salesforce, HubSpot)

## Support

For issues and feature requests:
1. Check the documentation
2. Review agent execution logs
3. Check system health endpoints
4. Contact development team

---

**Last Updated**: February 2024  
**Version**: 1.0.0  
**Status**: Production Ready