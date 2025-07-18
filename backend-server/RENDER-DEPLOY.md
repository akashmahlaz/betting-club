# 🚀 Render Deployment Guide for Crash Game Backend

## 📋 Prerequisites
- ✅ Git repository initialized (already done)
- ✅ Files committed to git (already done)
- ✅ GitHub account
- ✅ Render account (free)

## 🛠️ Step-by-Step Deployment

### **Step 1: Push to GitHub**

1. **Create a new repository on GitHub:**
   - Go to https://github.com
   - Click "New repository" (green button)
   - Name it: `crash-game-backend`
   - Make it **Public** (required for free Render tier)
   - Don't initialize with README (we already have files)
   - Click "Create repository"

2. **Push your backend code:**
   ```bash
   # Replace YOUR_USERNAME with your GitHub username
   git remote add origin https://github.com/YOUR_USERNAME/crash-game-backend.git
   git branch -M main
   git push -u origin main
   ```

### **Step 2: Deploy on Render**

1. **Go to Render:**
   - Visit https://render.com
   - Click "Get Started for Free"
   - Sign up with your GitHub account

2. **Create New Web Service:**
   - Click "New +" button
   - Select "Web Service"
   - Click "Connect GitHub account" if needed
   - Find and select your `crash-game-backend` repository

3. **Configure the Service:**
   ```
   Name: crash-game-backend
   Environment: Node
   Region: Oregon (US West) - closest to users
   Branch: main
   Root Directory: (leave empty)
   Build Command: npm install
   Start Command: npm start
   ```

4. **Set Environment Variables:**
   Click "Advanced" and add these environment variables:
   ```
   NODE_ENV = production
   PORT = (leave empty - Render sets this automatically)
   FRONTEND_URL = https://your-vercel-url.vercel.app
   ```

5. **Choose Plan:**
   - Select "Free" plan (0$ per month)
   - Note: Free tier spins down after 15 minutes of inactivity

6. **Deploy:**
   - Click "Create Web Service"
   - Wait for deployment (usually 2-5 minutes)

### **Step 3: Get Your Backend URL**

After deployment completes:
1. Copy your Render URL (e.g., `https://crash-game-backend-xyz.onrender.com`)
2. Test the health endpoint: `https://your-url.onrender.com/api/health`

### **Step 4: Update Frontend on Vercel**

1. **Go to Vercel Dashboard:**
   - Visit https://vercel.com/dashboard
   - Select your crash game project

2. **Update Environment Variables:**
   - Go to Settings → Environment Variables
   - Edit `NEXT_PUBLIC_API_URL`
   - Set value to: `https://your-render-url.onrender.com`
   - Save and redeploy

3. **Update Backend CORS:**
   - In your `server.js`, replace the placeholder with your real Vercel URL
   - Commit and push to GitHub (Render will auto-deploy)

## 🧪 Testing Your Deployment

### 1. Test Backend Health
```bash
curl https://your-render-url.onrender.com/api/health
```
Should return: `{"status":"ok","server":"crash-game-backend"}`

### 2. Test Socket.IO Connection
Open your Vercel frontend URL and check browser console for:
```
🔄 Main Context received gameState: {...}
```

### 3. Test Game Functionality
- Verify plane animation works
- Check multiplier updates in real-time
- Confirm games cycle automatically

## ⚡ Render-Specific Tips

### **Free Tier Limitations:**
- **Spin Down**: Service sleeps after 15 minutes of inactivity
- **Cold Start**: First request after sleep takes ~30 seconds
- **750 Hours/Month**: Free tier limit

### **Keep Service Alive (Optional):**
Use a service like UptimeRobot to ping your backend every 14 minutes:
- URL to ping: `https://your-render-url.onrender.com/api/health`
- Interval: 14 minutes

### **Auto-Deploy:**
Render automatically redeploys when you push to GitHub main branch.

## 🔧 Troubleshooting

### Common Issues:

1. **Build Fails**: Check build logs in Render dashboard
2. **Service Won't Start**: Verify `npm start` command works locally
3. **CORS Errors**: Double-check frontend URL in environment variables
4. **Socket.IO Connection Failed**: Ensure WebSocket support (Render supports this)

### Debug Commands:
```bash
# Check Render logs
# Go to Render dashboard → Your service → Logs tab

# Test locally before deploying
npm install
npm start
```

## ✅ Success Checklist

- [ ] Backend deployed to Render
- [ ] Health endpoint responding
- [ ] Environment variables set
- [ ] Frontend updated with backend URL
- [ ] Socket.IO connection working
- [ ] Plane animation synchronized
- [ ] Multiplier display updating
- [ ] Games cycling properly

## 🎮 Final URLs

After successful deployment:
- **Frontend**: `https://your-vercel-url.vercel.app`
- **Backend**: `https://your-render-url.onrender.com`
- **Health Check**: `https://your-render-url.onrender.com/api/health`

Your real-time crash game is now live! 🚀✈️
