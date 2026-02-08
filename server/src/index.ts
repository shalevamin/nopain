/**
 * NoPain Cloud Gaming - Signaling Server Entry Point
 */

import { SignalingServer } from './signaling/websocket.js';

const PORT = parseInt(process.env.PORT || '8080', 10);

const server = new SignalingServer(PORT);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n[Server] Shutting down...');
  await server.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n[Server] Shutting down...');
  await server.close();
  process.exit(0);
});

console.log(`[Server] NoPain signaling server running on ws://localhost:${PORT}`);
