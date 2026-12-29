
import { spawnSync } from "node:child_process";

const command = "firebase";
const args = [
  "emulators:exec",
  "--only", "database,storage",
  "--project", "demo-milewise-rules",
  "node --test tests/firebaseRules.emulator.test.js"
];
const result = spawnSync(command, args, {
  stdio: "inherit",
  env: { ...process.env, MILEWISE_RUN_EMULATOR_TESTS: "1" },
  shell: process.platform === "win32"
});
if (result.error) {
  console.error("Could not start Firebase Emulator tests:", result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
