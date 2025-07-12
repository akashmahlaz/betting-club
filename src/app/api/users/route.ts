import { NextResponse } from 'next/server';
import connectMongoDB from '@/lib/mongodb';
import { User } from '@/models';

export async function POST(request: Request) {
  try {
    await connectMongoDB();
    
    const body = await request.json();
    const { username } = body;

    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return NextResponse.json({
        success: true,
        data: {
          userId: existingUser._id,
          username: existingUser.username,
          balance: existingUser.balance,
        },
      });
    }

    // Create new user with starting balance
    const user = new User({
      username,
      balance: 1000.00, // Starting balance
    });

    await user.save();

    return NextResponse.json({
      success: true,
      data: {
        userId: user._id,
        username: user.username,
        balance: user.balance,
      },
    });

  } catch (error) {
    console.error('Error creating/getting user:', error);
    return NextResponse.json(
      { error: 'Failed to create/get user' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    await connectMongoDB();
    
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: 'userId parameter is required' },
        { status: 400 }
      );
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        userId: user._id,
        username: user.username,
        balance: user.balance,
      },
    });

  } catch (error) {
    console.error('Error getting user:', error);
    return NextResponse.json(
      { error: 'Failed to get user' },
      { status: 500 }
    );
  }
}
