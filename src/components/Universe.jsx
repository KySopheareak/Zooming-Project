import React, { useMemo } from 'react';

// Generates a grid of images
const IMAGE_COUNT = 200; // More images for density

// 1. Load local images dynamically (Top-level execution)
const localImageModules = import.meta.glob('../assets/universe/*.{png,jpg,jpeg,svg,webp}', { eager: true });
const localImageUrls = Object.values(localImageModules).map((mod) => mod.default).filter(Boolean);

export function Universe({ images, zoomLevel, hoveredId, activeImageId, rotation }) {
    // Generate 3D Spherical Positions handled externally now

    // Map Zoom to Z-Position
    const zPos = (zoomLevel * 1000) - 1800; // Normal view

    // If Active Mode: We want to center the universe? Or just move the camera?
    // Let's keep camera logic but modify the GRID logic.

    // Add base rotation (spinning) + User Hand Rotation (rot.y, rot.x)
    const rot = rotation || { x: 0, y: 0 };
    const baseRotation = zoomLevel * 45;

    const sphereStyle = {
        transform: `perspective(1000px) translateZ(${zPos}px) rotateY(${baseRotation + rot.y}deg) rotateX(${rot.x}deg)`,
        // If active, maybe we stop rotation or reset it?
        // Let's keep it simple.
    };

    return (
        <div className="universe-container">
            <div className="universe-grid" style={sphereStyle}>
                {images.map((img) => {
                    const isHovered = hoveredId === img.id;
                    const isActive = activeImageId === img.id;
                    const isAnyActive = activeImageId !== null;

                    // Spread Logic
                    // If Preview Mode is ON (isAnyActive):
                    // - Active Image: Goes to Center (0,0,0 relative to grid) or In Front? 
                    //   Let's say it stays in position but we move it to 0,0,0 locally and scale up.
                    //   Actually, override its transform completely.
                    // - Other Images: Multiply their position by 5x (Spread Out)

                    let transform;

                    if (isActive) {
                        // Hero Mode!
                        // Project it "Forward" slightly from its sphere position and scale up
                        transform = `translate3d(${img.baseTx}px, ${img.baseTy}px, ${img.baseTz}px) rotateY(${img.rotY}rad) rotateX(${img.rotX}rad) translateZ(400px) scale(3.5)`;
                    } else if (isAnyActive) {
                        // Spread others slightly but keep them as context
                        const spread = 1.5;
                        transform = `translate3d(${img.baseTx * spread}px, ${img.baseTy * spread}px, ${img.baseTz * spread}px) rotateY(${img.rotY}rad) rotateX(${img.rotX}rad)`;
                    } else {
                        // Normal
                        transform = `translate3d(${img.baseTx}px, ${img.baseTy}px, ${img.baseTz}px) rotateY(${img.rotY}rad) rotateX(${img.rotX}rad)`;
                    }

                    const cellStyle = {
                        width: 240,
                        height: 240,
                        transform: transform + (isHovered && !isAnyActive ? ' scale(1.5)' : ''),
                        zIndex: isActive ? 9999 : (isHovered ? 1000 : 'auto'),
                        border: isActive ? '10px solid gold' : (isHovered ? '4px solid #00ccff' : 'none'),
                        boxShadow: isActive ? '0 0 100px gold' : (isHovered ? '0 0 20px #00ccff' : '0 0 10px rgba(0,0,0,0.5)'),
                        transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s, border 0.3s',
                        opacity: (isAnyActive && !isActive) ? 0.3 : 1, // Dim others
                    };

                    return (
                        <div key={img.id} className="image-cell" data-id={img.id} style={cellStyle}>
                            <img
                                src={img.url}
                                alt={`Item ${img.id}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                onError={(e) => { e.target.src = 'https://placehold.co/150x150/black/white?text=Img'; }}
                            />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
