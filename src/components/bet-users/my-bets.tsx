import React from "react";
import { Context } from "@/context";
import { BetHistory, GameHistory } from "../../types/history";

const MyBets = () => {
    const state = React.useContext(Context);
    const [myBets, setMyBets] = React.useState<(BetHistory | GameHistory)[]>([]);
    const [loading, setLoading] = React.useState(false);

    const fetchMyBets = async () => {
        setLoading(true);
        try {
            // For demo, use a mock user ID - in production, get from auth
            const userId = localStorage.getItem('crashgame_user_id') || 'demo_user';
            
            const response = await fetch(`/api/users/bets?userId=${userId}&limit=50`);
            const data = await response.json();
            
            if (data.success) {
                setMyBets(data.data);
            }
        } catch (error) {
            console.error('Error fetching my bets:', error);
        } finally {
            setLoading(false);
        }
    };

    React.useEffect(() => {
        fetchMyBets();
    }, []);

    // Also use legacy myBets from context if available
    const legacyBets = state?.state?.myBets || [];
    const displayBets = myBets.length > 0 ? myBets : legacyBets;

    const isBetHistory = (bet: any): bet is BetHistory => {
        return bet && typeof bet === 'object' && 'status' in bet;
    }

    return (
        <>
            <div className="legend">
                <div className="date">Date</div>
                <div className="bet-100">
                    <span className="bet">Bet, INR</span>
                    <span>X</span>
                    <span className="cash-out"> Cash out, INR </span>
                </div>
                <div className="tools"></div>
            </div>
            <div className="cdk-virtual-scroll-viewport">
                <div className="cdk-virtual-scroll-content-wrapper">
                    {loading && (
                        <div className="bet-item pr-2">
                            <div className="user">Loading bets...</div>
                        </div>
                    )}
                    {!loading && displayBets.length === 0 && (
                        <div className="bet-item pr-2">
                            <div className="user">No bets found</div>
                        </div>
                    )}
                    {displayBets.map((bet, key) => {
                        if (isBetHistory(bet)) {
                            return (
                                <div className={`bet-item pr-2 ${bet.status === 'cashed_out' ? "celebrated" : ""}`} key={key}>
                                    <div className="user">
                                        <div className="username">
                                            {new Date(bet.placedAt).getHours() + ":" + new Date(bet.placedAt).getMinutes().toString().padStart(2, '0')}
                                        </div>
                                    </div>
                                    <div className="bet">
                                        {Number(bet.betAmount).toFixed(2)}
                                    </div>
                                    {bet.status === 'cashed_out' && bet.cashOutAt &&
                                        <div className="multiplier-block">
                                            <div className="bubble">{Number(bet.cashOutAt).toFixed(2)}</div>
                                        </div>
                                    }
                                    <div className="cash-out">
                                        {bet.status === 'cashed_out' ? Number(bet.payout || (bet.betAmount * (bet.cashOutAt || 0))).toFixed(2) : ""}
                                    </div>
                                    <div className="tools">
                                        <div className="fairness-i"></div>
                                        <div className="share-i"></div>
                                    </div>
                                </div>
                            )
                        }
                        return null;
                    })}
                </div>
            </div>
        </>
    )
}

export default MyBets;