/**
 * NoPain Cloud Gaming - Performance Overlay Component
 * Displays real-time FPS, latency, and bitrate stats
 */

import { useState, useEffect, useRef } from 'react';
import './PerformanceOverlay.css';

interface PerformanceStats {
  fps: number;
  latency: number;
  bitrate: number;
  framesDecoded: number;
  framesDropped: number;
  resolution: { width: number; height: number };
  codec: string;
}

interface PerformanceOverlayProps {
  peerConnection: RTCPeerConnection | null;
  videoElement: HTMLVideoElement | null;
  visible: boolean;
}

export function PerformanceOverlay({ 
  peerConnection, 
  videoElement,
  visible 
}: PerformanceOverlayProps) {
  const [stats, setStats] = useState<PerformanceStats>({
    fps: 0,
    latency: 0,
    bitrate: 0,
    framesDecoded: 0,
    framesDropped: 0,
    resolution: { width: 0, height: 0 },
    codec: 'Unknown'
  });

  const lastFramesRef = useRef(0);
  const lastBytesRef = useRef(0);
  const lastTimeRef = useRef(Date.now());
  const fpsHistoryRef = useRef<number[]>([]);

  useEffect(() => {
    if (!visible || !peerConnection) return;

    const updateStats = async () => {
      try {
        const rtcStats = await peerConnection.getStats();
        let currentFrames = 0;
        let currentBytes = 0;
        let rtt = 0;
        let codec = 'Unknown';

        rtcStats.forEach((report) => {
          // Get RTT from candidate pair
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            rtt = (report.currentRoundTripTime || 0) * 1000;
          }

          // Get video stats
          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            currentFrames = report.framesDecoded || 0;
            currentBytes = report.bytesReceived || 0;
            
            setStats(prev => ({
              ...prev,
              framesDecoded: currentFrames,
              framesDropped: report.framesDropped || 0
            }));
          }

          // Get codec info
          if (report.type === 'codec' && report.mimeType?.includes('video')) {
            codec = report.mimeType.split('/')[1]?.toUpperCase() || 'Unknown';
          }
        });

        // Calculate FPS
        const now = Date.now();
        const timeDelta = (now - lastTimeRef.current) / 1000;
        const framesDelta = currentFrames - lastFramesRef.current;
        const fps = timeDelta > 0 ? Math.round(framesDelta / timeDelta) : 0;

        // Smooth FPS using moving average
        fpsHistoryRef.current.push(fps);
        if (fpsHistoryRef.current.length > 5) {
          fpsHistoryRef.current.shift();
        }
        const smoothFps = Math.round(
          fpsHistoryRef.current.reduce((a, b) => a + b, 0) / fpsHistoryRef.current.length
        );

        // Calculate bitrate
        const bytesDelta = currentBytes - lastBytesRef.current;
        const bitrate = timeDelta > 0 ? (bytesDelta * 8 / 1000000 / timeDelta) : 0;

        // Get resolution from video element
        const resolution = videoElement ? {
          width: videoElement.videoWidth || 0,
          height: videoElement.videoHeight || 0
        } : { width: 0, height: 0 };

        lastFramesRef.current = currentFrames;
        lastBytesRef.current = currentBytes;
        lastTimeRef.current = now;

        setStats(prev => ({
          ...prev,
          fps: smoothFps,
          latency: Math.round(rtt),
          bitrate: Math.round(bitrate * 10) / 10,
          resolution,
          codec
        }));

      } catch (error) {
        console.error('[Performance] Failed to get stats:', error);
      }
    };

    const interval = setInterval(updateStats, 500);
    return () => clearInterval(interval);
  }, [peerConnection, videoElement, visible]);

  if (!visible) return null;

  const getLatencyColor = () => {
    if (stats.latency < 20) return '#22c55e';
    if (stats.latency < 50) return '#84cc16';
    if (stats.latency < 100) return '#eab308';
    return '#ef4444';
  };

  const getFpsColor = () => {
    if (stats.fps >= 55) return '#22c55e';
    if (stats.fps >= 45) return '#84cc16';
    if (stats.fps >= 30) return '#eab308';
    return '#ef4444';
  };

  return (
    <div className="performance-overlay">
      <div className="perf-row">
        <span className="perf-label">FPS</span>
        <span className="perf-value" style={{ color: getFpsColor() }}>
          {stats.fps}
        </span>
      </div>
      
      <div className="perf-row">
        <span className="perf-label">Latency</span>
        <span className="perf-value" style={{ color: getLatencyColor() }}>
          {stats.latency} ms
        </span>
      </div>
      
      <div className="perf-row">
        <span className="perf-label">Bitrate</span>
        <span className="perf-value">
          {stats.bitrate} Mbps
        </span>
      </div>

      <div className="perf-row">
        <span className="perf-label">Resolution</span>
        <span className="perf-value">
          {stats.resolution.width}×{stats.resolution.height}
        </span>
      </div>

      <div className="perf-row">
        <span className="perf-label">Codec</span>
        <span className="perf-value codec">{stats.codec}</span>
      </div>

      <div className="perf-row">
        <span className="perf-label">Dropped</span>
        <span className="perf-value" style={{ 
          color: stats.framesDropped > 0 ? '#eab308' : '#22c55e' 
        }}>
          {stats.framesDropped}
        </span>
      </div>
    </div>
  );
}
