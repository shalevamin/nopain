/**
 * NoPain Cloud Gaming - Signaling Service
 * WebSocket client for WebRTC signaling
 */

import type {
  SignalingMessage,
  SignalingMessageType,
  JoinPayload,
  OfferPayload,
  AnswerPayload,
  IceCandidatePayload
} from '../types/protocol';

export type SignalingEventHandler = (message: SignalingMessage) => void;

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export class SignalingService {
  private ws: WebSocket | null = null;
  private clientId: string = '';
  private sessionId: string = '';
  private iceServers: IceServer[] = [];
  private handlers: Map<SignalingMessageType, Set<SignalingEventHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private serverUrl: string;

  constructor(serverUrl: string) {
    this.serverUrl = serverUrl;
  }

  /**
   * Connect to the signaling server
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.serverUrl);

        this.ws.onopen = () => {
          console.log('[Signaling] Connected to server');
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data) as SignalingMessage;
            this.handleMessage(message);
          } catch (error) {
            console.error('[Signaling] Failed to parse message:', error);
          }
        };

        this.ws.onclose = () => {
          console.log('[Signaling] Connection closed');
          this.handleDisconnect();
        };

        this.ws.onerror = (error) => {
          console.error('[Signaling] WebSocket error:', error);
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle incoming message
   */
  private handleMessage(message: SignalingMessage): void {
    // Handle initial config
    if (message.type === 'session_state' && message.senderId === 'server') {
      const payload = message.payload as { clientId?: string; iceServers?: RTCConfiguration };
      if (payload.clientId) {
        this.clientId = payload.clientId;
        console.log('[Signaling] Assigned client ID:', this.clientId);
      }
      if (payload.iceServers) {
        this.iceServers = payload.iceServers.iceServers || [];
      }
    }

    // Dispatch to handlers
    const handlers = this.handlers.get(message.type);
    if (handlers) {
      handlers.forEach(handler => handler(message));
    }
  }

  /**
   * Handle disconnect with reconnection
   */
  private handleDisconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(`[Signaling] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
      setTimeout(() => this.connect(), delay);
    }
  }

  /**
   * Subscribe to a message type
   */
  on(type: SignalingMessageType, handler: SignalingEventHandler): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);

    // Return unsubscribe function
    return () => {
      this.handlers.get(type)?.delete(handler);
    };
  }

  /**
   * Send a message
   */
  send(type: SignalingMessageType, payload: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('[Signaling] Cannot send - not connected');
      return;
    }

    const message: SignalingMessage = {
      type,
      sessionId: this.sessionId,
      senderId: this.clientId,
      timestamp: Date.now(),
      payload
    };

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Create and join a new session
   */
  createSession(): void {
    this.send('join', { role: 'client' } as JoinPayload);
  }

  /**
   * Join an existing session
   */
  joinSession(sessionId: string, role: 'client' | 'host' = 'client'): void {
    this.sessionId = sessionId;
    this.send('join', { role } as JoinPayload);
  }

  /**
   * Leave current session
   */
  leaveSession(): void {
    this.send('leave', {});
    this.sessionId = '';
  }

  /**
   * Send offer SDP
   */
  sendOffer(sdp: string): void {
    this.send('offer', { sdp } as OfferPayload);
  }

  /**
   * Send answer SDP
   */
  sendAnswer(sdp: string): void {
    this.send('answer', { sdp } as AnswerPayload);
  }

  /**
   * Send ICE candidate
   */
  sendIceCandidate(candidate: RTCIceCandidate): void {
    this.send('ice_candidate', {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex
    } as IceCandidatePayload);
  }

  /**
   * Send ping for latency measurement
   */
  ping(): void {
    this.send('ping', { timestamp: performance.now() });
  }

  /**
   * Close connection
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Get ICE servers for RTCPeerConnection
   */
  getIceServers(): IceServer[] {
    return this.iceServers;
  }

  /**
   * Get current session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Set session ID (when received from server)
   */
  setSessionId(id: string): void {
    this.sessionId = id;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
