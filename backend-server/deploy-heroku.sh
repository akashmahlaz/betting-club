#!/bin/bash

# Heroku Deployment Script for Backend
echo "🚀 Starting backend deployment to Heroku..."

# Check if we're in the backend-server directory
if [ ! -f "server.js" ]; then
    echo "❌ Please run this script from the backend-server directory"
    exit 1
fi

# Check if Heroku CLI is installed
if ! command -v heroku &> /dev/null; then
    echo "❌ Heroku CLI is not installed. Please install it first:"
    echo "   https://devcenter.heroku.com/articles/heroku-cli"
    exit 1
fi

# Initialize git if not already done
if [ ! -d ".git" ]; then
    echo "📦 Initializing git repository..."
    git init
fi

# Add all files
echo "📁 Adding files to git..."
git add .

# Commit
echo "💾 Committing changes..."
git commit -m "Deploy crash game backend $(date)"

# Create Heroku app (you can modify the app name)
APP_NAME="crash-game-backend-$(date +%s)"
echo "🏗️ Creating Heroku app: $APP_NAME"
heroku create $APP_NAME

# Set environment variables
echo "⚙️ Setting environment variables..."
heroku config:set NODE_ENV=production --app $APP_NAME
echo "📝 Please set FRONTEND_URL manually:"
echo "   heroku config:set FRONTEND_URL=https://your-vercel-url.vercel.app --app $APP_NAME"

# Deploy
echo "🚀 Deploying to Heroku..."
git push heroku main

# Show app URL
echo "✅ Deployment complete!"
echo "🌐 Backend URL: https://$APP_NAME.herokuapp.com"
echo "🔧 Don't forget to update your Vercel environment variables!"
echo "   NEXT_PUBLIC_API_URL=https://$APP_NAME.herokuapp.com"
