/**
 * NoPain Cloud Gaming - Protocol Types (Client Copy)
 * Shared protocol types for type-safe communication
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

// ============================================================================
// Input Events
// ============================================================================

export type InputEventType =
  | 'mouse_move'
  | 'mouse_button'
  | 'mouse_wheel'
  | 'key_down'
  | 'key_up'
  | 'gamepad_state';

export interface BaseInputEvent {
  type: InputEventType;
  timestamp: number;
}

export interface MouseMoveEvent extends BaseInputEvent {
  type: 'mouse_move';
  dx: number;
  dy: number;
}

export interface MouseButtonEvent extends BaseInputEvent {
  type: 'mouse_button';
  button: 0 | 1 | 2 | 3 | 4;
  pressed: boolean;
}

export interface MouseWheelEvent extends BaseInputEvent {
  type: 'mouse_wheel';
  deltaX: number;
  deltaY: number;
}

export interface KeyEvent extends BaseInputEvent {
  type: 'key_down' | 'key_up';
  code: string;
  key: string;
  modifiers: {
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
    meta: boolean;
  };
}

export interface GamepadStateEvent extends BaseInputEvent {
  type: 'gamepad_state';
  index: number;
  buttons: number[];
  axes: number[];
  connected: boolean;
}

export type InputEvent =
  | MouseMoveEvent
  | MouseButtonEvent
  | MouseWheelEvent
  | KeyEvent
  | GamepadStateEvent;

// ============================================================================
// Quality Control
// ============================================================================

export type QualityPreset = '720p30' | '720p60' | '1080p30' | '1080p60' | '1440p60';

export interface QualitySettings {
  preset: QualityPreset;
  maxBitrateMbps: number;
  targetFps: number;
  resolution: { width: number; height: number };
}

export const QUALITY_PRESETS: Record<QualityPreset, QualitySettings> = {
  '720p30': {
    preset: '720p30',
    maxBitrateMbps: 5,
    targetFps: 30,
    resolution: { width: 1280, height: 720 }
  },
  '720p60': {
    preset: '720p60',
    maxBitrateMbps: 10,
    targetFps: 60,
    resolution: { width: 1280, height: 720 }
  },
  '1080p30': {
    preset: '1080p30',
    maxBitrateMbps: 10,
    targetFps: 30,
    resolution: { width: 1920, height: 1080 }
  },
  '1080p60': {
    preset: '1080p60',
    maxBitrateMbps: 20,
    targetFps: 60,
    resolution: { width: 1920, height: 1080 }
  },
  '1440p60': {
    preset: '1440p60',
    maxBitrateMbps: 35,
    targetFps: 60,
    resolution: { width: 2560, height: 1440 }
  }
};

export interface BitrateRequest {
  type: 'bitrate_request';
  preset: QualityPreset;
  reason: 'user_request' | 'auto_adjust';
}

export interface StatsReport {
  type: 'stats_report';
  timestamp: number;
  rtt: number;
  packetLoss: number;
  jitter: number;
  framesDecoded: number;
  framesDropped: number;
  currentBitrateMbps: number;
}
