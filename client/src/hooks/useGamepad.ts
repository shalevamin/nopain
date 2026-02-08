/**
 * NoPain Cloud Gaming - useGamepad Hook
 * Captures gamepad input for controller support
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { GamepadStateEvent } from '../types/protocol';

interface GamepadInfo {
  index: number;
  id: string;
  connected: boolean;
}

interface UseGamepadOptions {
  onGamepadState: (state: GamepadStateEvent) => void;
  pollRate?: number; // Hz
  deadzone?: number; // 0-1
}

export function useGamepad({
  onGamepadState,
  pollRate = 120,
  deadzone = 0.15
}: UseGamepadOptions) {
  const [gamepads, setGamepads] = useState<GamepadInfo[]>([]);
  const pollIntervalRef = useRef<number | null>(null);
  const lastStateRef = useRef<Map<number, string>>(new Map());
  const deadzoneRef = useRef(deadzone);
  deadzoneRef.current = deadzone;

  /**
   * Apply deadzone to axis value
   */
  const applyDeadzone = (value: number): number => {
    const dz = deadzoneRef.current;
    if (Math.abs(value) < dz) return 0;
    // Rescale the value to use the full range outside the deadzone
    const sign = value > 0 ? 1 : -1;
    return sign * (Math.abs(value) - dz) / (1 - dz);
  };

  /**
   * Get current gamepad state
   */
  const getGamepadState = useCallback((gamepad: Gamepad): GamepadStateEvent => {
    const buttons = gamepad.buttons.map(b => b.value);
    const axes = gamepad.axes.map(a => applyDeadzone(a));

    return {
      type: 'gamepad_state',
      timestamp: performance.now(),
      index: gamepad.index,
      buttons,
      axes,
      connected: gamepad.connected
    };
  }, []);

  /**
   * Check if state has changed (to avoid sending redundant updates)
   */
  const hasStateChanged = (state: GamepadStateEvent): boolean => {
    const stateString = JSON.stringify({
      buttons: state.buttons,
      axes: state.axes
    });

    const lastState = lastStateRef.current.get(state.index);
    if (lastState === stateString) {
      return false;
    }

    lastStateRef.current.set(state.index, stateString);
    return true;
  };

  /**
   * Poll gamepads for input
   */
  const pollGamepads = useCallback(() => {
    const gamepads = navigator.getGamepads();

    for (const gamepad of gamepads) {
      if (!gamepad || !gamepad.connected) continue;

      const state = getGamepadState(gamepad);
      if (hasStateChanged(state)) {
        onGamepadState(state);
      }
    }
  }, [getGamepadState, onGamepadState]);

  /**
   * Start polling for gamepad input
   */
  const startPolling = useCallback(() => {
    if (pollIntervalRef.current) return;

    const interval = 1000 / pollRate;
    pollIntervalRef.current = window.setInterval(pollGamepads, interval);
    console.log(`[Gamepad] Polling started at ${pollRate}Hz`);
  }, [pollRate, pollGamepads]);

  /**
   * Stop polling
   */
  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
      console.log('[Gamepad] Polling stopped');
    }
  }, []);

  // Set up gamepad connection listeners
  useEffect(() => {
    const handleConnect = (e: GamepadEvent) => {
      console.log('[Gamepad] Connected:', e.gamepad.id);
      setGamepads(prev => [
        ...prev.filter(g => g.index !== e.gamepad.index),
        {
          index: e.gamepad.index,
          id: e.gamepad.id,
          connected: true
        }
      ]);

      // Start polling when first gamepad connects
      if (navigator.getGamepads().filter(Boolean).length === 1) {
        startPolling();
      }
    };

    const handleDisconnect = (e: GamepadEvent) => {
      console.log('[Gamepad] Disconnected:', e.gamepad.id);
      setGamepads(prev => prev.filter(g => g.index !== e.gamepad.index));
      lastStateRef.current.delete(e.gamepad.index);

      // Send disconnect event
      onGamepadState({
        type: 'gamepad_state',
        timestamp: performance.now(),
        index: e.gamepad.index,
        buttons: [],
        axes: [],
        connected: false
      });

      // Stop polling when no gamepads connected
      if (navigator.getGamepads().filter(Boolean).length === 0) {
        stopPolling();
      }
    };

    window.addEventListener('gamepadconnected', handleConnect);
    window.addEventListener('gamepaddisconnected', handleDisconnect);

    // Check for already-connected gamepads
    const existingGamepads = navigator.getGamepads();
    const connected: GamepadInfo[] = [];
    for (const gamepad of existingGamepads) {
      if (gamepad) {
        connected.push({
          index: gamepad.index,
          id: gamepad.id,
          connected: true
        });
      }
    }
    if (connected.length > 0) {
      setGamepads(connected);
      startPolling();
    }

    return () => {
      window.removeEventListener('gamepadconnected', handleConnect);
      window.removeEventListener('gamepaddisconnected', handleDisconnect);
      stopPolling();
    };
  }, [startPolling, stopPolling, onGamepadState]);

  return {
    gamepads,
    isPolling: pollIntervalRef.current !== null,
    startPolling,
    stopPolling
  };
}
