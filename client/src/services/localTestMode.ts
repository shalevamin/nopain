/**
 * NoPain Cloud Gaming - Local Test Mode
 * Uses browser screen capture for testing without external streaming server
 * This allows testing the input and video pipeline locally on macOS
 */

export interface LocalStreamOptions {
  width?: number;
  height?: number;
  frameRate?: number;
  audio?: boolean;
}

/**
 * Create a local screen capture stream for testing
 * This uses the browser's getDisplayMedia API
 */
export async function createLocalTestStream(options: LocalStreamOptions = {}): Promise<MediaStream> {
  const {
    width = 1920,
    height = 1080,
    frameRate = 60,
    audio = true
  } = options;

  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: width },
        height: { ideal: height },
        frameRate: { ideal: frameRate }
      },
      audio: audio
    });

    console.log('[LocalTest] Screen capture started');
    console.log(`[LocalTest] Tracks: ${stream.getTracks().map(t => t.kind).join(', ')}`);

    // Get video track settings
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      const settings = videoTrack.getSettings();
      console.log(`[LocalTest] Resolution: ${settings.width}x${settings.height} @ ${settings.frameRate}fps`);
    }

    return stream;

  } catch (error) {
    console.error('[LocalTest] Failed to capture screen:', error);
    throw error;
  }
}

/**
 * Create a local WebRTC loopback for testing input latency
 * This creates a peer connection to itself to measure round-trip time
 */
export class LocalLoopback {
  private localPC: RTCPeerConnection | null = null;
  private remotePC: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private onInputReceived: ((data: ArrayBuffer) => void) | null = null;

  /**
   * Create a loopback connection with data channel
   */
  async connect(): Promise<{
    stream: MediaStream | null;
    dataChannel: RTCDataChannel;
    remotePC: RTCPeerConnection;
  }> {
    // Create two peer connections
    this.localPC = new RTCPeerConnection();
    this.remotePC = new RTCPeerConnection();

    // Create data channel on local side
    this.dataChannel = this.localPC.createDataChannel('input', {
      ordered: true,
      maxRetransmits: 0
    });
    this.dataChannel.binaryType = 'arraybuffer';

    // Handle data channel on remote side (echo back for latency test)
    this.remotePC.ondatachannel = (event) => {
      const remoteChannel = event.channel;
      remoteChannel.binaryType = 'arraybuffer';
      
      remoteChannel.onmessage = (msg) => {
        // Echo back for latency measurement
        if (msg.data instanceof ArrayBuffer && remoteChannel.readyState === 'open') {
          remoteChannel.send(msg.data);
        }
        // Also call the input handler
        if (this.onInputReceived && msg.data instanceof ArrayBuffer) {
          this.onInputReceived(msg.data);
        }
      };
    };

    // Exchange ICE candidates
    this.localPC.onicecandidate = (e) => {
      if (e.candidate) {
        this.remotePC?.addIceCandidate(e.candidate);
      }
    };
    this.remotePC.onicecandidate = (e) => {
      if (e.candidate) {
        this.localPC?.addIceCandidate(e.candidate);
      }
    };

    // Create offer/answer
    const offer = await this.localPC.createOffer();
    await this.localPC.setLocalDescription(offer);
    await this.remotePC.setRemoteDescription(offer);

    const answer = await this.remotePC.createAnswer();
    await this.remotePC.setLocalDescription(answer);
    await this.localPC.setRemoteDescription(answer);

    // Wait for data channel to open
    await new Promise<void>((resolve) => {
      if (this.dataChannel!.readyState === 'open') {
        resolve();
      } else {
        this.dataChannel!.onopen = () => resolve();
      }
    });

    console.log('[LocalLoopback] Connection established');

    return {
      stream: null,
      dataChannel: this.dataChannel!,
      remotePC: this.remotePC
    };
  }

  /**
   * Set input received callback (for testing input pipeline)
   */
  setInputHandler(handler: (data: ArrayBuffer) => void): void {
    this.onInputReceived = handler;
  }

  /**
   * Measure round-trip latency
   */
  async measureLatency(): Promise<number> {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      return -1;
    }

    return new Promise((resolve) => {
      const start = performance.now();
      const pingData = new ArrayBuffer(8);
      const view = new DataView(pingData);
      view.setFloat64(0, start, true);

      const originalHandler = this.dataChannel!.onmessage;
      
      this.dataChannel!.onmessage = () => {
        const latency = performance.now() - start;
        this.dataChannel!.onmessage = originalHandler;
        resolve(latency / 2); // One-way latency
      };

      this.dataChannel!.send(pingData);

      // Timeout after 1 second
      setTimeout(() => resolve(-1), 1000);
    });
  }

  /**
   * Get the data channel for sending input
   */
  getDataChannel(): RTCDataChannel | null {
    return this.dataChannel;
  }

  /**
   * Disconnect
   */
  disconnect(): void {
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }
    if (this.localPC) {
      this.localPC.close();
      this.localPC = null;
    }
    if (this.remotePC) {
      this.remotePC.close();
      this.remotePC = null;
    }
    console.log('[LocalLoopback] Disconnected');
  }
}
