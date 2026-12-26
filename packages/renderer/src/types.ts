export type MountMode = 'standalone' | 'web';

export type ChromeDiscoveryResult =
  | { found: true; executablePath: string; source: string }
  | { found: false; code: 'MTR-ENV-001'; message: string };

export interface BrowserSessionOptions {
  chromePath?: string;
  idleTimeoutMs?: number;
  launchTimeoutMs?: number;
  commandTimeoutMs?: number;
}

export interface BrowserSession {
  readonly userDataDir: string;
  loadSvg(source: string, mountMode: MountMode): Promise<void>;
  evaluate<T>(expression: string): Promise<T>;
  capturePng(width?: number, height?: number): Promise<Buffer>;
  close(): Promise<void>;
}

export interface HarnessDocument {
  mountMode: MountMode;
  url: string;
}
