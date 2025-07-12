import { NextResponse } from 'next/server';
import { gameEngine } from '@/lib/gameEngine';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    
    const history = await gameEngine.getGameHistory(limit);
    
    return NextResponse.json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error('Error getting game history:', error);
    return NextResponse.json(
      { error: 'Failed to get game history' },
      { status: 500 }
    );
  }
}
