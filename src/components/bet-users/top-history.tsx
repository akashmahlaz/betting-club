import React, { useEffect } from "react";
import MoonLoader from "react-spinners/MoonLoader";
import "./bets.scss";

interface TopStat {
  username?: string;
  amount?: number;
  betAmount?: number;
  multiplier?: number;
  crashPoint?: number;
  gameNumber?: number;
  timestamp: string;
}

const TopHistory = () => {
  const [type, setType] = React.useState(0);
  const [subType, setSubType] = React.useState('top_wins'); // top_wins, top_bets, top_multipliers
  const [history, setHistory] = React.useState<TopStat[]>([]);
  const [loadingEffect, setLoadingEffect] = React.useState(false);

  const periods = ['day', 'month', 'year'];
  const statTypes = [
    { key: 'top_wins', label: 'Top Wins' },
    { key: 'top_bets', label: 'Big Bets' },
    { key: 'top_multipliers', label: 'Lucky Rounds' }
  ];

  const callStats = async (period: string, statType: string) => {
    try {
      setLoadingEffect(true);
      const response = await fetch(`/api/stats?period=${period}&type=${statType}&limit=20`);
      
      if (response.ok) {
        const data = await response.json();
        setHistory(data.data || []);
      } else {
        console.log(`HTTP error! status: ${response.status}`);
        // Fallback to mock data
        setHistory(generateFallbackData(statType));
      }
      
      setTimeout(() => {
        setLoadingEffect(false);
      }, 500);
    } catch (error: any) {
      console.log("callStats error:", error);
      setHistory(generateFallbackData(statType));
      setLoadingEffect(false);
    }
  };

  const generateFallbackData = (statType: string): TopStat[] => {
    switch (statType) {
      case 'top_wins':
        return Array.from({ length: 10 }, (_, i) => ({
          username: `Player${i + 1}`,
          amount: Math.floor(Math.random() * 50000 + 1000),
          multiplier: +(Math.random() * 20 + 2).toFixed(2),
          timestamp: new Date(Date.now() - i * 3600000).toISOString()
        }));
      case 'top_bets':
        return Array.from({ length: 10 }, (_, i) => ({
          username: `HighRoller${i + 1}`,
          betAmount: Math.floor(Math.random() * 10000 + 500),
          gameNumber: Math.floor(Math.random() * 1000) + 1,
          timestamp: new Date(Date.now() - i * 3600000).toISOString()
        }));
      case 'top_multipliers':
        return Array.from({ length: 10 }, (_, i) => ({
          gameNumber: Math.floor(Math.random() * 1000) + 1,
          crashPoint: Math.floor(Math.random() * 100 + 10),
          timestamp: new Date(Date.now() - i * 3600000).toISOString()
        }));
      default:
        return [];
    }
  };

  useEffect(() => {
    callStats(periods[type], subType);
  }, [type, subType]);

  return (
    <>
      <div className="navigation-switcher-wrapper">
        <div className="navigation-switcher">
          <div
            className="slider"
            style={{ transform: `translate(${100 * type}px)` }}
          ></div>
          <button
            onClick={() => {
              setType(0);
              callStats('day', subType);
            }}
            className={`tab`}
          >
            Day
          </button>
          <button
            onClick={() => {
              setType(1);
              callStats('month', subType);
            }}
            className={`tab`}
          >
            Month
          </button>
          <button
            onClick={() => {
              setType(2);
              callStats('year', subType);
            }}
            className={`tab`}
          >
            Year
          </button>
        </div>
      </div>

      {/* Sub-navigation for stat types */}
      <div className="navigation-switcher-wrapper mt-2">
        <div className="navigation-switcher">
          {statTypes.map((stat, index) => (
            <button
              key={stat.key}
              onClick={() => {
                setSubType(stat.key);
                callStats(periods[type], stat.key);
              }}
              className={`tab ${subType === stat.key ? 'click' : ''}`}
            >
              {stat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="cdk-virtual-scroll-viewport">
        <div className="cdk-virtual-scroll-content-wrapper">
          {loadingEffect ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                height: "200px",
              }}
            >
              <MoonLoader color="#f39c12" />
            </div>
          ) : (
            <>
              {history.length === 0 ? (
                <div className="bet-item pr-2">
                  <div className="user">No data available</div>
                </div>
              ) : (
                history.map((item, key) => (
                  <div className="bet-item pr-2" key={key}>
                    <div className="user">
                      <div className="username">
                        {item.username || `Game #${item.gameNumber}`}
                      </div>
                    </div>
                    <div className="bet">
                      {subType === 'top_wins' && item.amount ? `₹${item.amount.toLocaleString()}` : ''}
                      {subType === 'top_bets' && item.betAmount ? `₹${item.betAmount.toLocaleString()}` : ''}
                      {subType === 'top_multipliers' && item.crashPoint ? `${item.crashPoint}x` : ''}
                    </div>
                    <div className="multiplier-block">
                      {subType === 'top_wins' && item.multiplier && (
                        <div className="bubble">{item.multiplier}x</div>
                      )}
                      {subType === 'top_multipliers' && (
                        <div className="bubble">💎</div>
                      )}
                    </div>
                    <div className="cash-out">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </div>
                    <div className="tools">
                      <div className="fairness-i"></div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default TopHistory;
