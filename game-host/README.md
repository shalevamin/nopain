# NoPain - Game Host Setup Guide

This guide explains how to set up a Windows machine with an NVIDIA GPU to act as a game host for NoPain cloud gaming.

## Requirements

- **OS**: Windows 10/11 (64-bit)
- **GPU**: NVIDIA GTX 1650+ or RTX series with NVENC support
- **RAM**: 16GB recommended
- **Network**: Wired Ethernet connection (WiFi increases latency)
- **Software**: Latest NVIDIA drivers

## Quick Setup

### 1. Run Optimization Script (Administrator)

```powershell
# Right-click PowerShell -> Run as Administrator
cd C:\path\to\nopain\game-host\scripts
.\optimize-windows.ps1
```

This script:

- Disables Nagle's algorithm (reduces network latency)
- Sets high-performance power plan
- Disables Game Bar and DVR (reduces overhead)
- Enables hardware-accelerated GPU scheduling
- Opens required firewall ports

### 2. Install Sunshine Streaming Server

Download from: https://github.com/LizardByte/Sunshine/releases

Then run:

```powershell
.\setup-sunshine.ps1
```

### 3. Configure Sunshine

1. Open https://localhost:47990 in your browser
2. Create a username and password
3. Go to **Configuration** and verify:
   - Encoder: NVENC
   - FPS: 60
   - Bitrate: 20-50 Mbps (adjust for your network)

### 4. Add Games

In the Sunshine web UI:

- Click **Applications**
- Add your games (Steam, Epic, etc.)
- Launch games through Sunshine for streaming

## Virtual Input Setup

For input to work properly, you have two options:

### Option A: Sunshine Built-in (Recommended)

Sunshine includes virtual gamepad support out of the box:

1. In Sunshine Config, enable **Virtual Gamepad**
2. Mouse and keyboard work automatically

### Option B: ViGEmBus for Advanced Input

For more control or custom input mapping:

1. Install ViGEmBus: https://github.com/ViGEm/ViGEmBus/releases
2. The signaling server will send input commands to ViGEm

## Network Configuration

### Port Forwarding (for remote play)

If hosting outside your local network, forward these ports:

| Port  | Protocol | Purpose            |
| ----- | -------- | ------------------ |
| 8080  | TCP/UDP  | Signaling Server   |
| 47989 | TCP/UDP  | Sunshine Streaming |
| 47990 | TCP      | Sunshine Web UI    |
| 48010 | UDP      | Sunshine RTP       |

### TURN Server (for symmetric NAT)

If clients have trouble connecting, set up a TURN server:

```bash
# Using coturn on a VPS
sudo apt install coturn
# Configure /etc/turnserver.conf
```

Then set environment variables on the signaling server:

```
TURN_URL=turn:your-turn-server.com:3478
TURN_USERNAME=your-username
TURN_CREDENTIAL=your-password
```

## Troubleshooting

### High Latency

1. Use wired Ethernet (both host and client)
2. Run `optimize-windows.ps1` if not already done
3. Set NVIDIA Low Latency Mode to "Ultra"
4. Reduce streaming resolution/bitrate

### Input Lag

1. Enable "Ultra Low Latency Mode" in NVIDIA Control Panel
2. Disable V-Sync in games
3. Use Sunshine's "Frame Queue Max = 1" setting

### Connection Issues

1. Check Windows Firewall (run scripts as Admin)
2. Verify both machines can ping each other
3. Try lowering bitrate for unstable connections

### Games Not Detecting Controller

1. Use ViGEmBus virtual controller
2. Launch game through Sunshine (not directly)
3. Some games require XInput; enable "Virtual Xbox Controller"

## Recommended Settings

| Setting     | Value          |
| ----------- | -------------- |
| Encoder     | NVENC          |
| Preset      | Low Latency    |
| FPS         | 60             |
| Resolution  | 1920x1080      |
| Bitrate     | 20-35 Mbps     |
| Frame Queue | 1              |
| V-Sync      | Off (in games) |

## Support

For issues, check:

- Sunshine Logs: `%USERPROFILE%\.config\sunshine\logs`
- Windows Event Viewer for GPU errors
- NVIDIA Experience for driver updates
