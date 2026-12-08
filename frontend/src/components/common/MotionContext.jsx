/**
 * src/components/common/MotionContext.jsx
 *
 * Lightweight context controlling 3D tilt/perspective effects across the app.
 * Automatically initializes from the user's `prefers-reduced-motion` setting.
 */
import React, { createContext, useContext, useState } from 'react';

const MotionContext = createContext({
  motionEnabled: true,
  toggleMotion: () => {},
});

export function MotionProvider({ children }) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [motionEnabled, setMotionEnabled] = useState(!prefersReduced);

  const toggleMotion = () => setMotionEnabled((prev) => !prev);

  return (
    <MotionContext.Provider value={{ motionEnabled, toggleMotion }}>
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion() {
  return useContext(MotionContext);
}

export default MotionProvider;

