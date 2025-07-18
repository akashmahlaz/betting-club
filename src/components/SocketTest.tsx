"use client";

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface GameState {
  status: string;
  currentMultiplier: number;
  gameId: number;
  bets: any[];
}

export default function SocketTest() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [multiplier, setMultiplier] = useState(1.0);

  useEffect(() => {
    // Use environment variable for socket backend URL
    const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "https://aviator-backend-f7a8.onrender.com";
    // Connect to Express backend
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('✅ Connected to backend!');
      setConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('❌ Disconnected from backend');
      setConnected(false);
    });

    newSocket.on('gameState', (data: GameState) => {
      console.log('🎮 Game state:', data);
      setGameState(data);
    });

    newSocket.on('multiplierUpdate', (data: { multiplier: number }) => {
      console.log('📈 Multiplier update:', data.multiplier);
      setMultiplier(data.multiplier);
    });

    newSocket.on('gameCrashed', (data: any) => {
      console.log('💥 Game crashed!', data);
    });

    newSocket.on('gameStarted', (data: any) => {
      console.log('🚀 Game started!', data);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const placeBet = () => {
    if (socket && connected) {
      socket.emit('placeBet', {
        userId: 'test-user-' + Date.now(),
        username: 'TestUser',
        amount: 10,
        betType: 'first'
      });
    }
  };

  const cashOut = () => {
    if (socket && connected) {
      socket.emit('cashOut', {
        userId: 'test-user-' + Date.now()
      });
    }
  };

  return (
    <div style={{ 
      position: 'fixed', 
      top: '10px', 
      right: '10px', 
      background: 'rgba(0,0,0,0.8)', 
      color: 'white', 
      padding: '20px', 
      borderRadius: '10px',
      zIndex: 9999,
      minWidth: '300px'
    }}>
      <h3>🔌 Socket.IO Test</h3>
      <p>Status: {connected ? '✅ Connected' : '❌ Disconnected'}</p>
      
      {gameState && (
        <div>
          <p>🎮 Game Status: {gameState.status}</p>
          <p>📈 Multiplier: {multiplier.toFixed(2)}x</p>
          <p>🎯 Game ID: {gameState.gameId}</p>
          <p>👥 Bets: {gameState.bets.length}</p>
        </div>
      )}
      
      <div style={{ marginTop: '10px' }}>
        <button 
          onClick={placeBet} 
          disabled={!connected}
          style={{ 
            margin: '5px', 
            padding: '5px 10px',
            background: connected ? '#4CAF50' : '#666',
            color: 'white',
            border: 'none',
            borderRadius: '3px'
          }}
        >
          💰 Place Bet
        </button>
        
        <button 
          onClick={cashOut} 
          disabled={!connected}
          style={{ 
            margin: '5px', 
            padding: '5px 10px',
            background: connected ? '#FF5722' : '#666',
            color: 'white',
            border: 'none',
            borderRadius: '3px'
          }}
        >
          💸 Cash Out
        </button>
      </div>
    </div>
  );
}
