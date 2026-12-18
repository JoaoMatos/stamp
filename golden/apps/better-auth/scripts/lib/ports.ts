import { createServer } from "node:net";

/**
 * A server can listen on one address or on all of them, and on macOS a bind
 * to one does not fail just because the other is taken. So a port counts as
 * free only when every one of these binds succeeds. `undefined` is the
 * default of Node.js and Next.js: all addresses, IPv6 and IPv4.
 */
const HOSTS = [undefined, "0.0.0.0", "127.0.0.1"] as const;

function canListen(port: number, host: string | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen({ port, host }, () => server.close(() => resolve(true)));
  });
}

async function isPortFree(port: number): Promise<boolean> {
  for (const host of HOSTS) {
    if (!(await canListen(port, host))) return false;
  }
  return true;
}

/** The first free port at or after `preferred`, or `undefined` when 200 in a row are taken. */
export async function findFreePort(preferred: number): Promise<number | undefined> {
  for (let port = preferred; port < preferred + 200; port += 1) {
    if (await isPortFree(port)) return port;
  }
  return undefined;
}
