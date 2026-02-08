/**
 * NoPain Cloud Gaming - Shared Protocol Types
 * Used by both client and server for type-safe communication
 */

// ============================================================================
// Connection & Session Types
// ============================================================================

export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "waiting_host"
  | "connected"
  | "streaming";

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
  | "join"
  | "leave"
  | "offer"
  | "answer"
  | "ice_candidate"
  | "session_state"
  | "error"
  | "ping"
  | "pong";

export interface SignalingMessage {
  type: SignalingMessageType;
  sessionId: string;
  senderId: string;
  timestamp: number;
  payload: unknown;
}

export interface JoinPayload {
  role: "client" | "host";
  capabilities?: {
    maxBitrate?: number;
    preferredCodec?: "h264" | "vp9" | "av1";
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
// Input Events (sent via DataChannel for lowest latency)
// ============================================================================

export type InputEventType =
  | "mouse_move"
  | "mouse_button"
  | "mouse_wheel"
  | "key_down"
  | "key_up"
  | "gamepad_state";

export interface BaseInputEvent {
  type: InputEventType;
  timestamp: number;
}

export interface MouseMoveEvent extends BaseInputEvent {
  type: "mouse_move";
  dx: number; // Delta X (relative movement)
  dy: number; // Delta Y (relative movement)
}

export interface MouseButtonEvent extends BaseInputEvent {
  type: "mouse_button";
  button: 0 | 1 | 2 | 3 | 4; // left, middle, right, back, forward
  pressed: boolean;
}

export interface MouseWheelEvent extends BaseInputEvent {
  type: "mouse_wheel";
  deltaX: number;
  deltaY: number;
}

export interface KeyEvent extends BaseInputEvent {
  type: "key_down" | "key_up";
  code: string; // Physical key code (e.g., 'KeyW', 'Space')
  key: string; // Logical key value (e.g., 'w', ' ')
  modifiers: {
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
    meta: boolean;
  };
}

export interface GamepadStateEvent extends BaseInputEvent {
  type: "gamepad_state";
  index: number;
  buttons: number[]; // Button states (0-1 for analog, 0 or 1 for digital)
  axes: number[]; // Analog stick values (-1 to 1)
  connected: boolean;
}

export type InputEvent =
  | MouseMoveEvent
  | MouseButtonEvent
  | MouseWheelEvent
  | KeyEvent
  | GamepadStateEvent;

// ============================================================================
// Quality Control (sent via DataChannel)
// ============================================================================

export type QualityPreset =
  | "720p30"
  | "720p60"
  | "1080p30"
  | "1080p60"
  | "1440p60";

export interface QualitySettings {
  preset: QualityPreset;
  maxBitrateMbps: number;
  targetFps: number;
  resolution: { width: number; height: number };
}

export const QUALITY_PRESETS: Record<QualityPreset, QualitySettings> = {
  "720p30": {
    preset: "720p30",
    maxBitrateMbps: 5,
    targetFps: 30,
    resolution: { width: 1280, height: 720 },
  },
  "720p60": {
    preset: "720p60",
    maxBitrateMbps: 10,
    targetFps: 60,
    resolution: { width: 1280, height: 720 },
  },
  "1080p30": {
    preset: "1080p30",
    maxBitrateMbps: 10,
    targetFps: 30,
    resolution: { width: 1920, height: 1080 },
  },
  "1080p60": {
    preset: "1080p60",
    maxBitrateMbps: 20,
    targetFps: 60,
    resolution: { width: 1920, height: 1080 },
  },
  "1440p60": {
    preset: "1440p60",
    maxBitrateMbps: 35,
    targetFps: 60,
    resolution: { width: 2560, height: 1440 },
  },
};

export interface BitrateRequest {
  type: "bitrate_request";
  preset: QualityPreset;
  reason: "user_request" | "auto_adjust";
}

export interface StatsReport {
  type: "stats_report";
  timestamp: number;
  rtt: number; // Round-trip time in ms
  packetLoss: number; // Percentage 0-100
  jitter: number; // Jitter in ms
  framesDecoded: number;
  framesDropped: number;
  currentBitrateMbps: number;
}

// ============================================================================
// Utility functions
// ============================================================================

export function createSignalingMessage<T>(
  type: SignalingMessageType,
  sessionId: string,
  senderId: string,
  payload: T
): SignalingMessage {
  return {
    type,
    sessionId,
    senderId,
    timestamp: Date.now(),
    payload,
  };
}

export function isInputEvent(data: unknown): data is InputEvent {
  if (typeof data !== "object" || data === null) return false;
  const event = data as { type?: string };
  return [
    "mouse_move",
    "mouse_button",
    "mouse_wheel",
    "key_down",
    "key_up",
    "gamepad_state",
  ].includes(event.type || "");
}
