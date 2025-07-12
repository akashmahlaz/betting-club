import { NextResponse } from 'next/server';
import { simpleGameEngine } from '@/lib/simpleGameEngine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, username, amount, betType } = body;

    // Validate required fields
    if (!userId || !username || !amount || !betType) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, username, amount, betType' },
        { status: 400 }
      );
    }

    // Validate bet type
    if (!['first', 'second'].includes(betType)) {
      return NextResponse.json(
        { error: 'Invalid bet type. Must be "first" or "second"' },
        { status: 400 }
      );
    }

    // Validate bet amount
    const betAmount = parseFloat(amount);
    if (isNaN(betAmount) || betAmount <= 0) {
      return NextResponse.json(
        { error: 'Invalid bet amount' },
        { status: 400 }
      );
    }

    if (betAmount < 10 || betAmount > 10000) {
      return NextResponse.json(
        { error: 'Bet amount must be between $10 and $10,000' },
        { status: 400 }
      );
    }

    // Place the bet
    const bet = simpleGameEngine.placeBet(userId, username, betAmount, betType);

    return NextResponse.json({
      success: true,
      data: bet,
    });

  } catch (error: any) {
    console.error('Error placing bet:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to place bet' },
      { status: 400 }
    );
  }
}
