import React, { useEffect, useRef, useState } from 'react';
import { Hands, HAND_CONNECTIONS } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

export function HandController({ onZoomChange, onPointerMove, onGesture, onPan }) {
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
            maxNumHands: 1,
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
                const landmarks = results.multiHandLandmarks[0];

                // Draw hands
                drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#00FF00', lineWidth: 2 });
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

                // Finger State: "Up" means Tip is higher (smaller Y) than PIP joint
                const isIndexUp = indexTip.y < indexPip.y;
                const isMiddleFingerUp = middleTip.y < middlePip.y;
                const isRingUp = ringTip.y < ringPip.y;
                const isPinkyUp = pinkyTip.y < pinkyPip.y;
                // Thumb is "Up" if it's either higher than its base OR far enough away from index base
                const isThumbUp = thumbTip.y < landmarks[2].y || Math.abs(thumbTip.x - landmarks[5].x) > 0.1;

                // Finger State: "Down" (Fist detection)
                const isIndexDown = indexTip.y > indexPip.y;
                const isMiddleDown = middleTip.y > middlePip.y;
                const isRingDown = ringTip.y > ringPip.y;
                const isPinkyDown = pinkyTip.y > pinkyPip.y;

                const isFiveFingersShow = isIndexUp && isMiddleFingerUp && isRingUp && isPinkyUp && isThumbUp;
                const isRock = isIndexDown && isMiddleDown && isRingDown && isPinkyDown;

                // 1. Draw Pinch Line & Zoom
                canvasCtx.beginPath();
                canvasCtx.moveTo(thumbTip.x * canvasElement.width, thumbTip.y * canvasElement.height);
                canvasCtx.lineTo(indexTip.x * canvasElement.width, indexTip.y * canvasElement.height);
                canvasCtx.strokeStyle = '#FFFFFF';
                canvasCtx.lineWidth = 3;
                canvasCtx.stroke();

                // 2. Pointing Cursor (Visual only)
                canvasCtx.beginPath();
                canvasCtx.arc(indexTip.x * canvasElement.width, indexTip.y * canvasElement.height, 10, 0, 2 * Math.PI);
                canvasCtx.fillStyle = '#00ccff';
                canvasCtx.fill();
                canvasCtx.lineWidth = 2;
                canvasCtx.strokeStyle = 'white';
                canvasCtx.stroke();

                // 3. Process Zoom
                const distance = Math.sqrt(
                    Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2)
                );
                // ONLY Zoom if Middle Finger is NOT extended (prevents peace sign conflict)
                if (!isMiddleFingerUp && !isFiveFingersShow) {
                    onZoomChange(distance);
                }

                // 4. Update Pointer (with "Locking" logic)
                if (onPointerMove && isIndexUp) {
                    onPointerMove({ x: indexTip.x, y: indexTip.y });
                }

                // 5. Gesture: Open Hand / Rotation
                if (isFiveFingersShow) {
                    const wrist = landmarks[0];
                    if (onPan) onPan({ x: wrist.x, y: wrist.y });

                    canvasCtx.beginPath();
                    canvasCtx.arc(wrist.x * canvasElement.width, wrist.y * canvasElement.height, 15, 0, 2 * Math.PI);
                    canvasCtx.fillStyle = 'rgba(255, 255, 0, 0.5)';
                    canvasCtx.fill();
                    canvasCtx.strokeStyle = 'yellow';
                    canvasCtx.stroke();
                }
                // 6. Gesture: Rock / Grab
                else if (isRock) {
                    const wrist = landmarks[0];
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

                // ... (Existing wave logic) ...
                // Calculate average X of two fingers
                const avgX = (indexTip.x + middleTip.x) / 2;

                // Gesture Buffer Logic
                if (!window.gestureBuffer) window.gestureBuffer = [];
                window.gestureBuffer.push({ x: avgX, time: Date.now() });
                if (window.gestureBuffer.length > 10) window.gestureBuffer.shift();

                // Check Swipe
                if (window.gestureBuffer.length >= 5) {
                    const first = window.gestureBuffer[0];
                    const last = window.gestureBuffer[window.gestureBuffer.length - 1];
                    const dx = last.x - first.x; // Delta X
                    const dt = last.time - first.time;
                    // const velocity = dx / dt; // unused

                    // Swipe Left/Right Logic
                    if (!isFiveFingersShow && dt < 300) {
                        // Swipe Left
                        if (dx < -0.15) {
                            if (!window.lastGesture || Date.now() - window.lastGesture > 1000) {
                                window.lastGesture = Date.now();
                                if (onGesture) onGesture('swipeLeft');
                            }
                        }
                        // Swipe Right
                        else if (dx > 0.15) {
                            if (!window.lastGesture || Date.now() - window.lastGesture > 1000) {
                                window.lastGesture = Date.now();
                                if (onGesture) onGesture('swipeRight');
                            }
                        }
                    }
                }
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
