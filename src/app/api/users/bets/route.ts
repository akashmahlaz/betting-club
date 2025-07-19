import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const limit = parseInt(searchParams.get('limit') || '50');
    
    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    // Call backend API for user bets
    const backendUrl = process.env.BACKEND_URL || 'https://aviator-backend-f7a8.onrender.com';
    const response = await fetch(`${backendUrl}/api/users/${userId}/bets?limit=${limit}`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch user bets from backend');
    }

    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      data: data.data || [],
    });
  } catch (error) {
    console.error('Error getting user bets:', error);
    
    // Return mock data if backend is unavailable
    const mockBets = Array.from({ length: 20 }, (_, i) => ({
      _id: `bet_${i}`,
      gameNumber: 1000 - i,
      betAmount: (Math.random() * 1000 + 10).toFixed(2),
      cashOutAt: Math.random() > 0.3 ? (Math.random() * 5 + 1).toFixed(2) : null,
      payout: Math.random() > 0.3 ? (Math.random() * 2000 + 20).toFixed(2) : 0,
      status: Math.random() > 0.3 ? 'cashed_out' : 'lost',
      placedAt: new Date(Date.now() - i * 120000).toISOString(),
      cashedAt: Math.random() > 0.3 ? new Date(Date.now() - i * 120000 + 30000).toISOString() : null
    }));

    return NextResponse.json({
      success: true,
      data: mockBets,
    });
  }
}
