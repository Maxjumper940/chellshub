// Runs a command with the Node flags the local SQLite store needs.
// Works the same on Windows, macOS, and Linux, unlike NODE_OPTIONS='...' in package.json.
import { spawn } from "node:child_process";

const flags = "--experimental-sqlite --disable-warning=ExperimentalWarning";
const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("Usage: node scripts/run-with-sqlite.mjs <command> [args...]");
  process.exit(1);
}

const nodeOptions = [process.env.NODE_OPTIONS, flags].filter(Boolean).join(" ");
const child = spawn(command, args, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, NODE_OPTIONS: nodeOptions },
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
