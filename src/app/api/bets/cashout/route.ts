import { NextResponse } from 'next/server';
import { simpleGameEngine } from '@/lib/simpleGameEngine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId } = body;

    // Validate required fields
    if (!userId) {
      return NextResponse.json(
        { error: 'Missing required field: userId' },
        { status: 400 }
      );
    }

    // Cash out the bet
    const result = simpleGameEngine.cashOut(userId);

    return NextResponse.json({
      success: true,
      data: result,
    });

  } catch (error: any) {
    console.error('Error cashing out bet:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to cash out bet' },
      { status: 400 }
    );
  }
}
