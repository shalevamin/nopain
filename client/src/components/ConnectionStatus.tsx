/**
 * NoPain Cloud Gaming - Connection Status Component
 * Displays connection state, latency, and quality metrics
 */

import type { ConnectionState, QualityPreset } from '../types/protocol';
import './ConnectionStatus.css';

interface ConnectionStatusProps {
  connectionState: ConnectionState;
  sessionId: string;
  hostConnected: boolean;
  stats: {
    rtt: number;
    packetsLost: number;
    framesDecoded: number;
    framesDropped: number;
    currentBitrate: number;
  } | null;
  currentPreset: QualityPreset;
  networkQuality: 'excellent' | 'good' | 'fair' | 'poor';
  isAutoQuality: boolean;
  onPresetChange: (preset: QualityPreset) => void;
  onAutoToggle: () => void;
}

const PRESET_LABELS: Record<QualityPreset, string> = {
  '720p30': '720p 30fps',
  '720p60': '720p 60fps',
  '1080p30': '1080p 30fps',
  '1080p60': '1080p 60fps',
  '1440p60': '1440p 60fps'
};

const QUALITY_COLORS: Record<string, string> = {
  excellent: '#22c55e',
  good: '#84cc16',
  fair: '#eab308',
  poor: '#ef4444'
};

export function ConnectionStatus({
  connectionState,
  sessionId,
  // hostConnected - available for future use
  stats,
  currentPreset,
  networkQuality,
  isAutoQuality,
  onPresetChange,
  onAutoToggle
}: ConnectionStatusProps) {
  const getStateLabel = (): string => {
    switch (connectionState) {
      case 'disconnected': return 'Disconnected';
      case 'connecting': return 'Connecting...';
      case 'waiting_host': return 'Waiting for host...';
      case 'connected': return 'Connected';
      case 'streaming': return 'Streaming';
      default: return connectionState;
    }
  };

  const getStateColor = (): string => {
    switch (connectionState) {
      case 'disconnected': return '#ef4444';
      case 'connecting':
      case 'waiting_host': return '#eab308';
      case 'connected':
      case 'streaming': return '#22c55e';
      default: return '#6b7280';
    }
  };

  return (
    <div className="connection-status">
      <div className="status-header">
        <div className="status-indicator" style={{ backgroundColor: getStateColor() }} />
        <span className="status-label">{getStateLabel()}</span>
      </div>

      {sessionId && (
        <div className="status-item">
          <span className="label">Session:</span>
          <span className="value session-id">{sessionId}</span>
        </div>
      )}

      {connectionState === 'streaming' && stats && (
        <>
          <div className="status-divider" />
          
          <div className="status-item">
            <span className="label">Latency:</span>
            <span className="value">{stats.rtt.toFixed(1)} ms</span>
          </div>

          <div className="status-item">
            <span className="label">Bitrate:</span>
            <span className="value">{stats.currentBitrate.toFixed(1)} Mbps</span>
          </div>

          <div className="status-item">
            <span className="label">Quality:</span>
            <span 
              className="value quality-indicator"
              style={{ color: QUALITY_COLORS[networkQuality] }}
            >
              {networkQuality.charAt(0).toUpperCase() + networkQuality.slice(1)}
            </span>
          </div>

          <div className="status-item">
            <span className="label">Dropped:</span>
            <span className="value">
              {stats.framesDropped} / {stats.framesDecoded}
            </span>
          </div>

          <div className="status-divider" />

          <div className="quality-selector">
            <div className="quality-header">
              <span className="label">Stream Quality</span>
              <button 
                className={`auto-button ${isAutoQuality ? 'active' : ''}`}
                onClick={onAutoToggle}
              >
                Auto
              </button>
            </div>

            {!isAutoQuality && (
              <select
                className="quality-select"
                value={currentPreset}
                onChange={(e) => onPresetChange(e.target.value as QualityPreset)}
              >
                {Object.entries(PRESET_LABELS).map(([preset, label]) => (
                  <option key={preset} value={preset}>{label}</option>
                ))}
              </select>
            )}

            {isAutoQuality && (
              <span className="auto-status">
                {PRESET_LABELS[currentPreset]}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
