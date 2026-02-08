/**
 * NoPain Cloud Gaming - Input Monitor Component
 * Shows captured input events in real-time for debugging
 */

import { useState, useEffect, useCallback } from 'react';
import './InputMonitor.css';

interface InputMonitorProps {
  dataChannel?: RTCDataChannel | null;
  isActive: boolean;
}

interface InputEvent {
  type: string;
  key?: string;
  button?: number;
  dx?: number;
  dy?: number;
  timestamp: number;
}

export function InputMonitor({ dataChannel, isActive }: InputMonitorProps) {
  const [events, setEvents] = useState<InputEvent[]>([]);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const [mousePos, setMousePos] = useState({ dx: 0, dy: 0 });
  const [mouseButtons, setMouseButtons] = useState<Set<number>>(new Set());

  // Listen for keyboard events
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      setPressedKeys(prev => new Set([...prev, e.code]));
      addEvent({ type: 'keydown', key: e.code, timestamp: Date.now() });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setPressedKeys(prev => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
      addEvent({ type: 'keyup', key: e.code, timestamp: Date.now() });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isActive]);

  // Listen for mouse events
  useEffect(() => {
    if (!isActive) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;
      setMousePos({ dx: e.movementX, dy: e.movementY });
    };

    const handleMouseDown = (e: MouseEvent) => {
      setMouseButtons(prev => new Set([...prev, e.button]));
      addEvent({ type: 'mousedown', button: e.button, timestamp: Date.now() });
    };

    const handleMouseUp = (e: MouseEvent) => {
      setMouseButtons(prev => {
        const next = new Set(prev);
        next.delete(e.button);
        return next;
      });
      addEvent({ type: 'mouseup', button: e.button, timestamp: Date.now() });
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isActive]);

  const addEvent = useCallback((event: InputEvent) => {
    setEvents(prev => [...prev.slice(-9), event]);
  }, []);

  if (!isActive) return null;

  const getButtonName = (button: number): string => {
    switch (button) {
      case 0: return 'LMB';
      case 1: return 'MMB';
      case 2: return 'RMB';
      default: return `B${button}`;
    }
  };

  return (
    <div className="input-monitor">
      <h4>🎮 Input Monitor</h4>
      
      <div className="input-section">
        <span className="section-label">Mouse:</span>
        <div className="mouse-info">
          <span className="delta">
            Δ({mousePos.dx.toFixed(0)}, {mousePos.dy.toFixed(0)})
          </span>
          <div className="mouse-buttons">
            {[0, 1, 2].map(btn => (
              <span 
                key={btn}
                className={`mouse-btn ${mouseButtons.has(btn) ? 'active' : ''}`}
              >
                {getButtonName(btn)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="input-section">
        <span className="section-label">Keys:</span>
        <div className="keys-container">
          {pressedKeys.size === 0 ? (
            <span className="no-keys">None</span>
          ) : (
            [...pressedKeys].map(key => (
              <kbd key={key} className="key-pressed">{key.replace('Key', '')}</kbd>
            ))
          )}
        </div>
      </div>

      <div className="input-section events-section">
        <span className="section-label">Events:</span>
        <div className="events-list">
          {events.map((event, i) => (
            <div key={i} className="event-item">
              <span className={`event-type ${event.type}`}>
                {event.type}
              </span>
              <span className="event-detail">
                {event.key || (event.button !== undefined ? getButtonName(event.button) : '')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
