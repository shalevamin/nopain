# NoPain - Cloud Gaming Platform

A high-performance browser-based cloud gaming platform for streaming games from a remote GPU server with ultra-low latency.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![React](https://img.shields.io/badge/react-18-blue.svg)

## Features

- 🎮 **WebRTC Video Streaming** - Sub-50ms latency video delivery
- 🖱️ **Raw Input Capture** - Pointer Lock API for FPS-style mouse control
- 🎮 **Gamepad Support** - Full controller support via Gamepad API
- 📊 **Adaptive Bitrate** - Automatic quality adjustment based on network
- 🔒 **Secure Signaling** - WebSocket-based connection management
- ⚡ **NVENC Encoding** - Hardware-accelerated H.264 encoding

## Architecture

```
┌─────────────────┐     WebSocket     ┌──────────────────┐
│  Browser Client │◄──────────────────►│ Signaling Server │
│  (React + TS)   │                    │    (Node.js)     │
└────────┬────────┘                    └────────┬─────────┘
         │                                      │
         │  WebRTC (Video/Audio + DataChannel)  │
         │                                      │
         └──────────────────┬───────────────────┘
                            │
                   ┌────────▼────────┐
                   │   Game Host     │
                   │ (Windows + GPU) │
                   │   + Sunshine    │
                   └─────────────────┘
```

## Quick Start

### 1. Install Dependencies

```bash
# Client
cd client
npm install

# Server
cd ../server
npm install
```

### 2. Start the Signaling Server

```bash
cd server
npm run dev
# Server runs on ws://localhost:8080
```

### 3. Start the Client

```bash
cd client
npm run dev
# Client runs on http://localhost:5173
```

### 4. Set Up Game Host

On your Windows machine with NVIDIA GPU:

1. Run `game-host/scripts/optimize-windows.ps1` as Administrator
2. Install [Sunshine](https://github.com/LizardByte/Sunshine/releases)
3. Run `game-host/scripts/setup-sunshine.ps1`
4. Configure Sunshine via https://localhost:47990

### 5. Connect!

1. Open client in browser
2. Click "Create New Session"
3. Share session code with game host
4. Host connects via Sunshine

## Project Structure

```
nopain/
├── client/                 # React + TypeScript frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── hooks/          # React hooks (WebRTC, input)
│   │   ├── services/       # Signaling, input encoding
│   │   └── types/          # TypeScript definitions
│   └── ...
├── server/                 # Node.js signaling server
│   └── src/
│       ├── signaling/      # WebSocket handling
│       └── stun/           # ICE server config
├── game-host/              # Windows host setup
│   ├── scripts/            # PowerShell scripts
│   └── virtual-input/      # Input driver docs
└── shared/                 # Shared protocol types
```

## Configuration

### Client

Create `.env` file in `/client`:

```env
VITE_SERVER_URL=ws://localhost:8080
```

### Server

Environment variables:

```env
PORT=8080
TURN_URL=turn:your-turn-server.com:3478
TURN_USERNAME=username
TURN_CREDENTIAL=password
```

## Development

```bash
# Run both client and server (from root)
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Limitations

- **Anti-Cheat Games**: Games with kernel-level anti-cheat (EasyAntiCheat, Vanguard, etc.) will not work without publisher whitelisting
- **Network**: Best experience on wired connections; high-latency networks may cause stuttering
- **Browser**: Requires Chrome/Edge/Firefox with WebRTC support

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting PRs.

## License

MIT License - see [LICENSE](LICENSE) for details.
