import crypto from 'crypto';
import { redis } from '../lib/redis';
import connectMongoDB from '../lib/mongodb';
import { Game, Bet, User, IGame, IBet } from '../models';

export interface GameState {
  id: string;
  gameNumber: number;
  status: 'waiting' | 'betting' | 'playing' | 'crashed';
  startTime: number;
  crashPoint: number;
  currentMultiplier: number;
  timeElapsed: number;
  bettingEndTime?: number;
}

export interface BetData {
  userId: string;
  username: string;
  betAmount: number;
  autoCashOut?: number;
  betType: 'first' | 'second';
  placedAt: number;
}

class GameEngine {
  private gameTimer: NodeJS.Timeout | null = null;
  private currentGameId: string | null = null;
  private io: any = null; // Socket.IO instance

  constructor() {
    this.initialize();
  }

  setSocketIO(socketInstance: any) {
    this.io = socketInstance;
  }

  private async initialize() {
    await connectMongoDB();
    
    // Check if there's an active game in Redis
    const activeGame = await redis.hgetall('game:current');
    if (activeGame && activeGame.id) {
      this.currentGameId = activeGame.id;
      this.resumeGame(activeGame);
    } else {
      // Start a new game
      await this.startNewGame();
    }
  }

  // Generate provably fair crash point
  private generateCrashPoint(seed: string): number {
    const hash = crypto.createHash('sha256').update(seed).digest('hex');
    const hex = hash.substring(0, 8);
    const num = parseInt(hex, 16);
    
    // House edge calculation (1% house edge)
    const houseEdge = parseFloat(process.env.GAME_HOUSE_EDGE || '0.01');
    const crashPoint = (2 ** 32 / (num + 1)) * (1 - houseEdge);
    
    return Math.max(1.0, Math.floor(crashPoint * 100) / 100);
  }

  // Calculate current multiplier based on time
  private calculateMultiplier(timeElapsed: number): number {
    const seconds = timeElapsed / 1000;
    const multiplier = 1 + 0.06 * seconds + Math.pow(0.06 * seconds, 2) - 
                     Math.pow(0.04 * seconds, 3) + Math.pow(0.04 * seconds, 4);
    return Math.max(1.0, Math.floor(multiplier * 100) / 100);
  }

  // Start a new game
  public async startNewGame(): Promise<void> {
    try {
      // Generate game data
      const seed = crypto.randomBytes(32).toString('hex');
      const gameNumber = await this.getNextGameNumber();
      const crashPoint = this.generateCrashPoint(seed);
      const gameId = `game_${gameNumber}`;
      
      // Save to MongoDB
      const game = new Game({
        _id: gameId,
        gameNumber,
        crashPoint,
        seed,
        hash: crypto.createHash('sha256').update(seed).digest('hex'),
        status: 'betting',
        startedAt: new Date(),
      });
      await game.save();

      // Set up game state in Redis
      const gameState: GameState = {
        id: gameId,
        gameNumber,
        status: 'betting',
        startTime: Date.now(),
        crashPoint, // Server knows this, clients don't
        currentMultiplier: 1.0,
        timeElapsed: 0,
        bettingEndTime: Date.now() + parseInt(process.env.BETTING_TIME || '5000'),
      };

      await redis.hset('game:current', gameState);
      await redis.del(`game:${gameId}:bets`); // Clear any old bets

      this.currentGameId = gameId;

      // Broadcast game start
      if (this.io) {
        this.io.emit('gameStart', {
          gameId,
          gameNumber,
          status: 'betting',
          bettingTime: parseInt(process.env.BETTING_TIME || '5000'),
        });
      }

      // Start betting phase timer
      setTimeout(() => {
        this.startPlayingPhase();
      }, parseInt(process.env.BETTING_TIME || '5000'));

      console.log(`🎮 New game started: ${gameId} (crash at ${crashPoint}x)`);
    } catch (error) {
      console.error('Error starting new game:', error);
    }
  }

  // Start the playing phase
  private async startPlayingPhase(): Promise<void> {
    if (!this.currentGameId) return;

    try {
      // Update game state
      await redis.hset('game:current', {
        status: 'playing',
        startTime: Date.now(),
      });

      // Update MongoDB
      await Game.updateOne(
        { _id: this.currentGameId },
        { status: 'playing', startedAt: new Date() }
      );

      // Broadcast playing start
      if (this.io) {
        this.io.emit('gamePhaseChange', { status: 'playing' });
      }

      // Start game loop
      this.startGameLoop();

      console.log(`🚀 Game ${this.currentGameId} started playing phase`);
    } catch (error) {
      console.error('Error starting playing phase:', error);
    }
  }

  // Main game loop
  private startGameLoop(): void {
    const startTime = Date.now();
    
    this.gameTimer = setInterval(async () => {
      if (!this.currentGameId) {
        this.stopGameLoop();
        return;
      }

      try {
        const timeElapsed = Date.now() - startTime;
        const currentMultiplier = this.calculateMultiplier(timeElapsed);
        
        // Get crash point from Redis
        const gameData = await redis.hgetall('game:current');
        const crashPoint = parseFloat(gameData.crashPoint);

        // Update current multiplier in Redis
        await redis.hset('game:current', {
          currentMultiplier,
          timeElapsed,
        });

        // Check if game should crash
        if (currentMultiplier >= crashPoint) {
          await this.crashGame(crashPoint);
          return;
        }

        // Process auto cash-outs
        await this.processAutoCashOuts(currentMultiplier);

        // Broadcast current state
        if (this.io) {
          this.io.emit('gameState', {
            gameId: this.currentGameId,
            status: 'playing',
            currentMultiplier,
            timeElapsed,
          });
        }

      } catch (error) {
        console.error('Error in game loop:', error);
        this.stopGameLoop();
      }
    }, 100); // Update every 100ms
  }

  // Process auto cash-outs
  private async processAutoCashOuts(currentMultiplier: number): Promise<void> {
    if (!this.currentGameId) return;

    try {
      const betsData = await redis.hgetall(`game:${this.currentGameId}:bets`);
      
      for (const [userId, betDataStr] of Object.entries(betsData)) {
        if (typeof betDataStr !== 'string') continue;
        const betData: BetData = JSON.parse(betDataStr);
        
        if (betData.autoCashOut && currentMultiplier >= betData.autoCashOut) {
          await this.cashOutBet(userId, currentMultiplier, true);
        }
      }
    } catch (error) {
      console.error('Error processing auto cash-outs:', error);
    }
  }

  // Crash the game
  private async crashGame(crashPoint: number): Promise<void> {
    if (!this.currentGameId) return;

    try {
      this.stopGameLoop();

      // Update Redis
      await redis.hset('game:current', {
        status: 'crashed',
        currentMultiplier: crashPoint,
      });

      // Update MongoDB
      await Game.updateOne(
        { _id: this.currentGameId },
        { 
          status: 'crashed',
          crashedAt: new Date(),
        }
      );

      // Process all remaining bets as lost
      await this.processLostBets();

      // Broadcast crash
      if (this.io) {
        this.io.emit('gameCrash', {
          gameId: this.currentGameId,
          crashPoint,
          status: 'crashed',
        });
      }

      console.log(`💥 Game ${this.currentGameId} crashed at ${crashPoint}x`);

      // Wait a bit, then start new game
      setTimeout(() => {
        this.startNewGame();
      }, 3000);

    } catch (error) {
      console.error('Error crashing game:', error);
    }
  }

  // Place a bet
  public async placeBet(userId: string, username: string, amount: number, betType: 'first' | 'second', autoCashOut?: number): Promise<{ success: boolean; message: string }> {
    if (!this.currentGameId) {
      return { success: false, message: 'No active game' };
    }

    try {
      // Check game state
      const gameState = await redis.hgetall('game:current');
      if (gameState.status !== 'betting') {
        return { success: false, message: 'Betting phase has ended' };
      }

      // Check if user already has this bet type
      const existingBet = await redis.hget(`game:${this.currentGameId}:bets`, `${userId}_${betType}`);
      if (existingBet) {
        return { success: false, message: `You already have a ${betType} bet for this game` };
      }

      // Check user balance
      const user = await User.findById(userId);
      if (!user || user.balance < amount) {
        return { success: false, message: 'Insufficient balance' };
      }

      // Validate bet amount
      const minBet = parseFloat(process.env.MIN_BET || '1.00');
      const maxBet = parseFloat(process.env.MAX_BET || '1000.00');
      if (amount < minBet || amount > maxBet) {
        return { success: false, message: `Bet amount must be between ${minBet} and ${maxBet}` };
      }

      // Deduct balance
      await User.updateOne(
        { _id: userId },
        { $inc: { balance: -amount } }
      );

      // Store bet in Redis
      const betData: BetData = {
        userId,
        username,
        betAmount: amount,
        autoCashOut,
        betType,
        placedAt: Date.now(),
      };

      await redis.hset(`game:${this.currentGameId}:bets`, `${userId}_${betType}`, JSON.stringify(betData));

      // Save bet to MongoDB
      const bet = new Bet({
        gameId: this.currentGameId,
        userId,
        username,
        betAmount: amount,
        autoCashOut,
        betType,
        status: 'active',
      });
      await bet.save();

      // Broadcast bet placed
      if (this.io) {
        this.io.emit('betPlaced', {
          gameId: this.currentGameId,
          userId,
          username,
          betAmount: amount,
          betType,
          autoCashOut,
        });
      }

      console.log(`💰 Bet placed: ${username} bet ${amount} (${betType})`);
      
      return { success: true, message: 'Bet placed successfully' };

    } catch (error) {
      console.error('Error placing bet:', error);
      return { success: false, message: 'Failed to place bet' };
    }
  }

  // Cash out a bet
  public async cashOutBet(userId: string, cashOutMultiplier?: number, isAuto: boolean = false): Promise<{ success: boolean; message: string; payout?: number }> {
    if (!this.currentGameId) {
      return { success: false, message: 'No active game' };
    }

    try {
      const gameState = await redis.hgetall('game:current');
      if (gameState.status !== 'playing') {
        return { success: false, message: 'Cannot cash out during this phase' };
      }

      const currentMultiplier = cashOutMultiplier || parseFloat(gameState.currentMultiplier);

      // Find user's active bet (try both first and second)
      let betData: BetData | null = null;
      let betKey = '';
      
      for (const betType of ['first', 'second']) {
        const key = `${userId}_${betType}`;
        const betDataStr = await redis.hget(`game:${this.currentGameId}:bets`, key);
        if (betDataStr) {
          betData = JSON.parse(betDataStr);
          betKey = key;
          break;
        }
      }

      if (!betData) {
        return { success: false, message: 'No active bet found' };
      }

      // Calculate payout
      const payout = betData.betAmount * currentMultiplier;

      // Update user balance
      await User.updateOne(
        { _id: userId },
        { $inc: { balance: payout } }
      );

      // Remove bet from Redis
      await redis.hdel(`game:${this.currentGameId}:bets`, betKey);

      // Update bet in MongoDB
      await Bet.updateOne(
        { gameId: this.currentGameId, userId, betType: betData.betType },
        {
          status: 'cashed_out',
          cashOutAt: currentMultiplier,
          payout,
          cashedAt: new Date(),
        }
      );

      // Broadcast cash out
      if (this.io) {
        this.io.emit('cashOut', {
          gameId: this.currentGameId,
          userId,
          username: betData.username,
          betAmount: betData.betAmount,
          cashOutAt: currentMultiplier,
          payout,
          isAuto,
        });
      }

      console.log(`💸 Cash out: ${betData.username} cashed out at ${currentMultiplier}x for ${payout}`);

      return { success: true, message: 'Successfully cashed out', payout };

    } catch (error) {
      console.error('Error cashing out bet:', error);
      return { success: false, message: 'Failed to cash out' };
    }
  }

  // Process lost bets when game crashes
  private async processLostBets(): Promise<void> {
    if (!this.currentGameId) return;

    try {
      const betsData = await redis.hgetall(`game:${this.currentGameId}:bets`);
      
      for (const [betKey, betDataStr] of Object.entries(betsData)) {
        if (typeof betDataStr !== 'string') continue;
        const betData: BetData = JSON.parse(betDataStr);
        
        // Update bet as lost in MongoDB
        await Bet.updateOne(
          { gameId: this.currentGameId, userId: betData.userId, betType: betData.betType },
          { status: 'lost' }
        );
      }

      // Clear all bets from Redis
      await redis.del(`game:${this.currentGameId}:bets`);
      
    } catch (error) {
      console.error('Error processing lost bets:', error);
    }
  }

  // Get next game number
  private async getNextGameNumber(): Promise<number> {
    const lastGame = await Game.findOne({}, {}, { sort: { gameNumber: -1 } });
    return lastGame ? lastGame.gameNumber + 1 : 1;
  }

  // Resume a game (after server restart)
  private resumeGame(gameData: any): void {
    // Implementation for resuming games after server restart
    console.log(`🔄 Resuming game: ${gameData.id}`);
    // This would need more complex logic to determine current game state
  }

  // Stop game loop
  private stopGameLoop(): void {
    if (this.gameTimer) {
      clearInterval(this.gameTimer);
      this.gameTimer = null;
    }
  }

  // Get current game state
  public async getCurrentGameState(): Promise<any> {
    const gameState = await redis.hgetall('game:current');
    if (!gameState.id) return null;

    // Get active bets
    const betsData = await redis.hgetall(`game:${gameState.id}:bets`);
    const activeBets = Object.values(betsData)
      .filter((betStr): betStr is string => typeof betStr === 'string')
      .map(betStr => JSON.parse(betStr));

    return {
      ...gameState,
      currentMultiplier: parseFloat(gameState.currentMultiplier),
      timeElapsed: parseInt(gameState.timeElapsed),
      activeBets,
    };
  }

  // Get game history
  public async getGameHistory(limit: number = 50): Promise<any[]> {
    await connectMongoDB();
    const games = await Game.find({ status: { $in: ['crashed', 'completed'] } })
      .sort({ gameNumber: -1 })
      .limit(limit)
      .select('gameNumber crashPoint startedAt crashedAt')
      .lean();

    return games;
  }
}

// Singleton instance
export const gameEngine = new GameEngine();
export default gameEngine;
