import { seedCatalog } from "../../scripts/lib/seed.ts";
import { testDatabaseUrl } from "./env";
import { prepareTestDatabase } from "./test-database";

export default async function globalSetup(): Promise<void> {
  await prepareTestDatabase();
  await seedCatalog(testDatabaseUrl());
}
