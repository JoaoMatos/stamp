import { createServer } from "node:net";

function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
}

/** The first free port at or after `preferred`, or `undefined` when 200 in a row are taken. */
export async function findFreePort(preferred: number): Promise<number | undefined> {
  for (let port = preferred; port < preferred + 200; port += 1) {
    if (await isPortFree(port)) return port;
  }
  return undefined;
}
