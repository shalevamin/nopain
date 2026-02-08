/**
 * NoPain Cloud Gaming - Input Encoder
 * Efficient serialization of input events for low-latency transmission
 */

import type {
  InputEvent,
  MouseMoveEvent,
  MouseButtonEvent,
  MouseWheelEvent,
  KeyEvent,
  GamepadStateEvent
} from '../types/protocol';

/**
 * Binary encoder for input events
 * Uses a compact binary format to minimize latency
 */
export class InputEncoder {
  private buffer: ArrayBuffer;
  private view: DataView;
  private offset: number = 0;

  constructor(bufferSize: number = 256) {
    this.buffer = new ArrayBuffer(bufferSize);
    this.view = new DataView(this.buffer);
  }

  /**
   * Encode an input event to binary
   */
  encode(event: InputEvent): ArrayBuffer {
    this.offset = 0;

    // Event type (1 byte)
    const typeMap: Record<InputEvent['type'], number> = {
      'mouse_move': 1,
      'mouse_button': 2,
      'mouse_wheel': 3,
      'key_down': 4,
      'key_up': 5,
      'gamepad_state': 6
    };
    this.view.setUint8(this.offset++, typeMap[event.type]);

    // Timestamp (4 bytes, relative to page load)
    this.view.setUint32(this.offset, event.timestamp, true);
    this.offset += 4;

    // Type-specific data
    switch (event.type) {
      case 'mouse_move':
        this.encodeMouseMove(event);
        break;
      case 'mouse_button':
        this.encodeMouseButton(event);
        break;
      case 'mouse_wheel':
        this.encodeMouseWheel(event);
        break;
      case 'key_down':
      case 'key_up':
        this.encodeKey(event);
        break;
      case 'gamepad_state':
        this.encodeGamepad(event);
        break;
    }

    return this.buffer.slice(0, this.offset);
  }

  private encodeMouseMove(event: MouseMoveEvent): void {
    // Delta X and Y as 16-bit signed integers
    this.view.setInt16(this.offset, Math.round(event.dx), true);
    this.offset += 2;
    this.view.setInt16(this.offset, Math.round(event.dy), true);
    this.offset += 2;
  }

  private encodeMouseButton(event: MouseButtonEvent): void {
    // Button (3 bits) + pressed (1 bit) packed into 1 byte
    const packed = (event.button & 0x07) | (event.pressed ? 0x08 : 0);
    this.view.setUint8(this.offset++, packed);
  }

  private encodeMouseWheel(event: MouseWheelEvent): void {
    // Delta X and Y as 16-bit signed integers
    this.view.setInt16(this.offset, Math.round(event.deltaX), true);
    this.offset += 2;
    this.view.setInt16(this.offset, Math.round(event.deltaY), true);
    this.offset += 2;
  }

  private encodeKey(event: KeyEvent): void {
    // Key code as string (length prefix + UTF-8)
    const encoder = new TextEncoder();
    const codeBytes = encoder.encode(event.code);
    this.view.setUint8(this.offset++, codeBytes.length);
    new Uint8Array(this.buffer, this.offset, codeBytes.length).set(codeBytes);
    this.offset += codeBytes.length;

    // Modifiers packed into 1 byte
    const modifiers = 
      (event.modifiers.ctrl ? 0x01 : 0) |
      (event.modifiers.alt ? 0x02 : 0) |
      (event.modifiers.shift ? 0x04 : 0) |
      (event.modifiers.meta ? 0x08 : 0);
    this.view.setUint8(this.offset++, modifiers);
  }

  private encodeGamepad(event: GamepadStateEvent): void {
    // Gamepad index (1 byte)
    this.view.setUint8(this.offset++, event.index);

    // Connected flag (1 byte)
    this.view.setUint8(this.offset++, event.connected ? 1 : 0);

    // Button count and values (1 byte for count + 1 byte per button)
    this.view.setUint8(this.offset++, event.buttons.length);
    for (const button of event.buttons) {
      // Button value as 8-bit (0-255 for analog)
      this.view.setUint8(this.offset++, Math.round(button * 255));
    }

    // Axes count and values (1 byte for count + 2 bytes per axis)
    this.view.setUint8(this.offset++, event.axes.length);
    for (const axis of event.axes) {
      // Axis value as 16-bit signed (-32768 to 32767)
      this.view.setInt16(this.offset, Math.round(axis * 32767), true);
      this.offset += 2;
    }
  }
}

/**
 * Batch multiple input events for efficient transmission
 */
export class InputBatcher {
  private events: InputEvent[] = [];
  private encoder: InputEncoder = new InputEncoder(1024);
  private flushCallback: ((data: ArrayBuffer) => void) | null = null;
  private flushInterval: number = 4; // 4ms = 250Hz update rate
  private timer: number | null = null;

  /**
   * Add an event to the batch
   */
  add(event: InputEvent): void {
    this.events.push(event);

    // Start flush timer if not running
    if (this.timer === null && this.flushCallback) {
      this.timer = window.setTimeout(() => this.flush(), this.flushInterval);
    }
  }

  /**
   * Set callback for when batch is flushed
   */
  onFlush(callback: (data: ArrayBuffer) => void): void {
    this.flushCallback = callback;
  }

  /**
   * Flush all pending events
   */
  flush(): void {
    this.timer = null;

    if (this.events.length === 0) return;

    // Combine all events into a single buffer
    const buffers: ArrayBuffer[] = [];
    let totalSize = 0;

    for (const event of this.events) {
      const encoded = this.encoder.encode(event);
      buffers.push(encoded);
      totalSize += encoded.byteLength;
    }

    // Create combined buffer with event count prefix
    const combined = new ArrayBuffer(2 + totalSize);
    const view = new DataView(combined);
    view.setUint16(0, this.events.length, true);

    let offset = 2;
    for (const buf of buffers) {
      new Uint8Array(combined, offset, buf.byteLength).set(new Uint8Array(buf));
      offset += buf.byteLength;
    }

    this.events = [];

    if (this.flushCallback) {
      this.flushCallback(combined);
    }
  }

  /**
   * Stop batching
   */
  stop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.events = [];
  }
}
