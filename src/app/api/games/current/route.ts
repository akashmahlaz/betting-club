import { NextResponse } from 'next/server';
import { simpleGameEngine } from '@/lib/simpleGameEngine';

export async function GET() {
  try {
    const gameState = simpleGameEngine.getCurrentGameState();
    
    if (!gameState) {
      return NextResponse.json(
        { error: 'No active game found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: gameState,
    });
  } catch (error) {
    console.error('Error getting current game state:', error);
    return NextResponse.json(
      { error: 'Failed to get game state' },
      { status: 500 }
    );
  }
}
