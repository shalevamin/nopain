/**
 * NoPain Cloud Gaming - Virtual Cursor Component
 * Shows a visible cursor when Pointer Lock is active
 * Reports normalized position (0-1) to parent for input injection
 */

import { useState, useEffect } from 'react';
import './VirtualCursor.css';

interface VirtualCursorProps {
  isActive: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  onPositionChange?: (normX: number, normY: number) => void;
}

export function VirtualCursor({ isActive, containerRef, onPositionChange }: VirtualCursorProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!isActive || !containerRef.current) {
      setIsVisible(false);
      return;
    }

    // Initialize cursor at center
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    setPosition({ x: rect.width / 2, y: rect.height / 2 });
    setIsVisible(true);

    // Report initial position (center = 0.5, 0.5)
    if (onPositionChange) {
      onPositionChange(0.5, 0.5);
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;

      setPosition(prev => {
        const newX = Math.max(0, Math.min(rect.width, prev.x + e.movementX));
        const newY = Math.max(0, Math.min(rect.height, prev.y + e.movementY));
        
        // Report normalized position to parent
        if (onPositionChange) {
          const normX = newX / rect.width;
          const normY = newY / rect.height;
          onPositionChange(normX, normY);
        }
        
        return { x: newX, y: newY };
      });
    };

    container.addEventListener('mousemove', handleMouseMove);
    
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      setIsVisible(false);
    };
  }, [isActive, containerRef, onPositionChange]);

  if (!isVisible) return null;

  return (
    <div 
      className="virtual-cursor"
      style={{
        left: position.x,
        top: position.y
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path 
          d="M5.5 3.21l14.5 11.79-6.5 1-4 6-4-18.79z" 
          fill="#fff" 
          stroke="#8b5cf6" 
          strokeWidth="2"
        />
      </svg>
      <div className="cursor-dot" />
    </div>
  );
}
