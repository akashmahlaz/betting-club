import mongoose, { Document, Schema } from 'mongoose';

// User Model
export interface IUser extends Document {
  _id: string;
  username: string;
  balance: number;
  currency: string;
  status: 'active' | 'inactive' | 'banned';
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true },
  balance: { type: Number, default: 1000.00 }, // Starting balance for demo
  currency: { type: String, default: 'USD' },
  status: { type: String, enum: ['active', 'inactive', 'banned'], default: 'active' },
}, {
  timestamps: true,
});

// Game Model
export interface IGame extends Document {
  _id: string;
  gameNumber: number;
  crashPoint: number;
  seed: string;
  hash: string;
  startedAt: Date;
  crashedAt?: Date;
  status: 'waiting' | 'betting' | 'playing' | 'crashed' | 'completed';
  totalBets: number;
  totalPayout: number;
}

const GameSchema = new Schema<IGame>({
  gameNumber: { type: Number, required: true, unique: true },
  crashPoint: { type: Number, required: true },
  seed: { type: String, required: true },
  hash: { type: String, required: true },
  startedAt: { type: Date, default: Date.now },
  crashedAt: { type: Date },
  status: { 
    type: String, 
    enum: ['waiting', 'betting', 'playing', 'crashed', 'completed'], 
    default: 'waiting' 
  },
  totalBets: { type: Number, default: 0 },
  totalPayout: { type: Number, default: 0 },
});

// Bet Model
export interface IBet extends Document {
  _id: string;
  gameId: string;
  userId: string;
  username: string;
  betAmount: number;
  cashOutAt?: number;
  payout?: number;
  autoCashOut?: number;
  betType: 'first' | 'second';
  status: 'active' | 'cashed_out' | 'lost';
  placedAt: Date;
  cashedAt?: Date;
}

const BetSchema = new Schema<IBet>({
  gameId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  username: { type: String, required: true },
  betAmount: { type: Number, required: true, min: 0.01 },
  cashOutAt: { type: Number },
  payout: { type: Number },
  autoCashOut: { type: Number },
  betType: { type: String, enum: ['first', 'second'], required: true },
  status: { type: String, enum: ['active', 'cashed_out', 'lost'], default: 'active' },
  placedAt: { type: Date, default: Date.now },
  cashedAt: { type: Date },
});

// Create indexes for better performance
BetSchema.index({ gameId: 1, userId: 1 });
BetSchema.index({ userId: 1, placedAt: -1 });
GameSchema.index({ gameNumber: -1 });
GameSchema.index({ status: 1 });

// Export models
export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export const Game = mongoose.models.Game || mongoose.model<IGame>('Game', GameSchema);
export const Bet = mongoose.models.Bet || mongoose.model<IBet>('Bet', BetSchema);
