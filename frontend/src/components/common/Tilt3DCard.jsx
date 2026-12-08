/**
 * src/components/common/Tilt3DCard.jsx
 *
 * Pure-CSS + mouse-tracked 3D perspective card wrapper built around MUI Card.
 * Respects global MotionContext (`3D: ON/OFF`) and uses flat solid white surfaces.
 */
import React, { useRef, useState } from 'react';
import { Card } from '@mui/material';
import { useMotion } from './MotionContext';

export default function Tilt3DCard({
  children,
  sx = {},
  maxTilt = 6,
  scale = 1.015,
  ...rest
}) {
  const { motionEnabled } = useMotion();
  const cardRef = useRef(null);
  const [transform, setTransform] = useState('perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');

  const handleMouseMove = (e) => {
    if (!motionEnabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateX = (-y * maxTilt * 2).toFixed(2);
    const rotateY = (x * maxTilt * 2).toFixed(2);
    setTransform(
      `perspective(1100px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(${scale},${scale},${scale})`
    );
  };

  const handleMouseLeave = () => {
    setTransform('perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  };

  return (
    <Card
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      sx={{
        transform: motionEnabled ? transform : 'none',
        transformStyle: 'preserve-3d',
        transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease',
        willChange: motionEnabled ? 'transform' : 'auto',
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Card>
  );
}

