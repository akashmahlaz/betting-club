const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Configure CORS for both Express and Socket.IO
const corsOptions = {
  origin: [
    "http://localhost:3000", 
    "http://localhost:3001",
    "https://aviator-akash7.vercel.app",
    "https://aviator-wheat-two.vercel.app",
    process.env.FRONTEND_URL // Add environment variable for production
  ].filter(Boolean), // Remove undefined values
  methods: ["GET", "POST"],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Initialize Socket.IO with CORS
const io = socketIo(server, {
  cors: corsOptions
});

// Simple in-memory game state (we'll replace with Redis later)
let gameState = {
  status: 'waiting', // waiting, playing, crashed
  currentMultiplier: 1.0,
  crashPoint: null,
  startTime: null,
  bets: [],
  gameId: Date.now()
};

// Game engine logic
class CrashGameEngine {
  constructor(io) {
    this.io = io;
    this.gameTimer = null;
    this.startNewGame();
  }

  generateCrashPoint() {
    // Simple crash point generation (1.0x to 10.0x)
    return Math.random() * 9 + 1;
  }

  startNewGame() {
    gameState = {
      status: 'waiting',
      currentMultiplier: 1.0,
      crashPoint: this.generateCrashPoint(),
      startTime: null,
      bets: [],
      gameId: Date.now()
    };

    console.log(`🎮 New game started: ${gameState.gameId}, crash point: ${gameState.crashPoint}x`);
    
    // Broadcast new game to all clients in the format Unity expects
    this.io.emit('gameState', {
      GameState: 'BET', // Unity expects 'BET' not 'waiting'
      currentNum: 1.0,
      currentSecondNum: 1.0,
      time: Date.now(),
      gameId: gameState.gameId,
      bets: gameState.bets
    });

    // Start betting phase (3 seconds for faster testing)
    setTimeout(() => {
      this.startPlayingPhase();
    }, 3000);
  }

  startPlayingPhase() {
    gameState.status = 'playing';
    gameState.startTime = Date.now();
    
    console.log(`🚀 Game ${gameState.gameId} started playing`);
    
    // Broadcast game start in Unity format
    this.io.emit('gameState', {
      GameState: 'PLAYING', // Unity expects 'PLAYING'
      currentNum: 1.0,
      currentSecondNum: 1.0,
      time: gameState.startTime,
      gameId: gameState.gameId,
      bets: gameState.bets
    });

    // Increment multiplier every 50ms for smoother animation
    this.gameTimer = setInterval(() => {
      if (gameState.status !== 'playing') return;

      // Use professional aviator-style multiplier calculation
      const elapsed = (Date.now() - gameState.startTime) / 1000;
      const rawMultiplier = 1 + 0.06 * elapsed + Math.pow((0.06 * elapsed), 2) - Math.pow((0.04 * elapsed), 3) + Math.pow((0.04 * elapsed), 4);
      
      // Ensure smooth, finite multiplier progression
      gameState.currentMultiplier = Math.min(Math.max(rawMultiplier, 1.00), 999.99);
      
      // Ensure it's always a finite number
      if (!isFinite(gameState.currentMultiplier)) {
        gameState.currentMultiplier = 1.00;
      }

      // Check if crash point reached
      if (gameState.currentMultiplier >= gameState.crashPoint) {
        this.crashGame();
        return;
      }

      // Broadcast current multiplier in Unity format for smooth updates
      this.io.emit('gameState', {
        GameState: 'PLAYING',
        currentNum: parseFloat(gameState.currentMultiplier.toFixed(2)),
        currentSecondNum: parseFloat(gameState.currentMultiplier.toFixed(2)),
        time: gameState.startTime,
        gameId: gameState.gameId,
        bets: gameState.bets
      });

    }, 50); // Update every 50ms for professional smoothness
  }

  crashGame() {
    clearInterval(this.gameTimer);
    gameState.status = 'crashed';
    
    console.log(`💥 Game ${gameState.gameId} crashed at ${gameState.crashPoint}x`);
    
    // Process all bets
    gameState.bets.forEach(bet => {
      if (bet.status === 'active') {
        bet.status = 'lost';
        bet.payout = 0;
      }
    });

    // Broadcast crash in Unity format
    this.io.emit('gameState', {
      GameState: 'GAMEEND', // Unity expects 'GAMEEND'
      currentNum: gameState.crashPoint,
      currentSecondNum: gameState.crashPoint,
      time: gameState.startTime,
      gameId: gameState.gameId,
      bets: gameState.bets
    });

    // Start new game after 2 seconds for faster testing
    setTimeout(() => {
      this.startNewGame();
    }, 2000);
  }

  placeBet(userId, username, amount, betType) {
    if (gameState.status !== 'waiting') {
      throw new Error('Cannot place bet, game already started');
    }

    const bet = {
      id: Date.now() + Math.random(),
      userId,
      username,
      amount,
      betType,
      status: 'active',
      cashOutAt: null,
      payout: 0,
      timestamp: Date.now()
    };

    gameState.bets.push(bet);
    
    console.log(`💰 Bet placed: ${username} - $${amount} (${betType})`);
    
    // Broadcast new bet
    this.io.emit('betPlaced', bet);
    
    return bet;
  }

  cashOut(userId) {
    if (gameState.status !== 'playing') {
      throw new Error('Cannot cash out, game not in progress');
    }

    const bet = gameState.bets.find(b => b.userId === userId && b.status === 'active');
    if (!bet) {
      throw new Error('No active bet found');
    }

    bet.status = 'cashed_out';
    bet.cashOutAt = gameState.currentMultiplier;
    bet.payout = bet.amount * gameState.currentMultiplier;

    console.log(`💸 Cash out: ${bet.username} - $${bet.payout} at ${bet.cashOutAt}x`);

    // Broadcast cash out
    this.io.emit('betCashedOut', bet);

    return bet;
  }

  getCurrentGameState() {
    return {
      GameState: gameState.status === 'waiting' ? 'BET' : 
                 gameState.status === 'playing' ? 'PLAYING' : 'GAMEEND',
      currentNum: gameState.currentMultiplier,
      currentSecondNum: gameState.currentMultiplier,
      time: gameState.startTime || Date.now(),
      gameId: gameState.gameId,
      bets: gameState.bets
    };
  }
}

// Initialize game engine
const gameEngine = new CrashGameEngine(io);

// API Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Crash Game Backend API', 
    status: 'running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    endpoints: ['/api/health', '/api/games/current']
  });
});

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    server: 'crash-game-backend',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    gameState: gameEngine.getCurrentGameState().GameState
  });
});

app.get('/api/games/current', (req, res) => {
  res.json({
    success: true,
    data: gameEngine.getCurrentGameState()
  });
});

app.post('/api/bets/place', (req, res) => {
  try {
    const { userId, username, amount, betType } = req.body;
    
    if (!userId || !username || !amount || !betType) {
      return res.status(400).json({
        error: 'Missing required fields: userId, username, amount, betType'
      });
    }

    if (!['first', 'second'].includes(betType)) {
      return res.status(400).json({
        error: 'Invalid bet type. Must be "first" or "second"'
      });
    }

    const bet = gameEngine.placeBet(userId, username, amount, betType);
    
    res.json({
      success: true,
      data: bet
    });
  } catch (error) {
    res.status(400).json({
      error: error.message
    });
  }
});

app.post('/api/bets/cashout', (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        error: 'Missing required field: userId'
      });
    }

    const bet = gameEngine.cashOut(userId);
    
    res.json({
      success: true,
      data: bet
    });
  } catch (error) {
    res.status(400).json({
      error: error.message
    });
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`👤 User connected: ${socket.id}`);
  
  // Send current game state to new user in Unity format
  socket.emit('gameState', gameEngine.getCurrentGameState());
  
  // Handle user disconnect
  socket.on('disconnect', () => {
    console.log(`👤 User disconnected: ${socket.id}`);
  });
  
  // Handle manual bet placement via socket
  socket.on('placeBet', (data) => {
    try {
      const bet = gameEngine.placeBet(data.userId, data.username, data.amount, data.betType);
      socket.emit('betPlaceSuccess', bet);
    } catch (error) {
      socket.emit('betPlaceError', { error: error.message });
    }
  });
  
  // Handle cash out via socket
  socket.on('cashOut', (data) => {
    try {
      const bet = gameEngine.cashOut(data.userId);
      socket.emit('cashOutSuccess', bet);
    } catch (error) {
      socket.emit('cashOutError', { error: error.message });
    }
  });
});

const PORT = process.env.PORT || 5000;

// Configure server timeouts for Render
server.keepAliveTimeout = 120000; // 120 seconds
server.headersTimeout = 120000; // 120 seconds

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Crash Game Backend running on port ${PORT}`);
  console.log(`🌐 CORS enabled for frontend origins`);
  console.log(`⏱️ Timeouts configured for production`);
});

// Error handling for production
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Process terminated');
  });
});
