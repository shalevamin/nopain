/**
 * NoPain Cloud Gaming - Dashboard Component
 * Main game streaming interface
 */

import { useState, useRef, useCallback } from 'react';
import { VideoPlayer, type VideoPlayerRef } from './VideoPlayer';
import { InputHandler } from './InputHandler';
import { ConnectionStatus } from './ConnectionStatus';
import { useWebRTC } from '../hooks/useWebRTC';
import { usePointerLock } from '../hooks/usePointerLock';
import { useGamepad } from '../hooks/useGamepad';
import { useAdaptiveBitrate } from '../hooks/useAdaptiveBitrate';
import { InputBatcher } from '../services/inputEncoder';
import type { InputEvent, KeyEvent, BitrateRequest } from '../types/protocol';
import './Dashboard.css';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'ws://localhost:8080';

export function Dashboard() {
  const [showStatus, setShowStatus] = useState(true);
  const videoPlayerRef = useRef<VideoPlayerRef>(null);
  const inputBatcherRef = useRef<InputBatcher>(new InputBatcher());

  // WebRTC connection
  const {
    connectionState,
    sessionId,
    hostConnected,
    videoStream,
    dataChannel,
    stats,
    connect,
    createSession,
    joinSession,
    disconnect,
    sendInput
  } = useWebRTC({
    serverUrl: SERVER_URL,
    onError: (error) => console.error('WebRTC error:', error)
  });

  // Set up input batcher flush callback
  inputBatcherRef.current.onFlush((data) => {
    sendInput(data);
  });

  // Handle input events
  const handleInputEvent = useCallback((event: InputEvent) => {
    if (dataChannel?.readyState === 'open') {
      inputBatcherRef.current.add(event);
    }
  }, [dataChannel]);

  // Pointer lock for mouse capture
  const { isLocked, requestLock } = usePointerLock({
    targetElement: videoPlayerRef.current?.getElement() || null,
    onMouseEvent: ({ event }) => handleInputEvent(event)
  });

  // Keyboard input
  const handleKeyEvent = useCallback((event: KeyEvent) => {
    handleInputEvent(event);
  }, [handleInputEvent]);

  // Gamepad input
  useGamepad({
    onGamepadState: handleInputEvent,
    pollRate: 120,
    deadzone: 0.15
  });

  // Adaptive bitrate
  const {
    currentPreset,
    isAuto,
    networkQuality,
    updateStats,
    setPreset,
    toggleAuto
  } = useAdaptiveBitrate({
    onBitrateRequest: (request: BitrateRequest) => {
      if (dataChannel?.readyState === 'open') {
        dataChannel.send(JSON.stringify(request));
      }
    }
  });

  // Update adaptive bitrate with new stats
  if (stats) {
    updateStats({
      rtt: stats.rtt,
      packetLoss: 0, // Would need to calculate from packetsLost delta
      framesDropped: stats.framesDropped,
      framesDecoded: stats.framesDecoded,
      bitrate: stats.currentBitrate
    });
  }

  // Handle video player click
  const handleVideoClick = useCallback(() => {
    if (connectionState === 'disconnected') {
      connect().then(() => createSession());
    } else if (connectionState === 'streaming' && !isLocked) {
      requestLock();
    }
  }, [connectionState, isLocked, connect, createSession, requestLock]);

  // Session join form
  const [joinSessionId, setJoinSessionId] = useState('');

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinSessionId.trim()) {
      connect().then(() => joinSession(joinSessionId.trim().toUpperCase()));
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1 className="logo">
          <span className="logo-icon">🎮</span>
          NoPain
        </h1>
        <div className="header-actions">
          <button 
            className="icon-button"
            onClick={() => setShowStatus(!showStatus)}
            title="Toggle status panel"
          >
            📊
          </button>
          {connectionState !== 'disconnected' && (
            <button 
              className="disconnect-button"
              onClick={disconnect}
            >
              Disconnect
            </button>
          )}
        </div>
      </header>

      <main className="dashboard-main">
        <div className="video-area">
          <VideoPlayer
            ref={videoPlayerRef}
            stream={videoStream}
            isPlaying={connectionState !== 'disconnected'}
            onClick={handleVideoClick}
          />

          {connectionState === 'disconnected' && (
            <div className="connect-overlay">
              <div className="connect-options">
                <button 
                  className="primary-button"
                  onClick={() => connect().then(() => createSession())}
                >
                  Create New Session
                </button>
                
                <div className="divider">
                  <span>or</span>
                </div>
                
                <form onSubmit={handleJoinSubmit} className="join-form">
                  <input
                    type="text"
                    placeholder="Session ID"
                    value={joinSessionId}
                    onChange={(e) => setJoinSessionId(e.target.value.toUpperCase())}
                    maxLength={6}
                    className="session-input"
                  />
                  <button type="submit" className="secondary-button">
                    Join
                  </button>
                </form>
              </div>
            </div>
          )}

          {connectionState === 'waiting_host' && (
            <div className="waiting-overlay">
              <div className="waiting-content">
                <div className="session-display">
                  <span className="session-label">Session ID:</span>
                  <span className="session-code">{sessionId}</span>
                </div>
                <p>Share this code with the game host</p>
                <p className="hint">Waiting for host to connect...</p>
              </div>
            </div>
          )}
        </div>

        {showStatus && (
          <aside className="status-panel">
            <ConnectionStatus
              connectionState={connectionState}
              sessionId={sessionId}
              hostConnected={hostConnected}
              stats={stats}
              currentPreset={currentPreset}
              networkQuality={networkQuality}
              isAutoQuality={isAuto}
              onPresetChange={setPreset}
              onAutoToggle={toggleAuto}
            />

            {isLocked && (
              <div className="input-status">
                <div className="input-indicator active">
                  <span>🖱️</span> Mouse Captured
                </div>
              </div>
            )}
          </aside>
        )}
      </main>

      {/* Invisible input handler */}
      <InputHandler
        enabled={connectionState === 'streaming' && isLocked}
        onKeyEvent={handleKeyEvent}
      />
    </div>
  );
}
