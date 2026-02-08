# Virtual Input Driver Guide

This document explains options for simulating input on the game host.

## Overview

NoPain needs to translate browser input events (keyboard, mouse, gamepad) into Windows input that games can recognize. There are several approaches:

## Option 1: Sunshine Built-in (Easiest)

Sunshine includes mouse, keyboard, and virtual gamepad support out of the box. This is the recommended approach.

**Pros:**

- No additional software required
- Works with most games
- Supports virtual Xbox controller

**Cons:**

- Limited customization
- Some anti-cheat may detect it

**Setup:**

1. Install Sunshine
2. Enable "Virtual Gamepad" in settings
3. Input works automatically

## Option 2: ViGEmBus (Best Compatibility)

ViGEmBus is a Windows driver that emulates game controllers at the driver level.

**Download:** https://github.com/ViGEm/ViGEmBus/releases

**Pros:**

- Excellent game compatibility
- Supports Xbox 360, Xbox One, and DualShock 4 emulation
- Low-level driver integration

**Cons:**

- Requires driver installation
- May trigger some anti-cheat

**Integration:**

```javascript
// Server-side: Use ViGEmClient npm package or native addon
const ViGEmClient = require('vigemclient');

const client = new ViGEmClient();
client.connect();

const controller = client.createX360Controller();
controller.connect();

// Update controller state from browser input
controller.update({
  buttons: [...],
  axes: [...]
});
```

## Option 3: SendInput API (Direct, but may be blocked)

Windows SendInput API can simulate keyboard and mouse input.

**Pros:**

- No additional software
- Works for basic input

**Cons:**

- Many games block SendInput
- Not suitable for most games with anti-cheat

**Example (Node.js with ffi-napi):**

```javascript
const ffi = require("ffi-napi");
const ref = require("ref-napi");

// ... SendInput implementation
```

## Option 4: Interception Driver (Advanced)

Low-level keyboard/mouse driver that intercepts hardware input.

**Download:** https://github.com/oblitum/Interception

**Pros:**

- Hardware-level input simulation
- Bypasses most game input filtering

**Cons:**

- Complex setup
- Kernel driver (security considerations)
- May conflict with anti-cheat

## Recommendation

For NoPain, we recommend:

1. **Start with Sunshine's built-in input** - It works for most games
2. **Add ViGEmBus** for controller emulation if needed
3. **Test your specific games** - Some may require specific configurations

## Anti-Cheat Considerations

> ⚠️ **Important**: Most modern anti-cheat systems (EasyAntiCheat, BattlEye, Vanguard) will detect and potentially ban accounts using virtual input on virtualized systems.

For games with aggressive anti-cheat:

- They typically only work on whitelisted cloud gaming services
- Contact the game publisher about cloud gaming support
- Use for single-player or games without anti-cheat

## Implementation in NoPain

The server receives input events via WebSocket/DataChannel and needs to:

1. Parse the binary input format
2. Convert to appropriate Windows input calls
3. Send to Sunshine or ViGEmBus

See `server/src/input/` for the implementation.
