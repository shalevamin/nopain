/**
 * NoPain Cloud Gaming - usePointerLock Hook
 * Captures raw mouse movement for FPS-style camera control
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { MouseMoveEvent, MouseButtonEvent, MouseWheelEvent } from '../types/protocol';

interface PointerLockState {
  isLocked: boolean;
  isSupported: boolean;
}

interface MouseEventData {
  type: 'move' | 'button' | 'wheel';
  event: MouseMoveEvent | MouseButtonEvent | MouseWheelEvent;
}

interface UsePointerLockOptions {
  targetElement: HTMLElement | null;
  onMouseEvent: (data: MouseEventData) => void;
  sensitivity?: number;
}

export function usePointerLock({ 
  targetElement, 
  onMouseEvent,
  sensitivity = 1.0 
}: UsePointerLockOptions) {
  const [state, setState] = useState<PointerLockState>({
    isLocked: false,
    isSupported: 'pointerLockElement' in document
  });

  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;

  /**
   * Request pointer lock on target element
   */
  const requestLock = useCallback(async () => {
    if (!targetElement || !state.isSupported) return;

    try {
      // Request with unadjusted movement for raw input (if supported)
      await (targetElement as any).requestPointerLock({
        unadjustedMovement: true
      });
    } catch {
      // Fall back to standard pointer lock
      try {
        await targetElement.requestPointerLock();
      } catch (error) {
        console.error('[PointerLock] Failed to request lock:', error);
      }
    }
  }, [targetElement, state.isSupported]);

  /**
   * Exit pointer lock
   */
  const exitLock = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, []);

  /**
   * Toggle pointer lock
   */
  const toggleLock = useCallback(() => {
    if (state.isLocked) {
      exitLock();
    } else {
      requestLock();
    }
  }, [state.isLocked, requestLock, exitLock]);

  // Set up event listeners
  useEffect(() => {
    if (!targetElement) return;

    // Pointer lock change listener
    const handleLockChange = () => {
      const locked = document.pointerLockElement === targetElement;
      setState(s => ({ ...s, isLocked: locked }));
      console.log('[PointerLock] Lock state:', locked);
    };

    // Pointer lock error listener
    const handleLockError = () => {
      console.error('[PointerLock] Lock error');
      setState(s => ({ ...s, isLocked: false }));
    };

    // Mouse move listener (captures delta movement)
    const handleMouseMove = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;

      const event: MouseMoveEvent = {
        type: 'mouse_move',
        timestamp: performance.now(),
        dx: e.movementX * sensitivityRef.current,
        dy: e.movementY * sensitivityRef.current
      };

      onMouseEvent({ type: 'move', event });
    };

    // Mouse button listener
    const handleMouseDown = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;

      e.preventDefault();
      const event: MouseButtonEvent = {
        type: 'mouse_button',
        timestamp: performance.now(),
        button: e.button as 0 | 1 | 2 | 3 | 4,
        pressed: true
      };

      onMouseEvent({ type: 'button', event });
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;

      e.preventDefault();
      const event: MouseButtonEvent = {
        type: 'mouse_button',
        timestamp: performance.now(),
        button: e.button as 0 | 1 | 2 | 3 | 4,
        pressed: false
      };

      onMouseEvent({ type: 'button', event });
    };

    // Mouse wheel listener
    const handleWheel = (e: WheelEvent) => {
      if (!document.pointerLockElement) return;

      e.preventDefault();
      const event: MouseWheelEvent = {
        type: 'mouse_wheel',
        timestamp: performance.now(),
        deltaX: e.deltaX,
        deltaY: e.deltaY
      };

      onMouseEvent({ type: 'wheel', event });
    };

    // Context menu prevention
    const handleContextMenu = (e: Event) => {
      if (document.pointerLockElement) {
        e.preventDefault();
      }
    };

    // Add listeners
    document.addEventListener('pointerlockchange', handleLockChange);
    document.addEventListener('pointerlockerror', handleLockError);
    targetElement.addEventListener('mousemove', handleMouseMove);
    targetElement.addEventListener('mousedown', handleMouseDown);
    targetElement.addEventListener('mouseup', handleMouseUp);
    targetElement.addEventListener('wheel', handleWheel, { passive: false });
    targetElement.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('pointerlockchange', handleLockChange);
      document.removeEventListener('pointerlockerror', handleLockError);
      targetElement.removeEventListener('mousemove', handleMouseMove);
      targetElement.removeEventListener('mousedown', handleMouseDown);
      targetElement.removeEventListener('mouseup', handleMouseUp);
      targetElement.removeEventListener('wheel', handleWheel);
      targetElement.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [targetElement, onMouseEvent]);

  return {
    ...state,
    requestLock,
    exitLock,
    toggleLock
  };
}
