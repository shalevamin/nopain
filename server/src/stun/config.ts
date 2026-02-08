/**
 * NoPain Cloud Gaming - STUN/TURN Configuration
 * ICE server configuration for NAT traversal
 */

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/**
 * Default STUN servers (free, public)
 * These help with NAT traversal but don't relay traffic
 */
export const DEFAULT_STUN_SERVERS: IceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
];

/**
 * Get ICE server configuration
 * In production, you'd add TURN servers here for symmetric NAT scenarios
 */
export function getIceServers(): IceServer[] {
  const servers: IceServer[] = [...DEFAULT_STUN_SERVERS];

  // Add TURN server if configured via environment
  const turnUrl = process.env.TURN_URL;
  const turnUsername = process.env.TURN_USERNAME;
  const turnCredential = process.env.TURN_CREDENTIAL;

  if (turnUrl && turnUsername && turnCredential) {
    servers.push({
      urls: turnUrl,
      username: turnUsername,
      credential: turnCredential
    });
    console.log('[STUN] TURN server configured');
  } else {
    console.log('[STUN] No TURN server configured (STUN only)');
  }

  return servers;
}

/**
 * RTCConfiguration to send to clients
 */
export function getRTCConfiguration() {
  return {
    iceServers: getIceServers(),
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle' as const,
    rtcpMuxPolicy: 'require' as const
  };
}
