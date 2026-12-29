
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

let rulesTesting, databaseSdk, storageSdk, env;
try {
  rulesTesting = await import("@firebase/rules-unit-testing");
  databaseSdk = await import("firebase/database");
  storageSdk = await import("firebase/storage");
} catch {
  // The standard unit suite can run without optional emulator tooling installed.
}
if (!rulesTesting || !databaseSdk) {
  test("Firebase Emulator rules suite (install firebase-tools and @firebase/rules-unit-testing to run)", { skip: true }, () => {});
} else {
  before(async () => {
    env = await rulesTesting.initializeTestEnvironment({
      projectId: "demo-milewise-rules",
      database: { rules: await readFile(new URL("../database.rules.json", import.meta.url), "utf8") },
      storage: { rules: await readFile(new URL("../storage.rules", import.meta.url), "utf8") }
    });
  });
  after(async () => { await env?.cleanup(); });
  test("verified owner can create revision 1 under own roadlog", async () => {
    const db = env.authenticatedContext("user-a", { email_verified: true }).database();
    await rulesTesting.assertSucceeds(databaseSdk.set(databaseSdk.ref(db, "users/user-a/roadlog"), {
      vehicles: [{ id: "v1", name: "Scooter" }], fuel: [], service: [], transactions: [], reminders: [],
      _meta: { revision: 1, clientWriteId: "client-a:write-1" }
    }));
  });
  test("revision must increase exactly by one", async () => {
    const db = env.authenticatedContext("user-a", { email_verified: true }).database();
    await rulesTesting.assertFails(databaseSdk.set(databaseSdk.ref(db, "users/user-a/roadlog"), {
      vehicles: [], fuel: [], service: [], transactions: [], reminders: [],
      _meta: { revision: 3, clientWriteId: "client-a:write-2" }
    }));
  });
  test("user cannot write another account or outside roadlog", async () => {
    const db = env.authenticatedContext("user-a", { email_verified: true }).database();
    await rulesTesting.assertFails(databaseSdk.set(databaseSdk.ref(db, "users/user-b/roadlog"), {
      vehicles: [], fuel: [], service: [], transactions: [], reminders: [],
      _meta: { revision: 1, clientWriteId: "bad" }
    }));
    await rulesTesting.assertFails(databaseSdk.set(databaseSdk.ref(db, "users/user-a/profile"), { name: "No" }));
  });
  test("unverified user cannot read or write roadlog", async () => {
    const db = env.authenticatedContext("user-unverified", { email_verified: false }).database();
    await rulesTesting.assertFails(databaseSdk.set(databaseSdk.ref(db, "users/user-unverified/roadlog"), {
      vehicles: [], fuel: [], service: [], transactions: [], reminders: [],
      _meta: { revision: 1, clientWriteId: "unverified" }
    }));
  });
  test("Storage permits verified owner and rejects foreign user paths", async () => {
    const context = env.authenticatedContext("user-a", { email_verified: true });
    const storage = context.storage();
    const filePath = "users/user-a/roadlog/vehicles/v1/service/s1/invoice.pdf";
    const file = new Blob(["%PDF-1.4 demo"], { type: "application/pdf" });
    await rulesTesting.assertSucceeds(storageSdk.uploadBytes(storageSdk.ref(storage, filePath), file, { contentType: "application/pdf" }));
    await rulesTesting.assertFails(storageSdk.uploadBytes(storageSdk.ref(storage, "users/user-b/roadlog/vehicles/v1/service/s1/invoice.pdf"), file, { contentType: "application/pdf" }));
  });
}
