// Simple user management for development
// In production, this would integrate with a proper auth system

let currentUser: { userId: string; username: string; balance: number } | null = null;

export const getCurrentUser = () => currentUser;

export const initializeUser = async (username?: string): Promise<{ userId: string; username: string; balance: number }> => {
  try {
    // Use provided username or generate a random one
    const userUsername = username || `Player_${Math.random().toString(36).substr(2, 6)}`;
    
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username: userUsername }),
    });

    if (!response.ok) {
      throw new Error('Failed to create/get user');
    }

    const result = await response.json();
    currentUser = result.data;
    
    // Store in localStorage for persistence
    localStorage.setItem('crashgame_user', JSON.stringify(currentUser));
    
    return currentUser!;
  } catch (error) {
    console.error('Error initializing user:', error);
    throw error;
  }
};

export const loadUserFromStorage = (): { userId: string; username: string; balance: number } | null => {
  try {
    const stored = localStorage.getItem('crashgame_user');
    if (stored) {
      currentUser = JSON.parse(stored);
      return currentUser;
    }
  } catch (error) {
    console.error('Error loading user from storage:', error);
  }
  return null;
};

export const updateUserBalance = async (userId: string): Promise<number> => {
  try {
    const response = await fetch(`/api/users?userId=${userId}`);
    if (!response.ok) {
      throw new Error('Failed to get user balance');
    }
    
    const result = await response.json();
    if (currentUser) {
      currentUser.balance = result.data.balance;
      localStorage.setItem('crashgame_user', JSON.stringify(currentUser));
    }
    
    return result.data.balance;
  } catch (error) {
    console.error('Error updating user balance:', error);
    throw error;
  }
};
