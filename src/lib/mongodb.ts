import mongoose from 'mongoose';

interface MongoConnection {
  isConnected?: number;
}

const connection: MongoConnection = {};

async function connectMongoDB(): Promise<void> {
  if (connection.isConnected) {
    console.log('📦 Using existing MongoDB connection');
    return;
  }

  try {
    const db = await mongoose.connect(process.env.MONGODB_URI!, {
      bufferCommands: false,
    });

    connection.isConnected = db.connections[0].readyState;
    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    throw error;
  }
}

export default connectMongoDB;
