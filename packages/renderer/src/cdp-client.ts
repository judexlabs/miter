interface PendingCommand {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  sessionId?: string;
  result?: unknown;
  error?: { code?: number; message?: string };
}

type CdpEventListener = (params: Record<string, unknown>, sessionId?: string) => void;
type CdpDisconnectListener = (error: Error) => void;

const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;

export class CdpError extends Error {
  readonly code: number;
  readonly method: string;

  constructor(method: string, code: number, message: string) {
    super(`CDP ${method} failed (${code}): ${message}`);
    this.name = 'CdpError';
    this.code = code;
    this.method = method;
  }
}

function decodeMessageData(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8');
  }
  return String(data);
}

export class CdpClient {
  private readonly socket: WebSocket;
  private readonly defaultTimeoutMs: number;
  private readonly pending = new Map<number, PendingCommand>();
  private readonly listeners = new Map<string, Set<CdpEventListener>>();
  private readonly disconnectListeners = new Set<CdpDisconnectListener>();
  private nextId = 1;
  private closed = false;
  private closeError: Error | undefined;

  private constructor(socket: WebSocket, defaultTimeoutMs: number) {
    this.socket = socket;
    this.defaultTimeoutMs = defaultTimeoutMs;
    socket.addEventListener('message', (event) => {
      this.handleMessage(event.data);
    });
    socket.addEventListener('close', () => {
      this.handleDisconnect(new Error('CDP WebSocket connection closed'));
    });
    socket.addEventListener('error', () => {
      this.handleDisconnect(new Error('CDP WebSocket connection error'));
    });
  }

  static connect(wsUrl: string, defaultTimeoutMs = DEFAULT_COMMAND_TIMEOUT_MS): Promise<CdpClient> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(wsUrl);
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.close();
        reject(new Error(`Timed out connecting to CDP WebSocket after ${defaultTimeoutMs}ms`));
      }, defaultTimeoutMs);

      const onOpen = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.removeEventListener('error', onError);
        socket.removeEventListener('close', onClose);
        resolve(new CdpClient(socket, defaultTimeoutMs));
      };

      const onError = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('close', onClose);
        reject(new Error('Failed to connect to CDP WebSocket'));
      };

      const onClose = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('error', onError);
        reject(new Error('CDP WebSocket closed before opening'));
      };

      socket.addEventListener('open', onOpen, { once: true });
      socket.addEventListener('error', onError, { once: true });
      socket.addEventListener('close', onClose, { once: true });
    });
  }

  send<TResult = Record<string, unknown>>(
    method: string,
    params?: Record<string, unknown>,
    sessionId?: string,
    timeoutMs = this.defaultTimeoutMs,
  ): Promise<TResult> {
    if (this.closed) {
      return Promise.reject(new Error(`Cannot send ${method}: CDP client is closed`));
    }
    const id = this.nextId;
    this.nextId += 1;
    const payload: Record<string, unknown> = { id, method };
    if (params !== undefined) payload.params = params;
    if (sessionId !== undefined) payload.sessionId = sessionId;

    return new Promise<TResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(id, {
        method,
        timer,
        resolve: (value) => {
          resolve(value as TResult);
        },
        reject,
      });

      try {
        this.socket.send(JSON.stringify(payload));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  on(method: string, listener: CdpEventListener): () => void {
    let set = this.listeners.get(method);
    if (!set) {
      set = new Set();
      this.listeners.set(method, set);
    }
    set.add(listener);
    return () => {
      const current = this.listeners.get(method);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(method);
      }
    };
  }

  onDisconnect(listener: CdpDisconnectListener): () => void {
    if (this.closed) {
      listener(this.closeError ?? new Error('CDP client closed'));
      return () => {};
    }
    this.disconnectListeners.add(listener);
    return () => {
      this.disconnectListeners.delete(listener);
    };
  }

  close(): Promise<void> {
    if (this.closed) return Promise.resolve();
    this.handleDisconnect(new Error('CDP client closed'));
    return new Promise((resolve) => {
      if (this.socket.readyState === WebSocket.CLOSED) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        resolve();
      }, 1000);
      timer.unref();
      this.socket.addEventListener(
        'close',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      try {
        this.socket.close();
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }

  private handleMessage(rawData: unknown): void {
    let parsed: CdpMessage;
    try {
      parsed = JSON.parse(decodeMessageData(rawData)) as CdpMessage;
    } catch {
      return;
    }

    if (typeof parsed.id === 'number') {
      const entry = this.pending.get(parsed.id);
      if (!entry) return;
      this.pending.delete(parsed.id);
      clearTimeout(entry.timer);
      if (parsed.error) {
        entry.reject(
          new CdpError(entry.method, parsed.error.code ?? -1, parsed.error.message ?? 'Unknown'),
        );
      } else {
        entry.resolve(parsed.result ?? {});
      }
      return;
    }

    if (typeof parsed.method === 'string') {
      const set = this.listeners.get(parsed.method);
      if (!set) return;
      const params = parsed.params ?? {};
      for (const listener of set) {
        listener(params, parsed.sessionId);
      }
    }
  }

  private handleDisconnect(error: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeError = error;
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    this.pending.clear();
    this.listeners.clear();
    for (const listener of this.disconnectListeners) {
      listener(error);
    }
    this.disconnectListeners.clear();
  }
}
