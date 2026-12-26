import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import packageJson from '../../package.json' with { type: 'json' };
import { createWarmSessionManager, type WarmSessionManager } from './session-manager.js';
import { registerMiterTools } from './tools.js';

const SERVER_INSTRUCTIONS =
  'Miter audits SVG and motion quality across static AST/CSS/path rules and real headless Chrome getBBox() geometry. Pass either a file "path" or inline "svg" to miter_check, miter_fix, and miter_inspect. miter_fix defaults to write: false when path is supplied (preview only). Use miter_inspect to get exact viewBox user-unit bounding boxes when fixing layout collisions or text overflow.';

export function createMiterMcpServer(
  sessionManager: WarmSessionManager = createWarmSessionManager(),
) {
  const server = new McpServer(
    {
      name: 'miter',
      title: 'Miter',
      version: packageJson.version,
      websiteUrl: 'https://github.com/judexlabs/miter',
    },
    {
      instructions: SERVER_INSTRUCTIONS,
    },
  );

  registerMiterTools(server, sessionManager);

  return {
    server,
    close: async () => {
      await Promise.allSettled([server.close(), sessionManager.close()]);
    },
  };
}

export async function runMcpServer(): Promise<number> {
  const sessionManager = createWarmSessionManager();
  const { server, close } = createMiterMcpServer(sessionManager);
  const stdioTransport = new StdioServerTransport();

  let shutdownPromise: Promise<void> | undefined;
  let resolveDone = (): void => {};
  const done = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  const shutdown = (): void => {
    if (shutdownPromise) return;
    shutdownPromise = close().finally(() => {
      resolveDone();
    });
  };

  process.stdin.once('end', shutdown);
  process.stdin.once('close', shutdown);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  await server.connect(stdioTransport);
  await done;
  return 0;
}
