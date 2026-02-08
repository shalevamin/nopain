/**
 * NoPain Cloud Gaming - Server Protocol Types
 * Local copy for server use
 */

// ============================================================================
// Connection & Session Types
// ============================================================================

export type ConnectionState = 
  | 'disconnected'
  | 'connecting'
  | 'waiting_host'
  | 'connected'
  | 'streaming';

export interface Session {
  id: string;
  clientId: string | null;
  hostId: string | null;
  state: ConnectionState;
  createdAt: number;
  lastActivity: number;
}

// ============================================================================
// Signaling Messages
// ============================================================================

export type SignalingMessageType =
  | 'join'
  | 'leave'
  | 'offer'
  | 'answer'
  | 'ice_candidate'
  | 'session_state'
  | 'error'
  | 'ping'
  | 'pong';

export interface SignalingMessage {
  type: SignalingMessageType;
  sessionId: string;
  senderId: string;
  timestamp: number;
  payload: unknown;
}

export interface JoinPayload {
  role: 'client' | 'host';
  capabilities?: {
    maxBitrate?: number;
    preferredCodec?: 'h264' | 'vp9' | 'av1';
    gamepadSupport?: boolean;
  };
}

export interface OfferPayload {
  sdp: string;
}

export interface AnswerPayload {
  sdp: string;
}

export interface IceCandidatePayload {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface SessionStatePayload {
  state: ConnectionState;
  hostConnected: boolean;
  clientConnected: boolean;
}

export interface ErrorPayload {
  code: string;
  message: string;
}
