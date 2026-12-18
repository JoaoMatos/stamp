import { createServer, type Server } from "node:net";
import { afterEach, expect, test } from "vitest";
import { findFreePort } from "../scripts/lib/ports";

let server: Server | undefined;

afterEach(async () => {
  await new Promise((resolve) => (server === undefined ? resolve(undefined) : server.close(resolve)));
  server = undefined;
});

/** Take a port the way another app would, and return its number. */
async function occupy(host: string | undefined): Promise<number> {
  const listening = createServer();
  server = listening;
  await new Promise<void>((resolve) => listening.listen({ port: 0, host }, resolve));
  const address = listening.address();
  if (address === null || typeof address === "string") throw new Error("The test server has no port");
  return address.port;
}

// Another dev server usually listens on all addresses; a database published
// by Docker listens on one. Both must count as taken.
test.each([
  ["all addresses", undefined],
  ["all IPv4 addresses", "0.0.0.0"],
  ["the loopback address", "127.0.0.1"],
])("a port in use on %s is not offered", async (_label, host) => {
  const taken = await occupy(host);
  const offered = await findFreePort(taken);
  expect(offered).toBeDefined();
  expect(offered).not.toBe(taken);
});

test("a free port is offered as it is", async () => {
  const port = await occupy("127.0.0.1");
  await new Promise((resolve) => server?.close(resolve));
  server = undefined;
  expect(await findFreePort(port)).toBe(port);
});
