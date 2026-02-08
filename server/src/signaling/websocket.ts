/**
 * NoPain Cloud Gaming - WebSocket Signaling Server
 * Handles WebRTC signaling between browser clients and game hosts
 */

import { WebSocketServer, WebSocket, RawData } from 'ws';
import { SessionManager } from './session.js';
import { getRTCConfiguration } from '../stun/config.js';
import type {
  SignalingMessage,
  SignalingMessageType,
  JoinPayload,
  SessionStatePayload,
  ErrorPayload
} from '../types/protocol.js';

interface Client {
  id: string;
  ws: WebSocket;
  role?: 'client' | 'host';
  sessionId?: string;
  lastPing: number;
}

export class SignalingServer {
  private wss: WebSocketServer;
  private sessions: SessionManager;
  private clients: Map<string, Client> = new Map();
  private readonly PING_INTERVAL = 30000;
  private readonly PING_TIMEOUT = 10000;

  constructor(port: number) {
    this.sessions = new SessionManager();
    this.wss = new WebSocketServer({ port });

    this.wss.on('connection', (ws) => this.handleConnection(ws));
    this.wss.on('error', (error) => console.error('[WS] Server error:', error));

    // Heartbeat check
    setInterval(() => this.checkHeartbeats(), this.PING_INTERVAL);

    console.log(`[WS] Signaling server started on port ${port}`);
  }

  private handleConnection(ws: WebSocket): void {
    const clientId = this.generateClientId();
    const client: Client = {
      id: clientId,
      ws,
      lastPing: Date.now()
    };
    
    this.clients.set(clientId, client);
    console.log(`[WS] Client connected: ${clientId}`);

    // Send initial config (client ID + ICE servers)
    this.sendToClient(client, {
      type: 'session_state',
      sessionId: '',
      senderId: 'server',
      timestamp: Date.now(),
      payload: {
        clientId,
        iceServers: getRTCConfiguration()
      }
    });

    ws.on('message', (data) => this.handleMessage(client, data));
    ws.on('close', () => this.handleDisconnect(client));
    ws.on('error', (error) => console.error(`[WS] Client ${clientId} error:`, error));
    ws.on('pong', () => { client.lastPing = Date.now(); });
  }

  private handleMessage(client: Client, data: RawData): void {
    try {
      const message = JSON.parse(data.toString()) as SignalingMessage;
      
      switch (message.type) {
        case 'join':
          this.handleJoin(client, message);
          break;
        case 'leave':
          this.handleLeave(client);
          break;
        case 'offer':
        case 'answer':
        case 'ice_candidate':
          this.relayMessage(client, message);
          break;
        case 'ping':
          this.handlePing(client, message);
          break;
        default:
          console.log(`[WS] Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error(`[WS] Failed to parse message from ${client.id}:`, error);
      this.sendError(client, 'PARSE_ERROR', 'Invalid message format');
    }
  }

  private handleJoin(client: Client, message: SignalingMessage): void {
    const payload = message.payload as JoinPayload;
    let sessionId = message.sessionId;

    // Create new session if not provided
    if (!sessionId) {
      const session = this.sessions.createSession();
      sessionId = session.id;
    }

    // Join the session
    const session = this.sessions.joinSession(sessionId, client.id, payload.role);
    if (!session) {
      this.sendError(client, 'JOIN_FAILED', 'Failed to join session');
      return;
    }

    client.role = payload.role;
    client.sessionId = sessionId;

    // Notify the client
    this.sendSessionState(client, session);

    // Notify the other party if present
    const otherId = payload.role === 'client' ? session.hostId : session.clientId;
    if (otherId) {
      const other = this.clients.get(otherId);
      if (other) {
        this.sendSessionState(other, session);
      }
    }

    console.log(`[WS] ${payload.role} ${client.id} joined session ${sessionId}`);
  }

  private handleLeave(client: Client): void {
    const session = this.sessions.leaveSession(client.id);
    if (session) {
      // Notify remaining participant
      const otherId = session.clientId || session.hostId;
      if (otherId) {
        const other = this.clients.get(otherId);
        if (other) {
          this.sendSessionState(other, session);
        }
      }
    }
    client.sessionId = undefined;
    client.role = undefined;
  }

  private relayMessage(client: Client, message: SignalingMessage): void {
    if (!client.sessionId) {
      this.sendError(client, 'NO_SESSION', 'Not in a session');
      return;
    }

    const session = this.sessions.getSession(client.sessionId);
    if (!session) {
      this.sendError(client, 'SESSION_NOT_FOUND', 'Session not found');
      return;
    }

    // Determine target (relay to the other party)
    const targetId = session.clientId === client.id ? session.hostId : session.clientId;
    if (!targetId) {
      this.sendError(client, 'NO_PEER', 'No peer to relay to');
      return;
    }

    const target = this.clients.get(targetId);
    if (!target) {
      this.sendError(client, 'PEER_DISCONNECTED', 'Peer is not connected');
      return;
    }

    // Relay the message
    this.sendToClient(target, {
      ...message,
      senderId: client.id
    });

    // Update session activity
    this.sessions.touchSession(client.sessionId);

    // If this is an answer, we're now streaming
    if (message.type === 'answer') {
      this.sessions.setStreaming(client.sessionId);
    }
  }

  private handlePing(client: Client, message: SignalingMessage): void {
    this.sendToClient(client, {
      type: 'pong',
      sessionId: message.sessionId,
      senderId: 'server',
      timestamp: Date.now(),
      payload: { originalTimestamp: message.timestamp }
    });
  }

  private handleDisconnect(client: Client): void {
    console.log(`[WS] Client disconnected: ${client.id}`);
    this.handleLeave(client);
    this.clients.delete(client.id);
  }

  private sendSessionState(client: Client, session: { id: string; state: string; clientId: string | null; hostId: string | null }): void {
    this.sendToClient(client, {
      type: 'session_state',
      sessionId: session.id,
      senderId: 'server',
      timestamp: Date.now(),
      payload: {
        state: session.state,
        hostConnected: !!session.hostId,
        clientConnected: !!session.clientId
      } as SessionStatePayload
    });
  }

  private sendError(client: Client, code: string, message: string): void {
    this.sendToClient(client, {
      type: 'error',
      sessionId: client.sessionId || '',
      senderId: 'server',
      timestamp: Date.now(),
      payload: { code, message } as ErrorPayload
    });
  }

  private sendToClient(client: Client, message: SignalingMessage): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(message));
    }
  }

  private checkHeartbeats(): void {
    const now = Date.now();
    for (const [id, client] of this.clients) {
      if (now - client.lastPing > this.PING_INTERVAL + this.PING_TIMEOUT) {
        console.log(`[WS] Client ${id} timed out`);
        client.ws.terminate();
      } else if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }

  private generateClientId(): string {
    return `client_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Graceful shutdown
   */
  close(): Promise<void> {
    return new Promise((resolve) => {
      for (const client of this.clients.values()) {
        client.ws.close();
      }
      this.wss.close(() => {
        console.log('[WS] Signaling server closed');
        resolve();
      });
    });
  }
}
