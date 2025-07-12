import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = parseInt(process.env.PORT || '3000');

console.log('🚀 Starting Next.js crash game server...');

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  console.log('✅ Next.js app prepared');
  
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  // Initialize Socket.IO
  const io = new SocketIOServer(server, {
    cors: {
      origin: process.env.NEXT_PUBLIC_API_URL || `http://localhost:${port}`,
      methods: ['GET', 'POST'],
    },
  });

  console.log('🔌 Socket.IO server initialized');

  // Basic Socket.IO event handlers (Redis and game engine will be added later)
  io.on('connection', (socket) => {
    console.log(`👤 User connected: ${socket.id}`);

    socket.on('enterRoom', async (data) => {
      console.log(`🎮 User ${socket.id} entering room`);
      socket.join('game-room');
      socket.emit('connected', { message: 'Connected to game room' });
    });

    socket.on('disconnect', () => {
      console.log(`👋 User disconnected: ${socket.id}`);
    });
  });

  server
    .once('error', (err) => {
      console.error('❌ Server error:', err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`🚀 Server ready on http://${hostname}:${port}`);
      console.log('📡 Socket.IO ready for connections');
    });
}).catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
