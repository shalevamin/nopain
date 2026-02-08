/**
 * NoPain Cloud Gaming - Sunshine WebRTC Client
 * Connects directly to Sunshine streaming server
 */

export interface SunshineConfig {
  host: string;
  port: number;
  httpsPort: number;
  pin?: string;
}

export interface SunshineStream {
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  codec: 'h264' | 'hevc' | 'av1';
}

export interface SunshineApp {
  name: string;
  id: number;
  cmd: string;
}

/**
 * Sunshine API Client for macOS local testing
 */
export class SunshineClient {
  private config: SunshineConfig;
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private videoStream: MediaStream | null = null;

  constructor(config: SunshineConfig) {
    this.config = config;
  }

  /**
   * Get the base URL for Sunshine API
   */
  private getBaseUrl(): string {
    return `https://${this.config.host}:${this.config.httpsPort}`;
  }

  /**
   * Check if Sunshine is running
   */
  async checkConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.getBaseUrl()}/api/apps`, {
        method: 'GET',
        // Sunshine uses self-signed cert, need to handle this
      });
      return response.ok;
    } catch (error) {
      console.error('[Sunshine] Connection check failed:', error);
      return false;
    }
  }

  /**
   * Get list of configured applications
   */
  async getApps(): Promise<SunshineApp[]> {
    try {
      const response = await fetch(`${this.getBaseUrl()}/api/apps`);
      const data = await response.json();
      return data.apps || [];
    } catch (error) {
      console.error('[Sunshine] Failed to get apps:', error);
      return [];
    }
  }

  /**
   * Start a WebRTC session with Sunshine
   * Note: Sunshine uses a custom protocol based on Moonlight
   */
  async startStream(appId?: number): Promise<MediaStream | null> {
    try {
      // Create RTCPeerConnection with optimal settings
      this.peerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' }
        ],
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require'
      });

      // Set up transceivers for receiving video and audio
      this.peerConnection.addTransceiver('video', { direction: 'recvonly' });
      this.peerConnection.addTransceiver('audio', { direction: 'recvonly' });

      // Create data channel for input
      this.dataChannel = this.peerConnection.createDataChannel('input', {
        ordered: true,
        maxRetransmits: 0
      });

      this.dataChannel.binaryType = 'arraybuffer';

      // Handle incoming tracks
      this.peerConnection.ontrack = (event) => {
        console.log('[Sunshine] Track received:', event.track.kind);
        if (event.streams && event.streams[0]) {
          this.videoStream = event.streams[0];
        }
      };

      // Create offer
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);

      // Wait for ICE gathering to complete
      await this.waitForIceGathering();

      // Send offer to Sunshine
      const response = await fetch(`${this.getBaseUrl()}/api/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appid: appId || 0,
          mode: 'webrtc',
          sdp: this.peerConnection.localDescription?.sdp
        })
      });

      if (!response.ok) {
        throw new Error(`Sunshine launch failed: ${response.status}`);
      }

      const answer = await response.json();
      if (answer.sdp) {
        await this.peerConnection.setRemoteDescription({
          type: 'answer',
          sdp: answer.sdp
        });
      }

      return this.videoStream;

    } catch (error) {
      console.error('[Sunshine] Failed to start stream:', error);
      this.cleanup();
      return null;
    }
  }

  /**
   * Wait for ICE gathering to complete
   */
  private waitForIceGathering(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.peerConnection) {
        resolve();
        return;
      }

      if (this.peerConnection.iceGatheringState === 'complete') {
        resolve();
        return;
      }

      const checkState = () => {
        if (this.peerConnection?.iceGatheringState === 'complete') {
          this.peerConnection.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }
      };

      this.peerConnection.addEventListener('icegatheringstatechange', checkState);

      // Timeout after 5 seconds
      setTimeout(resolve, 5000);
    });
  }

  /**
   * Send input event to Sunshine
   */
  sendInput(data: ArrayBuffer): void {
    if (this.dataChannel?.readyState === 'open') {
      this.dataChannel.send(data);
    }
  }

  /**
   * Get the data channel for direct input sending
   */
  getDataChannel(): RTCDataChannel | null {
    return this.dataChannel;
  }

  /**
   * Get the video stream
   */
  getVideoStream(): MediaStream | null {
    return this.videoStream;
  }

  /**
   * Stop the stream
   */
  async stopStream(): Promise<void> {
    try {
      await fetch(`${this.getBaseUrl()}/api/cancel`, {
        method: 'POST'
      });
    } catch (error) {
      console.error('[Sunshine] Failed to stop stream:', error);
    }
    this.cleanup();
  }

  /**
   * Cleanup resources
   */
  private cleanup(): void {
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    this.videoStream = null;
  }
}

/**
 * Default configuration for local testing
 */
export const DEFAULT_SUNSHINE_CONFIG: SunshineConfig = {
  host: 'localhost',
  port: 47989,
  httpsPort: 47990
};
