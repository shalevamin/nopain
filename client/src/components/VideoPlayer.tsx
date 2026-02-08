/**
 * NoPain Cloud Gaming - Video Player Component
 * Renders WebRTC video stream with hardware acceleration
 */

import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import './VideoPlayer.css';

interface VideoPlayerProps {
  stream: MediaStream | null;
  isPlaying: boolean;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  onClick?: () => void;
}

export interface VideoPlayerRef {
  requestFullscreen: () => Promise<void>;
  exitFullscreen: () => void;
  getElement: () => HTMLDivElement | null;
}

export const VideoPlayer = forwardRef<VideoPlayerRef, VideoPlayerProps>(({
  stream,
  isPlaying,
  onFullscreenChange,
  onClick
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    requestFullscreen: async () => {
      if (containerRef.current) {
        await containerRef.current.requestFullscreen();
      }
    },
    exitFullscreen: () => {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }
    },
    getElement: () => containerRef.current
  }));

  // Attach stream to video element
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Fullscreen change handler
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFullscreen = document.fullscreenElement === containerRef.current;
      onFullscreenChange?.(isFullscreen);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [onFullscreenChange]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F11 for fullscreen toggle
      if (e.key === 'F11') {
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen();
        } else if (containerRef.current) {
          containerRef.current.requestFullscreen();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div 
      ref={containerRef} 
      className="video-player-container"
      onClick={onClick}
    >
      <video
        ref={videoRef}
        className="video-player"
        autoPlay
        playsInline
        muted={false}
        // Hardware acceleration hints
        style={{
          objectFit: 'contain',
          // @ts-ignore - vendor prefixes for hardware acceleration
          transform: 'translateZ(0)',
          backfaceVisibility: 'hidden'
        }}
      />

      {!stream && (
        <div className="video-player-overlay">
          <div className="video-player-status">
            {isPlaying ? (
              <>
                <div className="spinner"></div>
                <span>Waiting for video stream...</span>
              </>
            ) : (
              <span>Click to connect</span>
            )}
          </div>
        </div>
      )}

      {stream && (
        <div className="video-player-controls">
          <span className="video-player-hint">
            Click to capture mouse • ESC to release • F11 fullscreen
          </span>
        </div>
      )}
    </div>
  );
});

VideoPlayer.displayName = 'VideoPlayer';
