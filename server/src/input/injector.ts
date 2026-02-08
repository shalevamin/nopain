/**
 * NoPain Cloud Gaming - macOS Input Injection Server
 * Receives input events from the browser and executes them on the system using cliclick
 */

import { WebSocketServer, WebSocket } from 'ws';
import { exec, execSync } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const PORT = 8081;

// Track mouse position (cliclick needs absolute positions)
let mouseX = 960;
let mouseY = 540;

// Key mapping from browser key codes to cliclick key names
const keyMap: Record<string, string> = {
  'KeyA': 'a', 'KeyB': 'b', 'KeyC': 'c', 'KeyD': 'd', 'KeyE': 'e',
  'KeyF': 'f', 'KeyG': 'g', 'KeyH': 'h', 'KeyI': 'i', 'KeyJ': 'j',
  'KeyK': 'k', 'KeyL': 'l', 'KeyM': 'm', 'KeyN': 'n', 'KeyO': 'o',
  'KeyP': 'p', 'KeyQ': 'q', 'KeyR': 'r', 'KeyS': 's', 'KeyT': 't',
  'KeyU': 'u', 'KeyV': 'v', 'KeyW': 'w', 'KeyX': 'x', 'KeyY': 'y',
  'KeyZ': 'z',
  'Digit0': '0', 'Digit1': '1', 'Digit2': '2', 'Digit3': '3', 'Digit4': '4',
  'Digit5': '5', 'Digit6': '6', 'Digit7': '7', 'Digit8': '8', 'Digit9': '9',
  'Space': 'space', 'Enter': 'return', 'Escape': 'esc',
  'ArrowUp': 'arrow-up', 'ArrowDown': 'arrow-down', 
  'ArrowLeft': 'arrow-left', 'ArrowRight': 'arrow-right',
  'Backspace': 'delete', 'Tab': 'tab',
  'ShiftLeft': 'shift', 'ShiftRight': 'shift',
  'ControlLeft': 'ctrl', 'ControlRight': 'ctrl',
  'AltLeft': 'alt', 'AltRight': 'alt',
  'MetaLeft': 'cmd', 'MetaRight': 'cmd',
};

// Get screen size
function getScreenSize(): { width: number; height: number } {
  try {
    const output = execSync(
      `osascript -e 'tell application "Finder" to get bounds of window of desktop'`
    ).toString().trim();
    const parts = output.split(', ');
    return { width: parseInt(parts[2]), height: parseInt(parts[3]) };
  } catch {
    return { width: 1920, height: 1080 };
  }
}

const screenSize = getScreenSize();
mouseX = Math.floor(screenSize.width / 2);
mouseY = Math.floor(screenSize.height / 2);

console.log(`Screen size: ${screenSize.width}x${screenSize.height}`);
console.log(`Initial mouse position: (${mouseX}, ${mouseY})`);

// Input event types
interface MouseMoveEvent {
  type: 'mouse_move';
  dx: number;
  dy: number;
}

interface MousePositionEvent {
  type: 'mouse_position';
  x: number; // Normalized 0-1
  y: number; // Normalized 0-1
}

interface MouseClickEvent {
  type: 'mouse_click';
  button: number; // 0=left, 1=middle, 2=right
  pressed: boolean;
}

interface KeyEvent {
  type: 'key';
  code: string;
  pressed: boolean;
}

type InputEvent = MouseMoveEvent | MousePositionEvent | MouseClickEvent | KeyEvent;

// Execute mouse movement (delta)
async function moveMouse(dx: number, dy: number): Promise<void> {
  mouseX = Math.max(0, Math.min(screenSize.width, mouseX + dx));
  mouseY = Math.max(0, Math.min(screenSize.height, mouseY + dy));
  
  try {
    await execAsync(`cliclick m:${Math.round(mouseX)},${Math.round(mouseY)}`);
  } catch (error) {
    console.error('Mouse move failed:', error);
  }
}

// Execute mouse position (absolute from normalized 0-1)
async function setMousePosition(normX: number, normY: number): Promise<void> {
  mouseX = Math.max(0, Math.min(screenSize.width, normX * screenSize.width));
  mouseY = Math.max(0, Math.min(screenSize.height, normY * screenSize.height));
  
  try {
    await execAsync(`cliclick m:${Math.round(mouseX)},${Math.round(mouseY)}`);
  } catch (error) {
    console.error('Mouse position failed:', error);
  }
}

// Execute mouse click
async function mouseClick(button: number, pressed: boolean): Promise<void> {
  const buttonMap: Record<number, string> = {
    0: pressed ? 'dd' : 'du', // left: down/up
    2: pressed ? 'kd:ctrl dd' : 'du ku:ctrl', // right click (ctrl+click on Mac)
  };
  
  const cmd = buttonMap[button];
  if (!cmd) return;
  
  try {
    await execAsync(`cliclick ${cmd}:${Math.round(mouseX)},${Math.round(mouseY)}`);
  } catch (error) {
    console.error('Mouse click failed:', error);
  }
}

// Execute keyboard input
async function keyPress(code: string, pressed: boolean): Promise<void> {
  const key = keyMap[code];
  if (!key) {
    console.log(`Unknown key: ${code}`);
    return;
  }
  
  const cmd = pressed ? 'kd' : 'ku'; // key down / key up
  
  try {
    await execAsync(`cliclick ${cmd}:${key}`);
  } catch (error) {
    console.error('Key press failed:', error);
  }
}

// Process input event
async function processInput(event: InputEvent): Promise<void> {
  switch (event.type) {
    case 'mouse_move':
      await moveMouse(event.dx, event.dy);
      break;
    case 'mouse_position':
      await setMousePosition(event.x, event.y);
      break;
    case 'mouse_click':
      await mouseClick(event.button, event.pressed);
      break;
    case 'key':
      await keyPress(event.code, event.pressed);
      break;
  }
}

// Create WebSocket server
const wss = new WebSocketServer({ port: PORT });

console.log(`\n🎮 NoPain Input Injection Server`);
console.log(`================================`);
console.log(`Listening on ws://localhost:${PORT}`);
console.log(`\nReady to receive input from browser!`);
console.log(`\n⚠️  Make sure to grant Accessibility permissions:`);
console.log(`   System Preferences → Security & Privacy → Privacy → Accessibility`);
console.log(`   Add Terminal or your terminal app\n`);

wss.on('connection', (ws: WebSocket) => {
  console.log('✅ Browser connected');
  
  // Send screen size to browser
  ws.send(JSON.stringify({
    type: 'screen_info',
    width: screenSize.width,
    height: screenSize.height
  }));
  
  ws.on('message', async (data: Buffer) => {
    try {
      const event = JSON.parse(data.toString()) as InputEvent;
      await processInput(event);
    } catch (error) {
      console.error('Failed to process input:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('❌ Browser disconnected');
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  wss.close();
  process.exit(0);
});
