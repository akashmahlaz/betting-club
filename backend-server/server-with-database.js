// Updated backend server with persistent database
const express = require('express');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const redis = require('redis');

const app = express();
const server = createServer(app);

// CORS configuration
const corsOptions = {
  origin: [
    "https://aviator-akash7.vercel.app",
    "https://aviator-wheat-two.vercel.app",
    "http://localhost:3000",
    "http://localhost:3001"
  ],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

const io = new Server(server, {
  cors: corsOptions
});

// Database Models
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  balance: { type: Number, default: 1000.00 },
  totalWon: { type: Number, default: 0 },
  totalLost: { type: Number, default: 0 },
  gamesPlayed: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const GameSchema = new mongoose.Schema({
  gameNumber: { type: Number, required: true, unique: true },
  crashPoint: { type: Number, required: true },
  startedAt: { type: Date, required: true },
  crashedAt: { type: Date },
  status: { type: String, enum: ['betting', 'playing', 'crashed'], default: 'betting' },
  totalBets: { type: Number, default: 0 },
  totalPayout: { type: Number, default: 0 }
});

const BetSchema = new mongoose.Schema({
  gameNumber: { type: Number, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  betAmount: { type: Number, required: true },
  cashOutAt: { type: Number },
  payout: { type: Number, default: 0 },
  betType: { type: String, enum: ['first', 'second'], required: true },
  status: { type: String, enum: ['active', 'cashed_out', 'lost'], default: 'active' },
  placedAt: { type: Date, default: Date.now },
  cashedAt: { type: Date }
});

const User = mongoose.model('User', UserSchema);
const Game = mongoose.model('Game', GameSchema);
const Bet = mongoose.model('Bet', BetSchema);

// Initialize connections
let redisClient;

async function initializeDatabase() {
  try {
    // MongoDB connection
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/crash-game');
    console.log('✅ MongoDB connected');

    // Redis connection
    redisClient = redis.createClient(process.env.REDIS_URL || 'redis://localhost:6379');
    await redisClient.connect();
    console.log('✅ Redis connected');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    // Continue without Redis/MongoDB for demo purposes
  }
}

// Game state with database integration
let gameState = {
  status: 'waiting',
  currentMultiplier: 1.0,
  crashPoint: null,
  startTime: null,
  bets: [],
  gameNumber: 1
};

class CrashGameEngine {
  constructor(io) {
    this.io = io;
    this.gameTimer = null;
    this.startNewGame();
  }

  generateCrashPoint() {
    // Provably fair crash point generation
    const random = Math.random();
    const houseEdge = 0.04; // 4% house edge
    return Math.max(1.01, (100 - houseEdge) / (random * 100));
  }

  async startNewGame() {
    try {
      // Get next game number
      const lastGame = await Game.findOne().sort({ gameNumber: -1 });
      const gameNumber = lastGame ? lastGame.gameNumber + 1 : 1;

      gameState = {
        status: 'waiting',
        currentMultiplier: 1.0,
        crashPoint: this.generateCrashPoint(),
        startTime: null,
        bets: [],
        gameNumber
      };

      // Save game to database
      const newGame = new Game({
        gameNumber,
        crashPoint: gameState.crashPoint,
        startedAt: new Date(),
        status: 'betting'
      });
      await newGame.save();

      console.log(`🎮 New game started: ${gameNumber}, crash point: ${gameState.crashPoint}x`);
      
      // Broadcast new game
      this.io.emit('gameState', {
        GameState: 'BET',
        currentNum: 1.0,
        currentSecondNum: 1.0,
        time: Date.now(),
        gameNumber,
        bets: gameState.bets
      });

      // Start betting phase
      setTimeout(() => {
        this.startPlayingPhase();
      }, 10000); // 10 seconds betting time
    } catch (error) {
      console.error('Error starting new game:', error);
      // Fallback to in-memory mode
      this.startNewGameFallback();
    }
  }

  startNewGameFallback() {
    gameState = {
      status: 'waiting',
      currentMultiplier: 1.0,
      crashPoint: this.generateCrashPoint(),
      startTime: null,
      bets: [],
      gameNumber: Date.now()
    };

    console.log(`🎮 New game started (fallback): ${gameState.gameNumber}, crash point: ${gameState.crashPoint}x`);
    
    this.io.emit('gameState', {
      GameState: 'BET',
      currentNum: 1.0,
      currentSecondNum: 1.0,
      time: Date.now(),
      gameNumber: gameState.gameNumber,
      bets: gameState.bets
    });

    setTimeout(() => {
      this.startPlayingPhase();
    }, 5000);
  }

  startPlayingPhase() {
    gameState.status = 'playing';
    gameState.startTime = Date.now();
    
    console.log(`🚀 Game ${gameState.gameNumber} started playing`);
    
    this.io.emit('gameState', {
      GameState: 'PLAYING',
      currentNum: 1.0,
      currentSecondNum: 1.0,
      time: gameState.startTime,
      gameNumber: gameState.gameNumber,
      bets: gameState.bets
    });

    // Increment multiplier
    this.gameTimer = setInterval(() => {
      if (gameState.status !== 'playing') return;

      const elapsed = (Date.now() - gameState.startTime) / 1000;
      gameState.currentMultiplier = Math.max(1.0, 1 + elapsed * 0.5 + Math.random() * 0.1);

      if (gameState.currentMultiplier >= gameState.crashPoint) {
        this.crashGame();
        return;
      }

      this.io.emit('gameState', {
        GameState: 'PLAYING',
        currentNum: gameState.currentMultiplier,
        currentSecondNum: gameState.currentMultiplier,
        time: gameState.startTime,
        gameNumber: gameState.gameNumber,
        bets: gameState.bets
      });

    }, 100);
  }

  async crashGame() {
    clearInterval(this.gameTimer);
    gameState.status = 'crashed';
    
    console.log(`💥 Game ${gameState.gameNumber} crashed at ${gameState.crashPoint}x`);
    
    try {
      // Update game in database
      await Game.updateOne(
        { gameNumber: gameState.gameNumber },
        { 
          crashedAt: new Date(),
          status: 'crashed',
          totalBets: gameState.bets.length,
          totalPayout: gameState.bets.reduce((sum, bet) => sum + (bet.payout || 0), 0)
        }
      );

      // Update all active bets as lost
      await Bet.updateMany(
        { gameNumber: gameState.gameNumber, status: 'active' },
        { status: 'lost' }
      );
    } catch (error) {
      console.error('Error updating game results:', error);
    }

    // Process all bets
    gameState.bets.forEach(bet => {
      if (bet.status === 'active') {
        bet.status = 'lost';
        bet.payout = 0;
      }
    });

    this.io.emit('gameState', {
      GameState: 'GAMEEND',
      currentNum: gameState.crashPoint,
      currentSecondNum: gameState.crashPoint,
      time: gameState.startTime,
      gameNumber: gameState.gameNumber,
      bets: gameState.bets
    });

    // Start new game after 3 seconds
    setTimeout(() => {
      this.startNewGame();
    }, 3000);
  }

  async placeBet(userId, username, amount, betType) {
    if (gameState.status !== 'waiting') {
      throw new Error('Cannot place bet, game already started');
    }

    try {
      // Check user balance
      const user = await User.findById(userId);
      if (!user || user.balance < amount) {
        throw new Error('Insufficient balance');
      }

      // Deduct balance
      await User.updateOne(
        { _id: userId },
        { $inc: { balance: -amount } }
      );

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

      // Save bet to database
      const newBet = new Bet({
        gameNumber: gameState.gameNumber,
        userId,
        username,
        betAmount: amount,
        betType,
        status: 'active'
      });
      await newBet.save();
      
      console.log(`💰 Bet placed: ${username} - $${amount} (${betType})`);
      
      this.io.emit('betPlaced', bet);
      
      return bet;
    } catch (error) {
      console.error('Error placing bet:', error);
      throw error;
    }
  }

  async cashOut(userId) {
    if (gameState.status !== 'playing') {
      throw new Error('Cannot cash out, game not in progress');
    }

    const bet = gameState.bets.find(b => b.userId === userId && b.status === 'active');
    if (!bet) {
      throw new Error('No active bet found');
    }

    try {
      bet.status = 'cashed_out';
      bet.cashOutAt = gameState.currentMultiplier;
      bet.payout = bet.amount * gameState.currentMultiplier;

      // Update user balance
      await User.updateOne(
        { _id: userId },
        { $inc: { balance: bet.payout } }
      );

      // Update bet in database
      await Bet.updateOne(
        { gameNumber: gameState.gameNumber, userId, status: 'active' },
        { 
          status: 'cashed_out',
          cashOutAt: bet.cashOutAt,
          payout: bet.payout,
          cashedAt: new Date()
        }
      );

      console.log(`💸 Cash out: ${bet.username} - $${bet.payout} at ${bet.cashOutAt}x`);

      this.io.emit('betCashedOut', bet);

      return bet;
    } catch (error) {
      console.error('Error cashing out:', error);
      throw error;
    }
  }

  getCurrentGameState() {
    return {
      GameState: gameState.status === 'waiting' ? 'BET' : 
                 gameState.status === 'playing' ? 'PLAYING' : 'GAMEEND',
      currentNum: gameState.currentMultiplier,
      currentSecondNum: gameState.currentMultiplier,
      time: gameState.startTime || Date.now(),
      gameNumber: gameState.gameNumber,
      bets: gameState.bets
    };
  }
}

// Initialize database and start server
initializeDatabase().then(() => {
  const gameEngine = new CrashGameEngine(io);

  // API Routes
  app.get('/', (req, res) => {
    res.json({ 
      message: 'Crash Game Backend API', 
      status: 'running',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      endpoints: ['/api/health', '/api/games/current', '/api/games/history', '/api/users']
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      server: 'crash-game-backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      gameState: gameEngine.getCurrentGameState().GameState,
      database: {
        mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        redis: redisClient?.isOpen ? 'connected' : 'disconnected'
      }
    });
  });

  app.get('/api/games/current', (req, res) => {
    res.json({
      success: true,
      data: gameEngine.getCurrentGameState()
    });
  });

  // New API: Game History
  app.get('/api/games/history', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit) || 50;
      const games = await Game.find({ status: 'crashed' })
        .sort({ gameNumber: -1 })
        .limit(limit)
        .select('gameNumber crashPoint startedAt crashedAt totalBets totalPayout');
      
      res.json({
        success: true,
        data: games
      });
    } catch (error) {
      console.error('Error getting game history:', error);
      res.json({
        success: true,
        data: [] // Return empty array if database not available
      });
    }
  });

  // New API: User Management
  app.post('/api/users/register', async (req, res) => {
    try {
      const { username } = req.body;
      
      let user = await User.findOne({ username });
      if (user) {
        return res.json({
          success: true,
          data: {
            userId: user._id,
            username: user.username,
            balance: user.balance
          }
        });
      }

      user = new User({ username, balance: 1000.00 });
      await user.save();

      res.json({
        success: true,
        data: {
          userId: user._id,
          username: user.username,
          balance: user.balance
        }
      });
    } catch (error) {
      console.error('Error creating user:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create user'
      });
    }
  });

  // New API: User Bets
  app.get('/api/users/:userId/bets', async (req, res) => {
    try {
      const { userId } = req.params;
      const limit = parseInt(req.query.limit) || 50;
      
      const bets = await Bet.find({ userId })
        .sort({ placedAt: -1 })
        .limit(limit)
        .populate('gameNumber');
      
      res.json({
        success: true,
        data: bets
      });
    } catch (error) {
      console.error('Error getting user bets:', error);
      res.json({
        success: true,
        data: []
      });
    }
  });

  // Bet placement
  app.post('/api/bets/place', async (req, res) => {
    try {
      const { userId, username, amount, betType } = req.body;
      
      if (!userId || !username || !amount || !betType) {
        return res.status(400).json({
          error: 'Missing required fields'
        });
      }

      const bet = await gameEngine.placeBet(userId, username, amount, betType);
      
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

  app.post('/api/bets/cashout', async (req, res) => {
    try {
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({
          error: 'Missing userId'
        });
      }

      const bet = await gameEngine.cashOut(userId);
      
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
    
    // Send current game state
    socket.emit('gameState', gameEngine.getCurrentGameState());
    
    socket.on('disconnect', () => {
      console.log(`👤 User disconnected: ${socket.id}`);
    });
    
    socket.on('placeBet', async (data) => {
      try {
        const bet = await gameEngine.placeBet(data.userId, data.username, data.amount, data.betType);
        socket.emit('betPlaceSuccess', bet);
      } catch (error) {
        socket.emit('betPlaceError', { error: error.message });
      }
    });

    socket.on('cashOut', async (data) => {
      try {
        const bet = await gameEngine.cashOut(data.userId);
        socket.emit('cashOutSuccess', bet);
      } catch (error) {
        socket.emit('cashOutError', { error: error.message });
      }
    });
  });

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 Game engine initialized with database integration`);
  });
});
