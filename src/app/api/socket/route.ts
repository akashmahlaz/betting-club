import { NextRequest } from 'next/server';
import { Server as ServerIO } from 'socket.io';
import { Server as NetServer } from 'http';

// Store the Socket.IO server instance
let io: ServerIO;

export async function GET(req: NextRequest) {
  if (!io) {
    console.log('🔌 Initializing Socket.IO server...');
    
    // Get the server instance from Next.js
    const res = new Response();
    const server = (res as any).socket?.server as NetServer;
    
    if (server) {
      io = new ServerIO(server, {
        path: '/api/socket',
        cors: {
          origin: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000',
          methods: ['GET', 'POST'],
        },
      });

      io.on('connection', (socket) => {
        console.log(`👤 User connected: ${socket.id}`);

        socket.on('enterRoom', (data) => {
          console.log(`🎮 User ${socket.id} entering room`);
          socket.join('game-room');
          socket.emit('connected', { message: 'Connected to game room' });
        });

        socket.on('disconnect', () => {
          console.log(`👋 User disconnected: ${socket.id}`);
        });
      });

      console.log('✅ Socket.IO server initialized');
    }
  }

  return new Response('Socket.IO server initialized', { status: 200 });
}
