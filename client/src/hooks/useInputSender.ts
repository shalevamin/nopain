/**
 * NoPain Cloud Gaming - Input Sender Hook
 * Sends input events to the macOS injection server
 */

import { useEffect, useRef, useCallback, useState } from 'react';

interface InputSenderOptions {
  serverUrl: string;
  enabled: boolean;
}

interface MouseMoveEvent {
  type: 'mouse_move';
  dx: number;
  dy: number;
}

interface MousePositionEvent {
  type: 'mouse_position';
  x: number; // Normalized 0-1
  y: number; // Normalized 0-1
}

interface MouseClickEvent {
  type: 'mouse_click';
  button: number;
  pressed: boolean;
}

interface KeyEvent {
  type: 'key';
  code: string;
  pressed: boolean;
}

type InputEvent = MouseMoveEvent | MousePositionEvent | MouseClickEvent | KeyEvent;

export function useInputSender({ serverUrl, enabled }: InputSenderOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const connectedRef = useRef(false);
  const [screenSize, setScreenSize] = useState({ width: 1920, height: 1080 });

  // Connect to input server
  useEffect(() => {
    if (!enabled) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
        connectedRef.current = false;
      }
      return;
    }

    const ws = new WebSocket(serverUrl);
    
    ws.onopen = () => {
      console.log('[InputSender] Connected to input server');
      connectedRef.current = true;
    };
    
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'screen_info') {
          console.log(`[InputSender] Screen size: ${msg.width}x${msg.height}`);
          setScreenSize({ width: msg.width, height: msg.height });
        }
      } catch (e) {
        // Ignore parse errors
      }
    };
    
    ws.onclose = () => {
      console.log('[InputSender] Disconnected from input server');
      connectedRef.current = false;
    };
    
    ws.onerror = (error) => {
      console.error('[InputSender] WebSocket error:', error);
    };
    
    wsRef.current = ws;
    
    return () => {
      ws.close();
      wsRef.current = null;
      connectedRef.current = false;
    };
  }, [serverUrl, enabled]);

  // Send input event
  const sendInput = useCallback((event: InputEvent) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(event));
    }
  }, []);

  // Mouse move handler (delta)
  const handleMouseMove = useCallback((dx: number, dy: number) => {
    sendInput({ type: 'mouse_move', dx, dy });
  }, [sendInput]);

  // Mouse position handler (normalized 0-1)
  const handleMousePosition = useCallback((normX: number, normY: number) => {
    sendInput({ type: 'mouse_position', x: normX, y: normY });
  }, [sendInput]);

  // Mouse click handler  
  const handleMouseClick = useCallback((button: number, pressed: boolean) => {
    sendInput({ type: 'mouse_click', button, pressed });
  }, [sendInput]);

  // Key handler
  const handleKey = useCallback((code: string, pressed: boolean) => {
    sendInput({ type: 'key', code, pressed });
  }, [sendInput]);

  return {
    isConnected: connectedRef.current,
    screenSize,
    handleMouseMove,
    handleMousePosition,
    handleMouseClick,
    handleKey,
    sendInput
  };
}

