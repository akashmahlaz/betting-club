import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    
    // Call backend API for real history data
    const backendUrl = process.env.BACKEND_URL || 'https://aviator-backend-f7a8.onrender.com';
    const response = await fetch(`${backendUrl}/api/games/history?limit=${limit}`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch history from backend');
    }

    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      data: data.data || [],
    });
  } catch (error) {
    console.error('Error getting game history:', error);
    
    // Return mock data if backend is unavailable
    const mockHistory = Array.from({ length: 50 }, (_, i) => ({
      gameNumber: 1000 - i,
      crashPoint: (Math.random() * 10 + 1).toFixed(2),
      startedAt: new Date(Date.now() - i * 60000).toISOString(),
      crashedAt: new Date(Date.now() - i * 60000 + 30000).toISOString(),
      totalBets: Math.floor(Math.random() * 20) + 1,
      totalPayout: (Math.random() * 10000).toFixed(2)
    }));

    return NextResponse.json({
      success: true,
      data: mockHistory,
    });
  }
}
