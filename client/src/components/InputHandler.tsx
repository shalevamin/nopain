/**
 * NoPain Cloud Gaming - Input Handler Component
 * Captures keyboard input for game control
 */

import { useEffect, useCallback, useRef } from 'react';
import type { KeyEvent } from '../types/protocol';

interface InputHandlerProps {
  enabled: boolean;
  onKeyEvent: (event: KeyEvent) => void;
}

// Keys that should be captured even though they have browser shortcuts
const CAPTURE_KEYS = new Set([
  'Tab', 'Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 
  'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
]);

// Keys that should NOT be captured (keep browser functionality)
const IGNORE_KEYS = new Set([
  'F5',  // Refresh (too dangerous to capture)
  'F12'  // DevTools
]);

export function InputHandler({ enabled, onKeyEvent }: InputHandlerProps) {
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;

    // Allow some keys to pass through
    if (IGNORE_KEYS.has(e.code)) return;

    // Prevent default for captured keys
    if (CAPTURE_KEYS.has(e.code) || document.pointerLockElement) {
      e.preventDefault();
    }

    // Avoid repeat events for held keys
    if (pressedKeysRef.current.has(e.code)) return;
    pressedKeysRef.current.add(e.code);

    const event: KeyEvent = {
      type: 'key_down',
      timestamp: performance.now(),
      code: e.code,
      key: e.key,
      modifiers: {
        ctrl: e.ctrlKey,
        alt: e.altKey,
        shift: e.shiftKey,
        meta: e.metaKey
      }
    };

    onKeyEvent(event);
  }, [enabled, onKeyEvent]);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;

    pressedKeysRef.current.delete(e.code);

    // Prevent default for captured keys
    if (CAPTURE_KEYS.has(e.code) || document.pointerLockElement) {
      e.preventDefault();
    }

    const event: KeyEvent = {
      type: 'key_up',
      timestamp: performance.now(),
      code: e.code,
      key: e.key,
      modifiers: {
        ctrl: e.ctrlKey,
        alt: e.altKey,
        shift: e.shiftKey,
        meta: e.metaKey
      }
    };

    onKeyEvent(event);
  }, [enabled, onKeyEvent]);

  // Handle window blur (release all keys when window loses focus)
  const handleBlur = useCallback(() => {
    for (const code of pressedKeysRef.current) {
      const event: KeyEvent = {
        type: 'key_up',
        timestamp: performance.now(),
        code,
        key: '',
        modifiers: { ctrl: false, alt: false, shift: false, meta: false }
      };
      onKeyEvent(event);
    }
    pressedKeysRef.current.clear();
  }, [onKeyEvent]);

  useEffect(() => {
    if (!enabled) return;

    // Use capture phase to intercept events before browser handles them
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
      pressedKeysRef.current.clear();
    };
  }, [enabled, handleKeyDown, handleKeyUp, handleBlur]);

  // This component doesn't render anything
  return null;
}
