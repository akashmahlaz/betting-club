// Simple in-memory game engine for testing
export interface GameState {
  id: string;
  status: 'waiting' | 'betting' | 'playing' | 'crashed';
  currentMultiplier: number;
  startTime: number;
}

export interface BetData {
  userId: string;
  username: string;
  betAmount: number;
  betType: 'first' | 'second';
}

class SimpleGameEngine {
  private currentGame: GameState | null = null;
  private bets: Map<string, BetData> = new Map();
  private gameTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startNewGame();
  }

  private startNewGame() {
    const gameId = `game_${Date.now()}`;
    this.currentGame = {
      id: gameId,
      status: 'betting',
      currentMultiplier: 1.0,
      startTime: Date.now(),
    };
    
    console.log(`🎮 New game started: ${gameId}`);
    
    // Start playing phase after 5 seconds
    setTimeout(() => {
      this.startPlayingPhase();
    }, 5000);
  }

  private startPlayingPhase() {
    if (!this.currentGame) return;
    
    this.currentGame.status = 'playing';
    this.currentGame.startTime = Date.now();
    
    // Simple multiplier increase
    this.gameTimer = setInterval(() => {
      if (!this.currentGame || this.currentGame.status !== 'playing') return;
      
      const timeElapsed = (Date.now() - this.currentGame.startTime) / 1000;
      this.currentGame.currentMultiplier = 1 + (timeElapsed * 0.1);
      
      // Crash at random point between 1.5x and 5.0x
      const crashPoint = 1.5 + Math.random() * 3.5;
      if (this.currentGame.currentMultiplier >= crashPoint) {
        this.crashGame();
      }
    }, 100);
  }

  private crashGame() {
    if (!this.currentGame) return;
    
    this.currentGame.status = 'crashed';
    if (this.gameTimer) {
      clearInterval(this.gameTimer);
      this.gameTimer = null;
    }
    
    console.log(`💥 Game crashed at ${this.currentGame.currentMultiplier.toFixed(2)}x`);
    
    // Clear bets and start new game
    this.bets.clear();
    setTimeout(() => {
      this.startNewGame();
    }, 3000);
  }

  public getCurrentGameState() {
    return this.currentGame;
  }

  public placeBet(userId: string, username: string, betAmount: number, betType: 'first' | 'second') {
    if (!this.currentGame || this.currentGame.status !== 'betting') {
      return { success: false, message: 'Betting is not available' };
    }

    const betKey = `${userId}_${betType}`;
    if (this.bets.has(betKey)) {
      return { success: false, message: 'You already have a bet of this type' };
    }

    this.bets.set(betKey, { userId, username, betAmount, betType });
    console.log(`💰 Bet placed: ${username} bet ${betAmount}`);
    
    return { success: true, message: 'Bet placed successfully' };
  }

  public cashOut(userId: string) {
    if (!this.currentGame || this.currentGame.status !== 'playing') {
      return { success: false, message: 'Cash out not available' };
    }

    const betKey = Array.from(this.bets.keys()).find(key => key.startsWith(userId));
    if (!betKey) {
      return { success: false, message: 'No active bet found' };
    }

    const bet = this.bets.get(betKey)!;
    const payout = bet.betAmount * this.currentGame.currentMultiplier;
    
    this.bets.delete(betKey);
    console.log(`💸 Cash out: ${bet.username} cashed out for ${payout.toFixed(2)}`);
    
    return { success: true, message: 'Cashed out successfully', payout };
  }
}

export const simpleGameEngine = new SimpleGameEngine();
export default simpleGameEngine;
