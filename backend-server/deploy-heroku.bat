@echo off
echo 🚀 Starting backend deployment to Heroku...

REM Check if we're in the backend-server directory
if not exist "server.js" (
    echo ❌ Please run this script from the backend-server directory
    pause
    exit /b 1
)

REM Check if Heroku CLI is installed
heroku --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Heroku CLI is not installed. Please install it first:
    echo    https://devcenter.heroku.com/articles/heroku-cli
    pause
    exit /b 1
)

REM Initialize git if not already done
if not exist ".git" (
    echo 📦 Initializing git repository...
    git init
)

REM Add all files
echo 📁 Adding files to git...
git add .

REM Commit
echo 💾 Committing changes...
git commit -m "Deploy crash game backend %date% %time%"

REM Create Heroku app
set APP_NAME=crash-game-backend-%random%
echo 🏗️ Creating Heroku app: %APP_NAME%
heroku create %APP_NAME%

REM Set environment variables
echo ⚙️ Setting environment variables...
heroku config:set NODE_ENV=production --app %APP_NAME%
echo 📝 Please set FRONTEND_URL manually:
echo    heroku config:set FRONTEND_URL=https://your-vercel-url.vercel.app --app %APP_NAME%

REM Deploy
echo 🚀 Deploying to Heroku...
git push heroku main

REM Show app URL
echo ✅ Deployment complete!
echo 🌐 Backend URL: https://%APP_NAME%.herokuapp.com
echo 🔧 Don't forget to update your Vercel environment variables!
echo    NEXT_PUBLIC_API_URL=https://%APP_NAME%.herokuapp.com

pause
