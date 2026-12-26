import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type FakeChromeMode =
  | 'exit-before-devtools'
  | 'drain-stderr'
  | 'drop-on-navigate'
  | 'stall-on-navigate'
  | 'fail-screenshot'
  | 'fail-screenshot-and-clear';

export interface FakeChromeFixture {
  executablePath: string;
  cleanup: () => void;
}

const FAKE_CHROME_SOURCE = `#!/usr/bin/env node
const crypto = require('node:crypto');
const http = require('node:http');

const mode = process.env.MITER_FAKE_CHROME_MODE || 'drain-stderr';
const recorded = [];
let stderrDone = false;
let stderrPromise = Promise.resolve();

function startStderrFlood() {
  const chunk = Buffer.alloc(16 * 1024, 'e');
  let remaining = 16;
  stderrPromise = new Promise((resolve) => {
    const writeNext = () => {
      if (remaining === 0) {
        stderrDone = true;
        resolve();
        return;
      }
      remaining -= 1;
      process.stderr.write(chunk, writeNext);
    };
    writeNext();
  });
}

function sendFrame(socket, payload, opcode = 0x1) {
  const body = Buffer.from(payload, 'utf8');
  let header;
  if (body.length < 126) {
    header = Buffer.from([0x80 | opcode, body.length]);
  } else {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(body.length, 2);
  }
  socket.write(Buffer.concat([header, body]));
}

function sendJson(socket, obj) {
  sendFrame(socket, JSON.stringify(obj));
}

function decodeFrames(buffer) {
  const messages = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const opcode = buffer[offset] & 0x0f;
    const masked = (buffer[offset + 1] & 0x80) !== 0;
    let length = buffer[offset + 1] & 0x7f;
    let cursor = offset + 2;
    if (length === 126) {
      if (cursor + 2 > buffer.length) break;
      length = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (length === 127) {
      if (cursor + 8 > buffer.length) break;
      length = Number(buffer.readBigUInt64BE(cursor));
      cursor += 8;
    }
    const maskBytes = masked ? 4 : 0;
    if (cursor + maskBytes + length > buffer.length) break;
    let payload = buffer.subarray(cursor + maskBytes, cursor + maskBytes + length);
    if (masked) {
      const mask = buffer.subarray(cursor, cursor + 4);
      const unmasked = Buffer.alloc(length);
      for (let i = 0; i < length; i += 1) {
        unmasked[i] = payload[i] ^ mask[i % 4];
      }
      payload = unmasked;
    }
    offset = cursor + maskBytes + length;
    messages.push({ opcode, text: payload.toString('utf8') });
  }
  return { messages, rest: buffer.subarray(offset) };
}

function handleCommand(socket, msg) {
  const { id, method, params, sessionId } = msg;
  if (sessionId) {
    recorded.push(method);
  }
  if (method === 'Target.createTarget') {
    sendJson(socket, { id, result: { targetId: 'fake-target' } });
    return;
  }
  if (method === 'Target.attachToTarget') {
    sendJson(socket, { id, result: { sessionId: 'fake-session' } });
    return;
  }
  if (
    method === 'Page.enable' ||
    method === 'Runtime.enable' ||
    method === 'Network.enable' ||
    method === 'Network.setBlockedURLs'
  ) {
    sendJson(socket, { id, sessionId, result: {} });
    return;
  }
  if (method === 'Page.navigate') {
    sendJson(socket, { id, sessionId, result: {} });
    if (mode === 'drop-on-navigate') {
      socket.destroy();
      return;
    }
    if (mode === 'stall-on-navigate') {
      return;
    }
    sendJson(socket, { method: 'Page.loadEventFired', sessionId, params: {} });
    return;
  }
  if (method === 'Runtime.evaluate') {
    const expr = params && params.expression;
    if (expr === '__methods') {
      sendJson(socket, { id, sessionId, result: { result: { value: recorded } } });
      return;
    }
    if (expr === '__stderr_done') {
      void stderrPromise.then(() => {
        sendJson(socket, { id, sessionId, result: { result: { value: stderrDone } } });
      });
      return;
    }
    sendJson(socket, {
      id,
      sessionId,
      result: { result: { value: { width: 800, height: 600 } } },
    });
    return;
  }
  if (method === 'Emulation.setDeviceMetricsOverride') {
    sendJson(socket, { id, sessionId, result: {} });
    return;
  }
  if (method === 'Emulation.clearDeviceMetricsOverride') {
    if (mode === 'fail-screenshot-and-clear') {
      sendJson(socket, {
        id,
        sessionId,
        error: { code: -32000, message: 'clear override boom' },
      });
      return;
    }
    sendJson(socket, { id, sessionId, result: {} });
    return;
  }
  if (method === 'Page.captureScreenshot') {
    if (mode === 'fail-screenshot' || mode === 'fail-screenshot-and-clear') {
      sendJson(socket, {
        id,
        sessionId,
        error: { code: -32000, message: 'screenshot boom' },
      });
      return;
    }
    sendJson(socket, { id, sessionId, result: { data: '' } });
    return;
  }
  if (method === 'Browser.close') {
    sendJson(socket, { id, result: {} });
    socket.end();
    server.close(() => process.exit(0));
    return;
  }
  sendJson(socket, { id, sessionId, result: {} });
}

const server = http.createServer();
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  const accept = crypto
    .createHash('sha1')
    .update(String(key) + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\\r\\n' +
      'Upgrade: websocket\\r\\n' +
      'Connection: Upgrade\\r\\n' +
      'Sec-WebSocket-Accept: ' +
      accept +
      '\\r\\n\\r\\n',
  );

  let buffer = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    const decoded = decodeFrames(buffer);
    buffer = decoded.rest;
    for (const frame of decoded.messages) {
      if (frame.opcode === 0x8) {
        socket.end();
        return;
      }
      if (frame.opcode === 0x1) {
        handleCommand(socket, JSON.parse(frame.text));
      }
    }
  });
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});

if (mode === 'exit-before-devtools') {
  process.stderr.write('simulated early startup failure\\n');
  process.exit(1);
}

server.listen(0, '127.0.0.1', () => {
  const addr = server.address();
  process.stderr.write(
    'DevTools listening on ws://127.0.0.1:' + addr.port + '/devtools/browser/fake\\n',
  );
  if (mode === 'drain-stderr') {
    startStderrFlood();
  }
});
`;

export function createFakeChromeFixture(): FakeChromeFixture {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-fake-chrome-'));
  const executablePath = path.join(dir, 'fake-chrome');
  fs.writeFileSync(executablePath, FAKE_CHROME_SOURCE, 'utf8');
  fs.chmodSync(executablePath, 0o755);
  return {
    executablePath,
    cleanup: () => {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
