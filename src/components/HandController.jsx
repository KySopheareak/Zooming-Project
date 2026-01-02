import React, { useEffect, useRef, useState } from 'react';
import { Hands, HAND_CONNECTIONS } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

export function HandController({ onZoomChange, onPointerMove, onGesture, onPan, isPointerEnabled = true }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const [loading, setLoading] = useState(true);
    const previousDistance = useRef(null);

    useEffect(() => {
        const videoElement = videoRef.current;
        const canvasElement = canvasRef.current;

        if (!videoElement || !canvasElement) return;

        const canvasCtx = canvasElement.getContext('2d');

        const hands = new Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });

        hands.setOptions({
            maxNumHands: 2, // Enable 2 hands
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        hands.onResults((results) => {
            setLoading(false);

            // Clear canvas
            canvasCtx.save();
            canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
            canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

            if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
                // Loop through all detected hands
                results.multiHandLandmarks.forEach((landmarks, index) => {
                    const label = results.multiHandedness && results.multiHandedness[index]
                        ? results.multiHandedness[index].label
                        : (index === 0 ? 'Right' : 'Left'); // Fallback

                    // Draw hands
                    const color = label === 'Right' ? '#00FF00' : '#00FFFF'; // Green for Right, Cyan for Left
                    drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: color, lineWidth: 2 });
                    drawLandmarks(canvasCtx, landmarks, { color: '#FF0000', lineWidth: 1 });

                    // Calculate Finger Positions & States
                    const thumbTip = landmarks[4];
                    const indexTip = landmarks[8];
                    const middleTip = landmarks[12];
                    const ringTip = landmarks[16];
                    const pinkyTip = landmarks[20];

                    const indexPip = landmarks[6];
                    const middlePip = landmarks[10];
                    const ringPip = landmarks[14];
                    const pinkyPip = landmarks[18];

                    // Finger State
                    const isIndexUp = indexTip.y < indexPip.y;
                    const isMiddleFingerUp = middleTip.y < middlePip.y;
                    const isRingUp = ringTip.y < ringPip.y;
                    const isPinkyUp = pinkyTip.y < pinkyPip.y;
                    const isThumbUp = thumbTip.y < landmarks[2].y || Math.abs(thumbTip.x - landmarks[5].x) > 0.1;

                    const isIndexDown = indexTip.y > indexPip.y;
                    const isMiddleDown = middleTip.y > middlePip.y;
                    const isRingDown = ringTip.y > ringPip.y;
                    const isPinkyDown = pinkyTip.y > pinkyPip.y;

                    const isFiveFingersShow = isIndexUp && isMiddleFingerUp && isRingUp && isPinkyUp && isThumbUp;
                    const isPeace = isIndexUp && isMiddleFingerUp && !isRingUp && !isPinkyUp;
                    const isRock = isIndexDown && isMiddleDown && isRingDown && isPinkyDown;

                    // ==========================================================
                    // LEFT HAND LOGIC (Pointer, Zoom, Pan, Rock, EXIT PREVIEW)
                    // ==========================================================
                    if (label === 'Left') {
                        // 1. Pointing Cursor (Check isPointerEnabled)
                        // Moved from Right Hand back to Left Hand
                        if (isIndexUp && isPointerEnabled) {
                            // Visual Cursor
                            canvasCtx.beginPath();
                            canvasCtx.arc(indexTip.x * canvasElement.width, indexTip.y * canvasElement.height, 10, 0, 2 * Math.PI);
                            canvasCtx.fillStyle = '#00ccff';
                            canvasCtx.fill();
                            canvasCtx.stroke();

                            // Send Pointer Event
                            if (onPointerMove) onPointerMove({ x: indexTip.x, y: indexTip.y });
                        }

                        // 2. Process Zoom (Check isPointerEnabled)
                        // Moved from Right Hand back to Left Hand
                        if (isPointerEnabled) {
                            const distance = Math.sqrt(
                                Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2)
                            );
                            // Draw Pinch Line if close
                            if (distance < 0.1) {
                                canvasCtx.beginPath();
                                canvasCtx.moveTo(thumbTip.x * canvasElement.width, thumbTip.y * canvasElement.height);
                                canvasCtx.lineTo(indexTip.x * canvasElement.width, indexTip.y * canvasElement.height);
                                canvasCtx.strokeStyle = '#FFFFFF';
                                canvasCtx.lineWidth = 3;
                                canvasCtx.stroke();
                            }

                            if (!isMiddleFingerUp && !isFiveFingersShow && !isRock) {
                                onZoomChange(distance);
                            }
                        }

                        // 3. Pan / Rotate (Open Hand)
                        if (isFiveFingersShow) {
                            const wrist = landmarks[0];
                            if (onPan) onPan({ x: wrist.x, y: wrist.y });

                            canvasCtx.beginPath();
                            canvasCtx.arc(wrist.x * canvasElement.width, wrist.y * canvasElement.height, 15, 0, 2 * Math.PI);
                            canvasCtx.fillStyle = 'rgba(0, 255, 255, 0.5)';
                            canvasCtx.fill();
                            canvasCtx.stroke();
                        }

                        // 4. Rock (Hold)
                        if (isRock) {
                            const wrist = landmarks[0];
                            // Visual
                            canvasCtx.beginPath();
                            canvasCtx.arc(wrist.x * canvasElement.width, wrist.y * canvasElement.height, 20, 0, 2 * Math.PI);
                            canvasCtx.fillStyle = 'rgba(255, 50, 50, 0.5)';
                            canvasCtx.fill();
                            canvasCtx.strokeStyle = 'red';
                            canvasCtx.stroke();

                            if (!window.lastRock || Date.now() - window.lastRock > 1500) {
                                window.lastRock = Date.now();
                                if (onGesture) onGesture('rock');
                            }
                        }

                        // 5. Swipe Left (Close Preview)
                        const avgX = (indexTip.x + middleTip.x) / 2;
                        if (!window.leftGestureBuffer) window.leftGestureBuffer = [];
                        window.leftGestureBuffer.push({ x: avgX, time: Date.now() });
                        if (window.leftGestureBuffer.length > 10) window.leftGestureBuffer.shift();

                        if (window.leftGestureBuffer.length >= 5) {
                            const first = window.leftGestureBuffer[0];
                            const last = window.leftGestureBuffer[window.leftGestureBuffer.length - 1];
                            const dx = last.x - first.x;
                            const dt = last.time - first.time;

                            if (dt < 300) {
                                // Swipe Left
                                if (dx < -0.15) {
                                    if (!window.lastLeftGesture || Date.now() - window.lastLeftGesture > 1000) {
                                        window.lastLeftGesture = Date.now();
                                        if (isPeace) {
                                            if (onGesture) onGesture('peaceSwipeLeft');
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // ==========================================================
                    // RIGHT HAND LOGIC (Contextual: Preview Only)
                    // ==========================================================
                    if (label === 'Right') {
                        // 1. Open Preview (Five Fingers)
                        if (isFiveFingersShow) {
                            const wrist = landmarks[0];
                            canvasCtx.beginPath();
                            canvasCtx.arc(wrist.x * canvasElement.width, wrist.y * canvasElement.height, 15, 0, 2 * Math.PI);
                            canvasCtx.fillStyle = 'rgba(0, 255, 0, 0.5)'; // Greenish for right
                            canvasCtx.fill();
                            canvasCtx.strokeStyle = 'lime';
                            canvasCtx.stroke();

                            if (!window.lastFiveFinger || Date.now() - window.lastFiveFinger > 1500) {
                                window.lastFiveFinger = Date.now();
                                if (onGesture) onGesture('fiveFingersRight');
                            }
                        }

                        // Buffer for Right Hand Swipes - (Home)
                        const avgX = (indexTip.x + middleTip.x) / 2;
                        if (!window.rightGestureBuffer) window.rightGestureBuffer = [];
                        window.rightGestureBuffer.push({ x: avgX, time: Date.now() });
                        if (window.rightGestureBuffer.length > 10) window.rightGestureBuffer.shift();

                        if (window.rightGestureBuffer.length >= 5) {
                            const first = window.rightGestureBuffer[0];
                            const last = window.rightGestureBuffer[window.rightGestureBuffer.length - 1];
                            const dx = last.x - first.x;
                            const dt = last.time - first.time;

                            if (dt < 300) {
                                // Swipe Right (Home)
                                if (!isFiveFingersShow && dx > 0.15) {
                                    if (!window.lastRightGesture || Date.now() - window.lastRightGesture > 1000) {
                                        window.lastRightGesture = Date.now();
                                        if (onGesture) onGesture('swipeRight');
                                    }
                                }
                            }
                        }
                    }
                });
            } else {
                // No hands detected
            }
            canvasCtx.restore();
        });

        const camera = new Camera(videoElement, {
            onFrame: async () => {
                await hands.send({ image: videoElement });
            },
            width: 640,
            height: 480
        });

        camera.start();

        return () => {
            // Cleanup if needed? Camera doesn't have a stop method that is easily reachable but we can try
            // camera.stop(); 
            // Actually creates memory leaks if not handled, but for this demo it's ok.
        };
    }, []); // Run once

    return (
        <div className="camera-feed">
            {loading && <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', background: 'black' }}>Loading AI...</div>}
            <video ref={videoRef} style={{ display: 'none' }} playsInline></video>
            <canvas ref={canvasRef} width={640} height={480} style={{ width: '100%', height: '100%' }}></canvas>
        </div>
    );
}
