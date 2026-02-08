/**
 * NoPain Cloud Gaming - Local Test Dashboard
 * A simplified version for testing on macOS without Sunshine
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { VideoPlayer, type VideoPlayerRef } from './VideoPlayer';
import { InputHandler } from './InputHandler';
import { PerformanceOverlay } from './PerformanceOverlay';
import { VirtualCursor } from './VirtualCursor';
import { InputMonitor } from './InputMonitor';
import { usePointerLock } from '../hooks/usePointerLock';
import { useGamepad } from '../hooks/useGamepad';
import { useInputSender } from '../hooks/useInputSender';
import { createLocalTestStream, LocalLoopback } from '../services/localTestMode';
import { InputBatcher } from '../services/inputEncoder';
import type { InputEvent, KeyEvent } from '../types/protocol';
import './LocalTestDashboard.css';

export function LocalTestDashboard() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [dataChannel, setDataChannel] = useState<RTCDataChannel | null>(null);
  const [peerConnection, setPeerConnection] = useState<RTCPeerConnection | null>(null);
  const [latency, setLatency] = useState(0);
  const [inputCount, setInputCount] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);

  const videoPlayerRef = useRef<VideoPlayerRef>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const inputBatcherRef = useRef<InputBatcher>(new InputBatcher());
  const loopbackRef = useRef<LocalLoopback | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Start local test streaming
  const startStreaming = useCallback(async () => {
    try {
      // Get screen capture
      const stream = await createLocalTestStream({
        width: 1920,
        height: 1080,
        frameRate: 60,
        audio: true
      });
      setVideoStream(stream);

      // Create loopback for input testing
      const loopback = new LocalLoopback();
      loopbackRef.current = loopback;
      
      const { dataChannel: dc, remotePC } = await loopback.connect();
      setDataChannel(dc);
      setPeerConnection(remotePC);

      // Set up input batcher
      inputBatcherRef.current.onFlush((data) => {
        if (dc.readyState === 'open') {
          dc.send(data);
          setInputCount(c => c + 1);
        }
      });

      // Track input for visualization
      loopback.setInputHandler(() => {
        // Input received back (echoed)
      });

      setIsStreaming(true);
      console.log('[LocalTest] Streaming started');

    } catch (error) {
      console.error('[LocalTest] Failed to start:', error);
      alert('Failed to start screen capture. Make sure to allow screen sharing.');
    }
  }, []);

  // Stop streaming
  const stopStreaming = useCallback(() => {
    if (videoStream) {
      videoStream.getTracks().forEach(track => track.stop());
      setVideoStream(null);
    }

    if (loopbackRef.current) {
      loopbackRef.current.disconnect();
      loopbackRef.current = null;
    }

    setDataChannel(null);
    setPeerConnection(null);
    setIsStreaming(false);
    setInputCount(0);
    console.log('[LocalTest] Streaming stopped');
  }, [videoStream]);

  // Measure latency periodically
  useEffect(() => {
    if (!loopbackRef.current || !isStreaming) return;

    const measureLatency = async () => {
      const lat = await loopbackRef.current!.measureLatency();
      if (lat >= 0) {
        setLatency(lat);
      }
    };

    // Measure immediately and then every second
    measureLatency();
    const interval = setInterval(measureLatency, 1000);
    return () => clearInterval(interval);
  }, [isStreaming]);

  // Handle input events
  const handleInputEvent = useCallback((event: InputEvent) => {
    if (dataChannel?.readyState === 'open') {
      inputBatcherRef.current.add(event);
      setInputCount(c => c + 1);
    }
  }, [dataChannel]);

  // Pointer lock for mouse capture
  const { isLocked, requestLock } = usePointerLock({
    targetElement: videoPlayerRef.current?.getElement() || null,
    onMouseEvent: ({ event }) => {
      handleInputEvent(event);
      // Also send to macOS input server
      if (event.type === 'mouse_move') {
        handleMouseMove(event.dx, event.dy);
      } else if (event.type === 'mouse_button') {
        handleMouseClick(event.button, event.pressed);
      }
    }
  });

  // Input sender for real macOS control
  const { handleMouseMove, handleMousePosition, handleMouseClick, handleKey } = useInputSender({
    serverUrl: 'ws://localhost:8081',
    enabled: isStreaming
  });

  // Keyboard input - sends to both monitor AND real input server
  const handleKeyEvent = useCallback((event: KeyEvent) => {
    handleInputEvent(event);
    // Also send to macOS input server - use type to determine pressed state
    handleKey(event.code, event.type === 'key_down');
  }, [handleInputEvent, handleKey]);

  // Gamepad input
  useGamepad({
    onGamepadState: handleInputEvent,
    pollRate: 120,
    deadzone: 0.15
  });

  // Handle video click
  const handleVideoClick = useCallback(() => {
    if (!isStreaming) {
      startStreaming();
    } else if (!isLocked) {
      requestLock();
    }
  }, [isStreaming, isLocked, startStreaming, requestLock]);

  // Get video element ref for performance overlay
  useEffect(() => {
    const container = videoPlayerRef.current?.getElement();
    if (container) {
      videoRef.current = container.querySelector('video');
    }
  }, [videoStream]);

  return (
    <div className="local-test-dashboard">
      <header className="dashboard-header">
        <h1 className="logo">
          <span className="logo-icon">🎮</span>
          NoPain <span className="mode-badge">Local Test</span>
        </h1>
        <div className="header-actions">
          <button 
            className="icon-button"
            onClick={() => setShowOverlay(!showOverlay)}
            title="Toggle performance overlay"
          >
            📊
          </button>
          {isStreaming && (
            <button 
              className="disconnect-button"
              onClick={stopStreaming}
            >
              Stop
            </button>
          )}
        </div>
      </header>

      <main className="dashboard-main">
        <div className="video-area" ref={videoContainerRef}>
          <VideoPlayer
            ref={videoPlayerRef}
            stream={videoStream}
            isPlaying={isStreaming}
            onClick={handleVideoClick}
          />

          {showOverlay && isStreaming && (
            <PerformanceOverlay
              peerConnection={peerConnection}
              videoElement={videoRef.current}
              visible={true}
            />
          )}

          {isStreaming && isLocked && (
            <VirtualCursor
              isActive={isLocked}
              containerRef={videoContainerRef}
              onPositionChange={handleMousePosition}
            />
          )}

          {isStreaming && (
            <InputMonitor
              dataChannel={dataChannel}
              isActive={isLocked}
            />
          )}

          {!isStreaming && (
            <div className="start-overlay">
              <div className="start-content">
                <h2>🖥️ Local Test Mode</h2>
                <p>Test the streaming pipeline on your Mac</p>
                <button 
                  className="primary-button"
                  onClick={startStreaming}
                >
                  Start Screen Capture
                </button>
                <div className="tips-box">
                  <p className="tip">💡 <strong>Tip:</strong> בחר <strong>חלון</strong> ולא מסך שלם!</p>
                  <p className="tip-small">אם תבחר את כל המסך, תראה אפקט "מראות" עם שני סמני עכבר.</p>
                  <p className="tip-small">עדיף לבחור חלון אחר (כמו Terminal או משחק).</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {isStreaming && (
          <aside className="info-panel">
            <div className="info-card">
              <h3>📊 Stats</h3>
              <div className="stat-row">
                <span>DataChannel Latency</span>
                <span className="stat-value">{latency.toFixed(1)} ms</span>
              </div>
              <div className="stat-row">
                <span>Input Events Sent</span>
                <span className="stat-value">{inputCount}</span>
              </div>
              <div className="stat-row">
                <span>Mouse Captured</span>
                <span className={`stat-value ${isLocked ? 'active' : ''}`}>
                  {isLocked ? 'Yes' : 'No'}
                </span>
              </div>
            </div>

            <div className="info-card">
              <h3>🎮 Controls</h3>
              <ul className="controls-list">
                <li><kbd>Click</kbd> Capture mouse</li>
                <li><kbd>Esc</kbd> Release mouse</li>
                <li><kbd>F11</kbd> Fullscreen</li>
              </ul>
            </div>

            <div className="info-card hint-card">
              <h3>💡 What to test</h3>
              <ul>
                <li>Mouse movement should feel instant</li>
                <li>Check Performance Overlay for FPS</li>
                <li>Try keyboard input after clicking</li>
                <li>Connect a gamepad to test controller</li>
              </ul>
            </div>
          </aside>
        )}
      </main>

      <InputHandler
        enabled={isStreaming && isLocked}
        onKeyEvent={handleKeyEvent}
      />
    </div>
  );
}
