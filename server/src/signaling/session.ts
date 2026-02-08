/**
 * NoPain Cloud Gaming - Session Manager
 * Manages WebRTC sessions between clients and game hosts
 */

import type { Session, ConnectionState } from '../types/protocol.js';

export class SessionManager {
  private sessions: Map<string, Session> = new Map();
  private clientToSession: Map<string, string> = new Map();
  private hostToSession: Map<string, string> = new Map();
  
  private readonly SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

  constructor() {
    // Cleanup expired sessions periodically
    setInterval(() => this.cleanupExpiredSessions(), 30000);
  }

  /**
   * Create a new session
   */
  createSession(): Session {
    const session: Session = {
      id: this.generateSessionId(),
      clientId: null,
      hostId: null,
      state: 'disconnected',
      createdAt: Date.now(),
      lastActivity: Date.now()
    };
    
    this.sessions.set(session.id, session);
    console.log(`[Session] Created session: ${session.id}`);
    return session;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get session by client or host ID
   */
  getSessionByParticipant(participantId: string): Session | undefined {
    const sessionId = this.clientToSession.get(participantId) 
      || this.hostToSession.get(participantId);
    return sessionId ? this.sessions.get(sessionId) : undefined;
  }

  /**
   * Join a session as client or host
   */
  joinSession(sessionId: string, participantId: string, role: 'client' | 'host'): Session | null {
    const session = this.sessions.get(sessionId);
    if (!session) {
      console.log(`[Session] Session not found: ${sessionId}`);
      return null;
    }

    if (role === 'client') {
      if (session.clientId && session.clientId !== participantId) {
        console.log(`[Session] Session ${sessionId} already has a client`);
        return null;
      }
      session.clientId = participantId;
      this.clientToSession.set(participantId, sessionId);
    } else {
      if (session.hostId && session.hostId !== participantId) {
        console.log(`[Session] Session ${sessionId} already has a host`);
        return null;
      }
      session.hostId = participantId;
      this.hostToSession.set(participantId, sessionId);
    }

    session.lastActivity = Date.now();
    this.updateSessionState(session);
    
    console.log(`[Session] ${role} ${participantId} joined session: ${sessionId}`);
    return session;
  }

  /**
   * Leave a session
   */
  leaveSession(participantId: string): Session | null {
    const session = this.getSessionByParticipant(participantId);
    if (!session) return null;

    if (session.clientId === participantId) {
      session.clientId = null;
      this.clientToSession.delete(participantId);
    } else if (session.hostId === participantId) {
      session.hostId = null;
      this.hostToSession.delete(participantId);
    }

    session.lastActivity = Date.now();
    this.updateSessionState(session);
    
    console.log(`[Session] Participant ${participantId} left session: ${session.id}`);

    // Delete session if empty
    if (!session.clientId && !session.hostId) {
      this.sessions.delete(session.id);
      console.log(`[Session] Deleted empty session: ${session.id}`);
    }

    return session;
  }

  /**
   * Update activity timestamp
   */
  touchSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActivity = Date.now();
    }
  }

  /**
   * Update session state based on participants
   */
  private updateSessionState(session: Session): void {
    let newState: ConnectionState;

    if (!session.clientId && !session.hostId) {
      newState = 'disconnected';
    } else if (session.clientId && !session.hostId) {
      newState = 'waiting_host';
    } else if (!session.clientId && session.hostId) {
      newState = 'waiting_host'; // Waiting for client, but use same state
    } else {
      newState = 'connected';
    }

    if (session.state !== newState) {
      console.log(`[Session] ${session.id} state changed: ${session.state} -> ${newState}`);
      session.state = newState;
    }
  }

  /**
   * Set session to streaming state
   */
  setStreaming(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session && session.state === 'connected') {
      session.state = 'streaming';
      session.lastActivity = Date.now();
      console.log(`[Session] ${sessionId} is now streaming`);
    }
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Clean up expired sessions
   */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions) {
      if (now - session.lastActivity > this.SESSION_TIMEOUT) {
        // Clean up participant mappings
        if (session.clientId) {
          this.clientToSession.delete(session.clientId);
        }
        if (session.hostId) {
          this.hostToSession.delete(session.hostId);
        }
        this.sessions.delete(id);
        console.log(`[Session] Expired session removed: ${id}`);
      }
    }
  }

  /**
   * Get all active sessions (for debugging)
   */
  getAllSessions(): Session[] {
    return Array.from(this.sessions.values());
  }
}
