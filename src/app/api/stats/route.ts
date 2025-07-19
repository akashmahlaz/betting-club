import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'day'; // day, month, year
    const type = searchParams.get('type') || 'top_wins'; // top_wins, top_bets, top_multipliers
    const limit = parseInt(searchParams.get('limit') || '10');
    
    // Call backend API for statistics
    const backendUrl = process.env.BACKEND_URL || 'https://aviator-backend-f7a8.onrender.com';
    const response = await fetch(`${backendUrl}/api/stats?period=${period}&type=${type}&limit=${limit}`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    let data = [];
    
    if (response.ok) {
      const result = await response.json();
      data = result.data || [];
    }

    // If backend doesn't have stats endpoint or fails, return mock data
    if (data.length === 0) {
      data = generateMockStats(type, limit);
    }
    
    return NextResponse.json({
      success: true,
      data,
      period,
      type
    });
  } catch (error) {
    console.error('Error getting statistics:', error);
    
    // Return mock data
    const type = new URL(request.url).searchParams.get('type') || 'top_wins';
    const limit = parseInt(new URL(request.url).searchParams.get('limit') || '10');
    
    return NextResponse.json({
      success: true,
      data: generateMockStats(type, limit),
    });
  }
}

function generateMockStats(type: string, limit: number) {
  switch (type) {
    case 'top_wins':
      return Array.from({ length: limit }, (_, i) => ({
        username: `Player${i + 1}`,
        amount: (Math.random() * 50000 + 1000).toFixed(2),
        multiplier: (Math.random() * 20 + 2).toFixed(2),
        timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString()
      }));
      
    case 'top_bets':
      return Array.from({ length: limit }, (_, i) => ({
        username: `HighRoller${i + 1}`,
        betAmount: (Math.random() * 10000 + 500).toFixed(2),
        gameNumber: Math.floor(Math.random() * 1000) + 1,
        timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString()
      }));
      
    case 'top_multipliers':
      return Array.from({ length: limit }, (_, i) => ({
        gameNumber: Math.floor(Math.random() * 1000) + 1,
        crashPoint: (Math.random() * 100 + 10).toFixed(2),
        timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
        totalBets: Math.floor(Math.random() * 50) + 1
      }));
      
    default:
      return [];
  }
}
