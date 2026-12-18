import { Client } from "pg";
import { testDatabaseUrl } from "./env";

/** Run one query against the test database. For arranging and checking state in tests. */
export async function queryTestDatabase(text: string, values: readonly unknown[] = []): Promise<unknown[]> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    const result = await client.query(text, [...values]);
    return result.rows;
  } finally {
    await client.end();
  }
}
