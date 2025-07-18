/* eslint-disable react-hooks/exhaustive-deps */
"use client";
import React, { useEffect } from "react";
import { UnityContext } from "react-unity-webgl";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import { config } from "./config";
import {
  UserType,
  BettedUserType,
  GameHistory,
  ContextType,
  ContextDataType,
  MsgUserType,
  GameBetLimit,
  UserStatusType,
  GameStatusType,
  LoadingType,
  unityContext as sharedUnityContext,
  init_state as sharedInitState,
  init_userInfo,
} from "./utils/interfaces";
import { Socket } from "socket.io-client";

export interface PlayerType {
  auto: boolean;
  betted: boolean;
  cashouted: boolean;
  betAmount: number;
  cashAmount: number;
  target: number;
}

const Context = React.createContext<ContextType>(null!);

// Use environment variable for socket backend URL
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "https://aviator-backend-f7a8.onrender.com";

// Initialize socket only on client side
let socket: Socket;
if (typeof window !== "undefined") {
  socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling']
  });
} else {
  // Dummy socket for SSR
  socket = {} as Socket;
}

export const callCashOut = (at: number, index: "f" | "s") => {
  if (typeof window !== "undefined" && socket) {
    let data = { type: index, endTarget: at };
    socket.emit("cashOut", data);
  }
};

let fIncreaseAmount = 0;
let fDecreaseAmount = 0;
let sIncreaseAmount = 0;
let sDecreaseAmount = 0;

let newState: ContextDataType;
let newBetState: UserStatusType;

export const Provider = ({ children }: any) => {
  // Get token from URL params (Next.js compatible)
  const [token, setToken] = React.useState<string>("");
  
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      setToken(urlParams.get("cert") || "");
    }
  }, []);

  const [state, setState] = React.useState<ContextDataType>(sharedInitState);
  const [userInfo, setUserInfo] = React.useState<UserType>(init_userInfo);
  const [msgData, setMsgData] = React.useState<MsgUserType[]>([]);
  const [msgTab, setMsgTab] = React.useState<boolean>(false);
  const [msgReceived, setMsgReceived] = React.useState<boolean>(false);
  const [platformLoading, setPlatformLoading] = React.useState<boolean>(false);
  const [errorBackend, setErrorBackend] = React.useState<boolean>(false);
  const [secure, setSecure] = React.useState<boolean>(false);
  const [userSeedText, setUserSeedText] = React.useState<string>("");
  const [globalUserInfo, setGlobalUserInfo] = React.useState<UserType>(init_userInfo);
  const [fLoading, setFLoading] = React.useState<boolean>(false);
  const [sLoading, setSLoading] = React.useState<boolean>(false);

  newState = state;
  const [unity, setUnity] = React.useState({
    unityState: false,
    unityLoading: false,
    currentProgress: 0,
  });
  
  const [gameState, setGameState] = React.useState({
    currentNum: 0,
    currentSecondNum: 0,
    GameState: "",
    time: 0,
  });

  const [bettedUsers, setBettedUsers] = React.useState<BettedUserType[]>([]);
  
  const update = (attrs: Partial<ContextDataType>) => {
    setState({ ...state, ...attrs });
  };
  
  const [previousHand, setPreviousHand] = React.useState<UserType[]>([]);
  const [history, setHistory] = React.useState<number[]>([]);
  
  const [userBetState, setUserBetState] = React.useState<UserStatusType>({
    fbetState: false,
    fbetted: false,
    sbetState: false,
    sbetted: false,
  });
  
  newBetState = userBetState;
  const [rechargeState, setRechargeState] = React.useState(false);
  const [currentTarget, setCurrentTarget] = React.useState(0);
  
  const updateUserBetState = (attrs: Partial<UserStatusType>) => {
    setUserBetState({ ...userBetState, ...attrs });
  };

  const [betLimit, setBetLimit] = React.useState<GameBetLimit>({
    maxBet: 1000,
    minBet: 1,
  });

  // Unity Context Setup
  React.useEffect(function () {
    if (typeof window !== "undefined") {
      sharedUnityContext.on("GameController", function (message) {
        if (message === "Ready") {
          setUnity({
            currentProgress: 100,
            unityLoading: true,
            unityState: true,
          });
        }
      });
      
      sharedUnityContext.on("progress", (progression) => {
        const currentProgress = progression * 100;
        if (progression === 1) {
          setUnity({ currentProgress, unityLoading: true, unityState: true });
        } else {
          setUnity({ currentProgress, unityLoading: false, unityState: false });
        }
      });
      
      return () => sharedUnityContext.removeAllEventListeners();
    }
  }, []);

  // Socket.io Setup
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    console.log('🔌 Main Context connecting to socket...');
    
    socket.on("connect", () => {
      console.log('✅ Main Context socket connected!');
      // Remove token requirement for demo
      // socket.emit("enterRoom", { token });
    });

    socket.on("disconnect", () => {
      console.log('❌ Main Context socket disconnected');
    });

    socket.on("bettedUserInfo", (bettedUsers: BettedUserType[]) => {
      setBettedUsers(bettedUsers);
    });

    socket.on("myBetState", (user: UserType) => {
      const attrs = { ...userBetState };
      attrs.fbetState = false;
      attrs.fbetted = user.f.betted;
      attrs.sbetState = false;
      attrs.sbetted = user.s.betted;
      setUserBetState(attrs);
    });

    socket.on("myInfo", (user: UserType) => {
      let attrs = { ...state };
      attrs.userInfo.balance = user.balance;
      attrs.userInfo.userType = user.userType;
      attrs.userInfo.userName = user.userName;
      update(attrs);
    });

    socket.on("history", (history: any) => {
      setHistory(history);
    });

    socket.on("gameState", (gameState: any) => {
      console.log('🔄 Main Context received gameState:', gameState);
      setGameState(gameState);
    });

    socket.on("previousHand", (previousHand: UserType[]) => {
      setPreviousHand(previousHand);
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("bettedUserInfo");
      socket.off("myBetState");
      socket.off("myInfo");
      socket.off("history");
      socket.off("gameState");
      socket.off("previousHand");
    };
  }, []); // Remove token dependency for demo

  // Context value
  const contextValue: ContextType = {
    // State
    state,
    userInfo,
    socket,
    msgData,
    platformLoading,
    msgTab,
    errorBackend,
    unityState: unity.unityState,
    unityLoading: unity.unityLoading,
    currentProgress: unity.currentProgress,
    globalUserInfo,
    bettedUsers,
    previousHand,
    history,
    rechargeState,
    secure,
    msgReceived,
    myUnityContext: sharedUnityContext,
    userSeedText,
    currentTarget,
    fLoading,
    sLoading,
    
    // Game State - Ensure proper number formatting for Unity
    currentNum: typeof gameState.currentNum === 'number' ? gameState.currentNum.toString() : gameState.currentNum || "1.00",
    currentSecondNum: typeof gameState.currentSecondNum === 'number' ? gameState.currentSecondNum : parseFloat(gameState.currentSecondNum) || 1.00,
    GameState: gameState.GameState || "BET",
    time: gameState.time || Date.now(),
    
    // Bet State
    fbetState: userBetState.fbetState,
    fbetted: userBetState.fbetted,
    sbetState: userBetState.sbetState,
    sbetted: userBetState.sbetted,
    
    // Bet Limits
    maxBet: betLimit.maxBet,
    minBet: betLimit.minBet,
    
    // Methods
    setFLoading: (attrs: Boolean) => setFLoading(Boolean(attrs)),
    setSLoading: (attrs: Boolean) => setSLoading(Boolean(attrs)),
    setCurrentTarget,
    setMsgReceived,
    update,
    updateUserInfo: (attrs: Partial<UserType>) => {
      setUserInfo({ ...userInfo, ...attrs });
    },
    getMyBets: () => {
      // Implementation for getting user bets
    },
    updateUserBetState,
    setMsgData,
    handleGetSeed: () => {
      // Implementation for getting seed
    },
    handleGetSeedOfRound: (attrs: Number) => {
      // Implementation for getting seed of specific round
      return {
        createdAt: new Date().toISOString(),
        serverSeed: "sample_server_seed",
        seedOfUsers: [{ seed: "sample_user_seed" }]
      };
    },
    handlePlaceBet: () => {
      // Implementation for placing bet
    },
    toggleMsgTab: () => {
      setMsgTab(!msgTab);
    },
    handleChangeUserSeed: (attrs: string) => {
      setUserSeedText(attrs);
    },
  };

  return (
    <Context.Provider value={contextValue}>
      {children}
    </Context.Provider>
  );
};

export { Context };
export type { BettedUserType, UserType, GameHistory, ContextType, ContextDataType, MsgUserType, GameBetLimit, GameStatusType, LoadingType };
