# Zoom Universe - Hand Gesture Control

This project is a React implementation of an infinite zoom "Universe" controlled by hand gestures.

## Features
- **Hand Tracking**: Uses MediaPipe Hands to detect your hand and fingers.
- **Pinch to Zoom**: Pinch your Thumb and Index finger to control the zoom level.
  - **Pinch Open (Fingers Apart)**: Zoom In (Single Image Focus)
  - **Pinch Closed (Fingers Touching)**: Zoom Out (Universe Grid View)
- **Smooth Animation**: Uses linear interpolation for buttery smooth zooming.

## How to Run

1.  Make sure you are in the project directory:
    ```bash
    cd "c:/AntiGravity Project/Zoom Project"
    ```

2.  Install dependencies (if you haven't already):
    ```bash
    npm install
    ```

3.  Start the development server:
    ```bash
    npm run dev
    ```

4.  Open the link shown (usually `http://localhost:5173`) in your browser.
5.  Allow Camera access when prompted.
6.  Show your hand to the camera and pinch to zoom!

## Troubleshooting
- **Camera not working**: Ensure your browser has permission to access the webcam.
- **Zoom jittery**: Try to keep your hand steady and well-lit.
