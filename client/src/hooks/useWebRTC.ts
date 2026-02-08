/**
 * NoPain Cloud Gaming - useWebRTC Hook
 * Manages WebRTC connection for video streaming
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { SignalingService } from '../services/signaling';
import type { 
  ConnectionState, 
  IceCandidatePayload, 
  OfferPayload, 
  SessionStatePayload 
} from '../types/protocol';

interface WebRTCState {
  connectionState: ConnectionState;
  sessionId: string;
  hostConnected: boolean;
  videoStream: MediaStream | null;
  dataChannel: RTCDataChannel | null;
  stats: RTCStats | null;
}

interface RTCStats {
  rtt: number;
  packetsLost: number;
  framesDecoded: number;
  framesDropped: number;
  bytesReceived: number;
  currentBitrate: number;
}

interface UseWebRTCOptions {
  serverUrl: string;
  onError?: (error: Error) => void;
}

export function useWebRTC({ serverUrl, onError }: UseWebRTCOptions) {
  const [state, setState] = useState<WebRTCState>({
    connectionState: 'disconnected',
    sessionId: '',
    hostConnected: false,
    videoStream: null,
    dataChannel: null,
    stats: null
  });

  const signalingRef = useRef<SignalingService | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const statsIntervalRef = useRef<number | null>(null);
  const lastBytesReceivedRef = useRef<number>(0);
  const lastStatsTimeRef = useRef<number>(0);

  /**
   * Initialize signaling connection
   */
  const connect = useCallback(async () => {
    try {
      setState(s => ({ ...s, connectionState: 'connecting' }));

      const signaling = new SignalingService(serverUrl);
      signalingRef.current = signaling;

      // Set up event handlers before connecting
      signaling.on('session_state', (msg) => {
        const payload = msg.payload as SessionStatePayload & { clientId?: string };
        if (msg.sessionId) {
          signaling.setSessionId(msg.sessionId);
        }
        setState(s => ({
          ...s,
          sessionId: msg.sessionId || s.sessionId,
          connectionState: payload.state as ConnectionState,
          hostConnected: payload.hostConnected
        }));
      });

      signaling.on('offer', async (msg) => {
        const payload = msg.payload as OfferPayload;
        await handleOffer(payload.sdp);
      });

      signaling.on('ice_candidate', async (msg) => {
        const payload = msg.payload as IceCandidatePayload;
        await handleIceCandidate(payload);
      });

      signaling.on('error', (msg) => {
        const payload = msg.payload as { code: string; message: string };
        console.error('[WebRTC] Signaling error:', payload);
        onError?.(new Error(payload.message));
      });

      await signaling.connect();
      console.log('[WebRTC] Signaling connected');

    } catch (error) {
      console.error('[WebRTC] Connection failed:', error);
      setState(s => ({ ...s, connectionState: 'disconnected' }));
      onError?.(error as Error);
    }
  }, [serverUrl, onError]);

  /**
   * Create a new session
   */
  const createSession = useCallback(() => {
    signalingRef.current?.createSession();
  }, []);

  /**
   * Join an existing session
   */
  const joinSession = useCallback((sessionId: string) => {
    signalingRef.current?.joinSession(sessionId);
  }, []);

  /**
   * Handle incoming SDP offer from host
   */
  const handleOffer = async (sdp: string) => {
    try {
      // Create peer connection
      const pc = createPeerConnection();
      peerConnectionRef.current = pc;

      // Set remote description (the offer)
      await pc.setRemoteDescription({ type: 'offer', sdp });

      // Create and send answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      signalingRef.current?.sendAnswer(answer.sdp!);
      console.log('[WebRTC] Answer sent');

    } catch (error) {
      console.error('[WebRTC] Failed to handle offer:', error);
      onError?.(error as Error);
    }
  };

  /**
   * Handle incoming ICE candidate
   */
  const handleIceCandidate = async (payload: IceCandidatePayload) => {
    if (!peerConnectionRef.current) return;

    try {
      await peerConnectionRef.current.addIceCandidate({
        candidate: payload.candidate,
        sdpMid: payload.sdpMid,
        sdpMLineIndex: payload.sdpMLineIndex
      });
    } catch (error) {
      console.error('[WebRTC] Failed to add ICE candidate:', error);
    }
  };

  /**
   * Create RTCPeerConnection with optimal configuration
   */
  const createPeerConnection = (): RTCPeerConnection => {
    const iceServers = signalingRef.current?.getIceServers() || [
      { urls: 'stun:stun.l.google.com:19302' }
    ];

    const pc = new RTCPeerConnection({
      iceServers,
      iceCandidatePoolSize: 10,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require'
    });

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        signalingRef.current?.sendIceCandidate(event.candidate);
      }
    };

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log('[WebRTC] Connection state:', pc.connectionState);
      if (pc.connectionState === 'connected') {
        setState(s => ({ ...s, connectionState: 'streaming' }));
        startStatsCollection();
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setState(s => ({ ...s, connectionState: 'disconnected' }));
        stopStatsCollection();
      }
    };

    // Handle incoming tracks (video/audio)
    pc.ontrack = (event) => {
      console.log('[WebRTC] Track received:', event.track.kind);
      if (event.streams && event.streams[0]) {
        setState(s => ({ ...s, videoStream: event.streams[0] }));
      }
    };

    // Handle data channel (for input)
    pc.ondatachannel = (event) => {
      console.log('[WebRTC] Data channel received:', event.channel.label);
      if (event.channel.label === 'input') {
        setupDataChannel(event.channel);
      }
    };

    return pc;
  };

  /**
   * Set up data channel for input events
   */
  const setupDataChannel = (channel: RTCDataChannel) => {
    channel.binaryType = 'arraybuffer';

    channel.onopen = () => {
      console.log('[WebRTC] Data channel opened');
      setState(s => ({ ...s, dataChannel: channel }));
    };

    channel.onclose = () => {
      console.log('[WebRTC] Data channel closed');
      setState(s => ({ ...s, dataChannel: null }));
    };

    channel.onerror = (error) => {
      console.error('[WebRTC] Data channel error:', error);
    };
  };

  /**
   * Start collecting WebRTC stats
   */
  const startStatsCollection = () => {
    if (statsIntervalRef.current) return;

    statsIntervalRef.current = window.setInterval(async () => {
      const pc = peerConnectionRef.current;
      if (!pc) return;

      try {
        const stats = await pc.getStats();
        let rtt = 0;
        let packetsLost = 0;
        let framesDecoded = 0;
        let framesDropped = 0;
        let bytesReceived = 0;

        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            rtt = report.currentRoundTripTime * 1000 || 0;
          }
          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            packetsLost = report.packetsLost || 0;
            framesDecoded = report.framesDecoded || 0;
            framesDropped = report.framesDropped || 0;
            bytesReceived = report.bytesReceived || 0;
          }
        });

        // Calculate bitrate
        const now = Date.now();
        const timeDelta = (now - lastStatsTimeRef.current) / 1000;
        const bytesDelta = bytesReceived - lastBytesReceivedRef.current;
        const currentBitrate = timeDelta > 0 ? (bytesDelta * 8 / 1000000 / timeDelta) : 0;

        lastBytesReceivedRef.current = bytesReceived;
        lastStatsTimeRef.current = now;

        setState(s => ({
          ...s,
          stats: { rtt, packetsLost, framesDecoded, framesDropped, bytesReceived, currentBitrate }
        }));
      } catch (error) {
        console.error('[WebRTC] Failed to get stats:', error);
      }
    }, 1000);
  };

  /**
   * Stop collecting stats
   */
  const stopStatsCollection = () => {
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }
  };

  /**
   * Disconnect from session
   */
  const disconnect = useCallback(() => {
    stopStatsCollection();

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    signalingRef.current?.disconnect();
    signalingRef.current = null;

    setState({
      connectionState: 'disconnected',
      sessionId: '',
      hostConnected: false,
      videoStream: null,
      dataChannel: null,
      stats: null
    });
  }, []);

  /**
   * Send input data via data channel
   */
  const sendInput = useCallback((data: ArrayBuffer) => {
    if (state.dataChannel?.readyState === 'open') {
      state.dataChannel.send(data);
    }
  }, [state.dataChannel]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    ...state,
    connect,
    createSession,
    joinSession,
    disconnect,
    sendInput
  };
}
