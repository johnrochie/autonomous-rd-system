# Autonomous Research & Development System

An autonomous system for discovering businesses, analyzing websites, generating leads, and creating proposals with AI-powered automation.

## 🚀 Features

### Core Capabilities
1. **Business Discovery Engine** - Finds businesses using Google Places API (mock mode available)
2. **Website Analysis System** - Analyzes websites with Puppeteer/Playwright for screenshots and metrics
3. **Lead Scoring & Prioritization** - Scores leads (0-100) with deal value estimation (€2,000-€5,000)
4. **AI-Powered Proposal Generation** - Creates customized proposals using DeepSeek API
5. **Real-time Dashboard** - Shows pipeline value, conversion rates, and analytics

### Autonomous Agent Workflows
- **Business Discovery Agent** - Finds businesses in target locations
- **Website Analysis Agent** - Analyzes business websites automatically
- **Lead Scoring Agent** - Scores and prioritizes discovered leads
- **Proposal Generation Agent** - Creates customized proposals

## 🏗️ Technology Stack

### Backend
- Node.js/Express with TypeScript
- PostgreSQL (SQLite for development)
- Prisma ORM
- JWT Authentication

### Frontend
- Next.js 16 with App Router
- Tailwind CSS v4
- TypeScript
- Recharts for data visualization

### AI & Automation
- DeepSeek API (primary AI)
- Tensorix API (fallback)
- Puppeteer/Playwright for website analysis
- Google Places API for business discovery

### Deployment
- Docker & Docker Compose
- Vercel for frontend hosting
- GitHub Actions for CI/CD
- PostgreSQL on Railway/Neon

## 📁 Project Structure

```
autonomous-rd-system/
├── backend/           # Express.js API server
├── frontend/          # Next.js 16 dashboard
├── shared/           # Shared TypeScript types and utilities
├── docker/           # Docker configuration
├── docs/             # Documentation
└── tests/            # Test suites
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- Docker & Docker Compose
- PostgreSQL (or use SQLite for development)

### Installation

1. **Clone and setup:**
```bash
git clone <repository-url>
cd autonomous-rd-system
cp .env.example .env
# Edit .env with your API keys
```

2. **Install dependencies:**
```bash
npm install
```

3. **Start development servers:**
```bash
npm run dev
```

4. **Or use Docker:**
```bash
npm run docker:up
```

### Development

- Backend: http://localhost:3003
- Frontend: http://localhost:3002
- API Documentation: http://localhost:3003/api-docs

## 📊 Database Schema

Key entities:
- **Businesses** - Discovered businesses with contact info
- **WebsiteAnalyses** - Website analysis results and screenshots
- **Leads** - Scored and prioritized leads
- **Proposals** - Generated proposals with AI
- **Analytics** - System performance and conversion metrics

## 🤖 Autonomous Agents

The system runs 4 autonomous agents:

1. **Discovery Agent** (every 6 hours)
   - Searches for businesses in target cities
   - Updates business database

2. **Analysis Agent** (every 2 hours)
   - Analyzes websites of new businesses
   - Captures screenshots and metrics

3. **Scoring Agent** (every hour)
   - Scores leads based on multiple factors
   - Updates priority and deal value

4. **Proposal Agent** (on-demand or scheduled)
   - Generates customized proposals
   - Uses AI for industry-specific recommendations

## 🔧 Configuration

### Environment Variables
See `.env.example` for all available options.

### Target Settings
- Default cities: Dublin, Cork, Galway (Ireland)
- Business types: restaurant, hotel, retail, service, professional
- Deal value range: €2,000 - €5,000

### AI Configuration
- Primary: DeepSeek API
- Fallback: Tensorix API
- Proposal templates customizable per industry

## 🧪 Testing

```bash
# Run all tests
npm test

# Run backend tests
npm run test:backend

# Run frontend tests
npm run test:frontend

# Run with coverage
npm run test:coverage
```

## 🐳 Docker Deployment

```bash
# Build and start
docker-compose up --build

# Production build
docker-compose -f docker-compose.prod.yml up --build

# View logs
docker-compose logs -f
```

## 📈 Monitoring & Analytics

- Real-time dashboard with conversion metrics
- System performance monitoring
- Lead pipeline visualization
- Proposal success tracking
- Uptime monitoring (99.9% target)

## 🔐 Security

- JWT authentication
- Rate limiting
- Input validation
- SQL injection prevention
- XSS protection
- Secure API key management

## 📄 License

MIT License - see LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📞 Support

For issues and feature requests, please use the GitHub Issues page.

---

**Target Timeline:** 3-4 weeks development  
**Uptime Target:** 99.9%  
**Deal Size Target:** €2,000 - €5,000