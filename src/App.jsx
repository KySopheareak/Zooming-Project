import React, { useState, useEffect, useRef, useMemo } from 'react';
import { HandController } from './components/HandController';
import { Universe } from './components/Universe';

const IMAGE_COUNT = 200;
const localImageModules = import.meta.glob('./assets/universe/*.{png,jpg,jpeg,svg,webp}', { eager: true });
const localImageUrls = Object.values(localImageModules).map((mod) => mod.default).filter(Boolean);

function App() {
  // Target zoom from the hand controller
  const [targetZoom, setTargetZoom] = useState(0.2); // Start zoomed out
  // Actual rendered zoom (smoothed)
  const [currentZoom, setCurrentZoom] = useState(0.2); // Start zoomed out
  const [useCamera, setUseCamera] = useState(true);

  // Universe State
  const universeImages = useMemo(() => {
    const generated = [];
    const phi = Math.PI * (3 - Math.sqrt(5));
    const radius = 1000;

    for (let i = 0; i < IMAGE_COUNT; i++) {
      const y = 1 - (i / (IMAGE_COUNT - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = phi * i;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      generated.push({
        id: i,
        url: `https://picsum.photos/seed/${i + 500}/400/400`,
        // url: localImageUrls.length > 0 ? localImageUrls[i % localImageUrls.length] : `https://picsum.photos/seed/${i + 500}/400/400`,
        baseTx: x * radius, baseTy: y * radius, baseTz: z * radius,
        rotY: Math.atan2(x, z), rotX: -Math.asin(y),
      });
    }
    return generated;
  }, []);

  // Smooth dampening
  useEffect(() => {
    let animationFrameId;
    const animate = () => {
      setCurrentZoom(prev => {
        const diff = targetZoom - prev;
        if (Math.abs(diff) < 0.001) return targetZoom;
        return prev + diff * 0.05;
      });
      animationFrameId = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(animationFrameId);
  }, [targetZoom]);

  // Interaction state
  const [hoveredId, setHoveredId] = useState(null);
  const hoveredIdRef = useRef(null); // Ref for instant access during gestures
  const [activeImageId, setActiveImageId] = useState(null); // Highlighting/Preview mode
  const [selectedImages, setSelectedImages] = useState([]); // "Rock" held items
  const [viewRotation, setViewRotation] = useState({ x: 0, y: 0 }); // Universe Rotation
  const cursorRef = useRef({ x: 0, y: 0 }); // Visual cursor pos
  const lastPanRef = useRef(null); // To detect pan delta

  // Sync ref with state
  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  // Intercept zoom logic: If Active, disable zoom or auto-exit?
  // Let's say: Pinch to Zoom works normally, but if we pinch OUT (zoom < 0.5), we exit active mode.

  const handleHandZoom = (distance) => {
    if (activeImageId !== null) {
      if (distance < 0.05) { /* zoom out to exit */ } else return;
    }
    const minD = 0.02; const maxD = 0.35;
    const clampedD = Math.max(minD, Math.min(maxD, distance));
    const t = (clampedD - minD) / (maxD - minD);
    const minZ = 0.2; const maxZ = 6.0;
    const newZoom = minZ + (t * (maxZ - minZ));
    setTargetZoom(newZoom);
    if (newZoom < 1.0 && activeImageId !== null) setActiveImageId(null);
  };

  const handlePan = ({ x, y }) => {
    const now = Date.now();
    if (lastPanRef.current && (now - lastPanRef.current.time < 100)) {
      const dx = x - lastPanRef.current.x;
      const dy = y - lastPanRef.current.y;
      setViewRotation(prev => ({
        y: prev.y + dx * 300,
        x: prev.x - dy * 300
      }));
    }
    lastPanRef.current = { x, y, time: now };
  };

  const handleGesture = (gesture) => {
    const currentHovered = hoveredIdRef.current;
    console.log('Gesture Detected:', gesture, 'on ID:', currentHovered);

    if (gesture === 'fiveFingersRight') {
      if (currentHovered !== null) {
        setActiveImageId(currentHovered);
      }
    } else if (gesture === 'peaceSwipeLeft') {
      setActiveImageId(null);
      setTargetZoom(0.2);
      setViewRotation({ x: 0, y: 0 });
    } else if (gesture === 'swipeLeft') {
      // Legacy or non-peace swipe - maybe ignore or keep as fallback?
      // For now, let's allow it to Open as well if the user forgets "Peace" check, 
      // BUT the user explicitly asked for Left Hand Open.
      // Let's rely on Five Fingers for opening.
    } else if (gesture === 'swipeRight') {
      // "Home" Action: Close Preview + Reset View
      setActiveImageId(null);
      setTargetZoom(0.2); // Snap back to global view
      setViewRotation({ x: 0, y: 0 }); // Reset rotation
    } else if (gesture === 'rock') {
      if (currentHovered !== null) {
        const img = universeImages.find(i => i.id === currentHovered);
        if (img) {
          setSelectedImages(prev => {
            // Check if already in the list to prevent duplicates
            if (prev.find(s => s.id === img.id)) return prev;
            return [img, ...prev].slice(0, 5);
          });
        }
      }
    }
  };

  const handlePointerMove = ({ x, y }) => {
    const screenX = (1 - x) * window.innerWidth;
    const screenY = y * window.innerHeight;
    cursorRef.current = { x: screenX, y: screenY };

    const cursorEl = document.getElementById('hand-cursor');
    if (cursorEl) cursorEl.style.transform = `translate(${screenX}px, ${screenY}px)`;

    if (cursorEl) cursorEl.style.display = 'none';
    const el = document.elementFromPoint(screenX, screenY);
    if (cursorEl) cursorEl.style.display = 'block';

    if (el && el.tagName === 'IMG') {
      const cell = el.closest('.image-cell') || el.closest('.sidebar-item');
      if (cell) {
        const id = cell.getAttribute('data-id');
        if (id) {
          setHoveredId(parseInt(id));
          return;
        }
      }
    }
    setHoveredId(null);
  };

  return (
    <div className="app">
      {/* Hand Controller Overlay */}
      {useCamera && (
        <HandController
          onZoomChange={handleHandZoom}
          onPointerMove={handlePointerMove}
          onGesture={handleGesture}
          onPan={handlePan}
          isPointerEnabled={activeImageId === null}
        />
      )}

      {/* Virtual Cursor */}
      <div id="hand-cursor" style={{
        position: 'absolute', top: 0, left: 0, width: '20px', height: '20px', borderRadius: '50%',
        background: activeImageId !== null ? '#ff00ff' : 'rgba(0, 255, 255, 0.5)',
        border: '2px solid white', pointerEvents: 'none', zIndex: 9999, transition: 'transform 0.05s linear', willChange: 'transform',
        display: activeImageId !== null ? 'none' : 'block'
      }}
      />

      {/* Sidebar for Held Images */}
      {selectedImages.length > 0 && (
        <div className="sidebar" style={{
          position: 'absolute', right: '20px', top: '50%', transform: 'translateY(-50%)',
          width: '120px', background: 'rgba(0,0,0,0.6)', padding: '15px', borderRadius: '20px',
          border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)', zIndex: 100,
          pointerEvents: 'auto'
        }}>
          <h3 style={{ fontSize: '12px', color: '#888', marginBottom: '10px', textAlign: 'center' }}>HELD</h3>
          {selectedImages.map((img, idx) => (
            <div key={`${img.id}-${idx}`}
              className="sidebar-item"
              data-id={img.id}
              style={{
                width: '90px', height: '90px', borderRadius: '10px', overflow: 'hidden',
                marginBottom: '10px', border: hoveredId === img.id ? '2px solid #00ccff' : '2px solid gold',
                cursor: 'pointer', transition: 'transform 0.2s',
                transform: hoveredId === img.id ? 'scale(1.1)' : 'scale(1)'
              }} onClick={() => setActiveImageId(img.id)}>
              <img src={img.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          ))}
          <button onClick={() => setSelectedImages([])} style={{ width: '100%', background: 'transparent', border: 'none', color: '#ff4444', fontSize: '10px', cursor: 'pointer' }}>Clear</button>
        </div>
      )}

      {/* UI Controls Overlay */}
      <div className="overlay" style={{ pointerEvents: 'none' }}>
        <h1>Zoom Universe</h1>
        <p><strong>Left Hand:</strong> Point, Pinch (Zoom), Pan, Rock (Hold), Peace + Swipe Left (Close).</p>
        <p><strong>Right Hand:</strong> Open (Preview).</p>
        <div style={{ marginTop: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
            <span>Zoom Level: {currentZoom.toFixed(2)}x</span>
          </label>
          <div style={{ width: '100%', height: '4px', background: '#333', marginTop: '5px', borderRadius: '2px' }}>
            <div style={{ width: `${(currentZoom / 6.0) * 100}%`, height: '100%', background: '#00ccff', transition: 'width 0.1s' }}></div>
          </div>
        </div>
        <div style={{ marginTop: '20px', pointerEvents: 'auto' }}>
          <button onClick={() => setUseCamera(!useCamera)} style={{ padding: '5px 10px', background: '#333', color: 'white', border: '1px solid #555', cursor: 'pointer', fontSize: '12px', width: '100%', borderRadius: '5px' }}>
            {useCamera ? 'Disable Camera' : 'Enable Camera'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <Universe
        images={universeImages}
        zoomLevel={currentZoom}
        hoveredId={hoveredId}
        activeImageId={activeImageId}
        rotation={viewRotation}
      />
    </div>
  );
}

export default App;
