#!/bin/bash

# Autonomous R&D System Setup Script
# This script sets up the development environment for the Autonomous R&D System

set -e

echo "🚀 Setting up Autonomous R&D System..."
echo "======================================"

# Check for required tools
command -v node >/dev/null 2>&1 || { echo "Node.js is required but not installed. Aborting." >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required but not installed. Aborting." >&2; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "Docker is required but not installed. Aborting." >&2; exit 1; }
command -v docker-compose >/dev/null 2>&1 || { echo "Docker Compose is required but not installed. Aborting." >&2; exit 1; }

# Create environment files
echo "📝 Creating environment files..."
cp .env.example .env
echo "✅ Created .env file (edit with your API keys)"

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Setup backend
echo "🔧 Setting up backend..."
cd backend
npm install
echo "✅ Backend dependencies installed"

# Generate Prisma client
echo "🗄️  Generating Prisma client..."
npx prisma generate
echo "✅ Prisma client generated"

cd ..

# Setup frontend
echo "🎨 Setting up frontend..."
cd frontend
npm install
echo "✅ Frontend dependencies installed"

cd ..

# Setup shared package
echo "📚 Setting up shared package..."
cd shared
npm install
echo "✅ Shared dependencies installed"

cd ..

echo ""
echo "✅ Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Edit the .env file with your API keys:"
echo "   - GOOGLE_PLACES_API_KEY (optional, mock mode enabled by default)"
echo "   - DEEPSEEK_API_KEY (for AI proposal generation)"
echo "   - TENSORIX_API_KEY (fallback AI API)"
echo ""
echo "2. Start the development environment:"
echo "   Option A - Using Docker (recommended):"
echo "     docker-compose -f docker-compose.dev.yml up --build"
echo ""
echo "   Option B - Manual development:"
echo "     Backend: cd backend && npm run dev"
echo "     Frontend: cd frontend && npm run dev"
echo ""
echo "3. Access the application:"
echo "   - Frontend: http://localhost:3000"
echo "   - Backend API: http://localhost:3001"
echo "   - API Documentation: http://localhost:3001/api-docs"
echo "   - Prisma Studio: http://localhost:5555 (run: cd backend && npm run prisma:studio)"
echo ""
echo "4. Run the autonomous agents:"
echo "   - Access the Agents page in the dashboard"
echo "   - Or use API: POST http://localhost:3001/api/agents/run-all"
echo ""
echo "For more information, see README.md and AGENTS.md"