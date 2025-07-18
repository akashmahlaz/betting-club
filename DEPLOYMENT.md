# 🚀 Deployment Guide

## Current Status
✅ **Frontend**: Already deployed on Vercel (bets folder)
🔄 **Backend**: Needs deployment (backend-server folder)

## 🎯 Backend Deployment Options

### Option 1: Heroku (Recommended)
**Benefits**: Free tier, easy deployment, good for Socket.IO

**Steps:**
1. Create Heroku account at https://heroku.com
2. Install Heroku CLI
3. Navigate to backend folder:
   ```bash
   cd backend-server
   ```
4. Initialize git and deploy:
   ```bash
   git init
   git add .
   git commit -m "Initial backend deployment"
   heroku create your-crash-game-backend
   git push heroku main
   ```
5. Set environment variables:
   ```bash
   heroku config:set NODE_ENV=production
   heroku config:set FRONTEND_URL=https://your-vercel-url.vercel.app
   ```

### Option 2: Railway
**Benefits**: Modern, good free tier, automatic deployments

**Steps:**
1. Go to https://railway.app
2. Connect GitHub account
3. Deploy from GitHub repository
4. Set environment variables in Railway dashboard

### Option 3: Render
**Benefits**: Free tier, automatic SSL, good performance

**Steps:**
1. Go to https://render.com
2. Create new Web Service
3. Connect GitHub repository
4. Configure build and start commands

## 📋 Required Environment Variables

### Backend (.env)
```bash
NODE_ENV=production
PORT=5000
FRONTEND_URL=https://your-vercel-frontend-url.vercel.app
```

### Frontend (Vercel Environment Variables)
```bash
NEXT_PUBLIC_API_URL=https://your-backend-url.herokuapp.com
```

## 🔧 Configuration Changes Needed

### 1. Update Backend CORS
After deploying backend, update the CORS configuration in `backend-server/server.js`:
```javascript
const corsOptions = {
  origin: [
    "http://localhost:3000", 
    "https://your-actual-vercel-url.vercel.app", // Replace with your real Vercel URL
    process.env.FRONTEND_URL
  ].filter(Boolean),
  methods: ["GET", "POST"],
  credentials: true
};
```

### 2. Update Vercel Environment Variables
In your Vercel dashboard:
1. Go to your project settings
2. Add environment variable:
   - **Name**: `NEXT_PUBLIC_API_URL`
   - **Value**: `https://your-backend-url.herokuapp.com`
3. Redeploy your frontend

## 🧪 Testing the Deployment

### 1. Test Backend
```bash
curl https://your-backend-url.herokuapp.com/api/health
```
Should return: `{"status":"ok","server":"crash-game-backend"}`

### 2. Test Frontend
1. Open your Vercel URL
2. Check browser console for Socket.IO connection
3. Verify plane animation works
4. Test multiplier synchronization

## 🔍 Troubleshooting

### Common Issues:

1. **CORS Errors**: Update backend CORS origins
2. **Socket.IO Connection Failed**: Check backend URL in frontend env
3. **Plane Not Animating**: Verify Unity files are properly deployed
4. **Multiplier Not Updating**: Check Socket.IO events in browser console

### Debug Commands:
```bash
# Check backend logs
heroku logs --tail -a your-backend-name

# Test Socket.IO connection
# Open browser console on your Vercel site and check for connection messages
```

## 📝 Quick Checklist

- [ ] Backend deployed to Heroku/Railway/Render
- [ ] Backend environment variables set
- [ ] Frontend environment variable updated in Vercel
- [ ] CORS origins updated with real URLs
- [ ] Socket.IO connection tested
- [ ] Plane animation working
- [ ] Multiplier display synchronized
- [ ] Game cycling properly

## 🎮 Final Result
After successful deployment:
- Frontend: `https://your-vercel-url.vercel.app`
- Backend: `https://your-backend-url.herokuapp.com`
- Real-time crash game with synchronized plane animation! 🚀✈️
