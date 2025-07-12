/* eslint-disable react-hooks/exhaustive-deps */
import React from "react";
// import { useCrashContext } from "../Main/context";
import "./crash.scss";
import Unity from "react-unity-webgl";
// Image moved to public/images/propeller.png
import { Context } from "@/context";

let currentFlag = 0;

export default function WebGLStarter() {
	const { GameState, currentNum, time, unityState, myUnityContext, setCurrentTarget } = React.useContext(Context)
	const [target, setTarget] = React.useState(1);
	const [waiting, setWaiting] = React.useState(0);
	const [flag, setFlag] = React.useState(1);

	// Debug logs
	React.useEffect(() => {
		console.log("🎮 Game State Changed:", { GameState, currentNum, time, unityState });
	}, [GameState, currentNum, time, unityState]);

	React.useEffect(() => {
		console.log("🎯 Unity Context:", myUnityContext);
		console.log("🔗 Unity State:", unityState);
	}, [myUnityContext, unityState]);

	React.useEffect(() => {
		let myInterval: NodeJS.Timeout;
		if (GameState === "PLAYING") {
			setFlag(2);
			let startTime = Date.now() - time;
			let currentTime;
			let calculatedNum;
			const getCurrentTime = (e: number) => {
				currentTime = (Date.now() - startTime) / 1000;
				// Use same formula as backend with safety checks
				const rawNum = 1 + 0.06 * currentTime + Math.pow((0.06 * currentTime), 2) - Math.pow((0.04 * currentTime), 3) + Math.pow((0.04 * currentTime), 4);
				
				// Cap multiplier at reasonable value and ensure it's not NaN or Infinity
				calculatedNum = Math.min(Math.max(rawNum, 1.00), 999.99);
				
				// Ensure it's always a finite number
				if (!isFinite(calculatedNum)) {
					calculatedNum = 1.00;
				}
				if (calculatedNum > 2 && e === 2) {
					setFlag(3);
				} else if (calculatedNum > 10 && e === 3) {
					setFlag(4);
				}
				setTarget(calculatedNum);
				setCurrentTarget(calculatedNum);
			}
			myInterval = setInterval(() => {
				getCurrentTime(currentFlag);
			}, 20);
		} else if (GameState === "GAMEEND") {
			setFlag(5);
			let finalMultiplier = typeof currentNum === 'string' ? parseFloat(currentNum) : currentNum;
			
			// Ensure finite number with reasonable bounds
			if (!isFinite(finalMultiplier) || finalMultiplier < 1) {
				finalMultiplier = 1.00;
			} else if (finalMultiplier > 999.99) {
				finalMultiplier = 999.99;
			}
			
			setCurrentTarget(finalMultiplier);
			setTarget(finalMultiplier);
		} else if (GameState === "BET") {
			setFlag(1);
			let startWaiting = Date.now() - time;
			setTarget(1);
			setCurrentTarget(1);

			myInterval = setInterval(() => {
				setWaiting(Date.now() - startWaiting);
			}, 20);
		}
		return () => clearInterval(myInterval);
	}, [GameState, time, currentNum])

	React.useEffect(() => {
		console.log('🎮 Sending Unity game state update:', { 
			flag, 
			GameState, 
			currentNum: typeof currentNum === 'string' ? parseFloat(currentNum) : currentNum,
			target: target,
			unityState: unityState
		});
		
		// Send data to Unity even if unityState is not fully ready yet
		if (myUnityContext) {
			const gameData = {
				gameState: flag,
				currentMultiplier: typeof currentNum === 'string' ? parseFloat(currentNum) : currentNum,
				gamePhase: GameState,
				target: target
			};
			
			console.log('📤 Sending to Unity GameManager:', gameData);
			try {
				myUnityContext.send("GameManager", "RequestToken", JSON.stringify(gameData));
			} catch (error) {
				console.error('❌ Failed to send to Unity:', error);
			}
		} else {
			console.warn('⚠️ Unity context not available yet');
		}
		currentFlag = flag;
	}, [flag, myUnityContext, currentNum, target, GameState]);

	return (
		<div className="crash-container">
			<div className="canvas">
				<Unity unityContext={myUnityContext} matchWebGLToCanvasSize={true} />
			</div>
			<div className="crash-text-container">
				{GameState === "BET" ? (
					<div className={`crashtext wait font-9`} >
						<div className="rotate">
							<img width={100} height={100} src="/images/propeller.png" alt="propellar"></img>
						</div>
						<div className="waiting-font">WAITING FOR NEXT ROUND</div>
						<div className="waiting">
							<div style={{ width: `${(5000 - waiting) * 100 / 5000}%` }}></div>
						</div>
					</div>
				) : (
					<div className={`crashtext ${GameState === "GAMEEND" && "red"}`}>
						{GameState === "GAMEEND" && <div className="flew-away">FLEW AWAY!</div>}
						<div>
							{(() => {
								const displayNum = target - 0.01;
								const safeNum = isFinite(displayNum) && displayNum >= 1 ? displayNum : 1.00;
								return Math.min(safeNum, 999.99).toFixed(2);
							})()} <span className="font-[900]">x</span>
						</div>
					</div>
				)}
			</div>
		</div>
	);
};

