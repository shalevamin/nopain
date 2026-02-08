/**
 * NoPain Cloud Gaming - Remote Stream Dashboard
 * Connects to a Sunshine host and streams with input control
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { VideoPlayer, type VideoPlayerRef } from './VideoPlayer';
import { InputHandler } from './InputHandler';
import { PerformanceOverlay } from './PerformanceOverlay';
import { VirtualCursor } from './VirtualCursor';
import { usePointerLock } from '../hooks/usePointerLock';
import { useGamepad } from '../hooks/useGamepad';
import type { InputEvent, KeyEvent } from '../types/protocol';
import './RemoteStreamDashboard.css';

interface RemoteStreamDashboardProps {
  hostIp: string;
  onDisconnect: () => void;
}

export function RemoteStreamDashboard({ hostIp, onDisconnect }: RemoteStreamDashboardProps) {
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const videoPlayerRef = useRef<VideoPlayerRef>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Connect to Sunshine host
  useEffect(() => {
    const connect = async () => {
      try {
        setConnectionState('connecting');
        
        // Create WebSocket connection to our signaling server
        // which will relay to the Sunshine host
        const ws = new WebSocket(`ws://localhost:8080`);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('[Remote] WebSocket connected');
          // Send join message with host IP
          ws.send(JSON.stringify({
            type: 'connect_to_host',
            hostIp: hostIp,
            timestamp: Date.now()
          }));
        };

        ws.onmessage = async (event) => {
          const message = JSON.parse(event.data);
          
          if (message.type === 'offer') {
            // Create peer connection
            const pc = new RTCPeerConnection({
              iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
            });
            pcRef.current = pc;

            pc.ontrack = (e) => {
              console.log('[Remote] Track received:', e.track.kind);
              if (e.streams[0]) {
                setVideoStream(e.streams[0]);
                setConnectionState('connected');
              }
            };

            pc.onicecandidate = (e) => {
              if (e.candidate) {
                ws.send(JSON.stringify({
                  type: 'ice_candidate',
                  candidate: e.candidate
                }));
              }
            };

            await pc.setRemoteDescription(new RTCSessionDescription(message.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            ws.send(JSON.stringify({
              type: 'answer',
              sdp: answer
            }));
          }

          if (message.type === 'ice_candidate' && pcRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(message.candidate));
          }

          if (message.type === 'error') {
            setError(message.message || 'שגיאת חיבור');
            setConnectionState('error');
          }
        };

        ws.onerror = () => {
          setError('לא ניתן להתחבר לשרת. וודא שהשרת רץ.');
          setConnectionState('error');
        };

        ws.onclose = () => {
          if (connectionState !== 'error') {
            setConnectionState('error');
            setError('החיבור נותק');
          }
        };

      } catch (err) {
        console.error('[Remote] Connection error:', err);
        setError('שגיאה בהתחברות');
        setConnectionState('error');
      }
    };

    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (pcRef.current) {
        pcRef.current.close();
      }
    };
  }, [hostIp]);

  // Handle input events - send to host
  const sendInputToHost = useCallback((event: InputEvent) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'input',
        event: event
      }));
    }
  }, []);

  // Pointer lock for mouse capture
  const { isLocked, requestLock } = usePointerLock({
    targetElement: videoPlayerRef.current?.getElement() || null,
    onMouseEvent: ({ event }) => sendInputToHost(event)
  });

  // Keyboard input
  const handleKeyEvent = useCallback((event: KeyEvent) => {
    sendInputToHost(event);
  }, [sendInputToHost]);

  // Gamepad input
  useGamepad({
    onGamepadState: sendInputToHost,
    pollRate: 120,
    deadzone: 0.15
  });

  // Handle video click
  const handleVideoClick = useCallback(() => {
    if (!isLocked) {
      requestLock();
    }
  }, [isLocked, requestLock]);

  if (connectionState === 'connecting') {
    return (
      <div className="remote-stream-dashboard">
        <div className="connecting-overlay">
          <div className="spinner"></div>
          <h2>מתחבר ל-{hostIp}...</h2>
          <p>אנא המתן</p>
          <button className="cancel-button" onClick={onDisconnect}>
            ביטול
          </button>
        </div>
      </div>
    );
  }

  if (connectionState === 'error') {
    return (
      <div className="remote-stream-dashboard">
        <div className="error-overlay">
          <h2>❌ שגיאת חיבור</h2>
          <p>{error}</p>
          <div className="error-actions">
            <button onClick={() => window.location.reload()}>נסה שוב</button>
            <button onClick={onDisconnect}>חזרה</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="remote-stream-dashboard">
      <header className="stream-header">
        <div className="host-info">
          <span className="status-dot connected"></span>
          <span>{hostIp}</span>
        </div>
        <div className="header-actions">
          <button 
            className="icon-button"
            onClick={() => setShowOverlay(!showOverlay)}
            title="Toggle overlay"
          >
            📊
          </button>
          <button 
            className="disconnect-button"
            onClick={onDisconnect}
          >
            נתק
          </button>
        </div>
      </header>

      <main className="stream-main">
        <div className="video-area" ref={videoContainerRef}>
          <VideoPlayer
            ref={videoPlayerRef}
            stream={videoStream}
            isPlaying={true}
            onClick={handleVideoClick}
          />

          {showOverlay && (
            <PerformanceOverlay
              peerConnection={pcRef.current}
              videoElement={null}
              visible={true}
            />
          )}

          {isLocked && (
            <VirtualCursor
              isActive={isLocked}
              containerRef={videoContainerRef}
            />
          )}

          {!isLocked && (
            <div className="click-hint">
              לחץ כדי ללכוד את העכבר
            </div>
          )}
        </div>
      </main>

      <InputHandler
        enabled={isLocked}
        onKeyEvent={handleKeyEvent}
      />
    </div>
  );
}
