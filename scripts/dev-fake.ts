// Runs the app against scripts/fake-sparkle.ts, so the pages work without a Sparkle key.

import { spawn } from "node:child_process";

const fake = spawn("node", ["scripts/fake-sparkle.ts"], { stdio: "inherit" });
const app = spawn("pnpm", ["exec", "vite"], {
  stdio: "inherit",
  // The Cloudflare Vite plugin reads a Worker's local variables from CLOUDFLARE_INCLUDE_PROCESS_ENV.
  env: { ...process.env, CLOUDFLARE_INCLUDE_PROCESS_ENV: "true", SPARKLE_API_KEY: "spk_test_fake", SPARKLE_API_URL: "http://localhost:8799/public/v1" },
});
const stop = () => {
  fake.kill();
  app.kill();
};
app.on("exit", (code) => {
  fake.kill();
  process.exit(code ?? 0);
});
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
