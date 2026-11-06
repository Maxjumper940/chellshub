import { defineConfig, devices } from "@playwright/test";
import bcrypt from "bcryptjs";

const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;
const dataDir = "/tmp/chellshub-e2e-0913";
const secret = "e2e-session-secret-must-be-at-least-32";
const passwordHash = Buffer.from(bcrypt.hashSync("shop-e2e-pass", 8)).toString("base64");

const env = {
  ...process.env,
  DATA_DIR: dataDir,
  SESSION_SECRET: secret,
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD_HASH: passwordHash,
  COOKIE_SECURE: "false",
  ADMIN_GOOGLE_EMAILS: "",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
};

delete env.VERCEL;
delete env.FLUTTERWAVE_SECRET_KEY;
delete env.FLUTTERWAVE_PUBLIC_KEY;
delete env.FLUTTERWAVE_WEBHOOK_HASH;
delete env.PAYSTACK_SECRET_KEY;
delete env.PAYSTACK_PUBLIC_KEY;
delete env.PUBLIC_SITE_URL;
delete env.RESEND_API_KEY;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    ...devices["Pixel 7"],
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run start -- -H 127.0.0.1 -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env,
  },
});
