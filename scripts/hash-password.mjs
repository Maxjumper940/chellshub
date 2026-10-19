import { createRequire } from "node:module";
import { stdin, stdout } from "node:process";

const require = createRequire(import.meta.url);
const bcrypt = require("bcryptjs");

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    if (!stdin.isTTY) {
      reject(new Error("No terminal available. Run this on your own computer."));
      return;
    }
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      if (chunk === "\u0003") {
        stdout.write("\n");
        process.exit(1);
      }
      if (chunk === "\r" || chunk === "\n" || chunk === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
        return;
      }
      if (chunk === "\u007f" || chunk === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += chunk;
    };
    stdin.on("data", onData);
  });
}

const fromArg = process.argv[2];
let password = fromArg;
if (!password) {
  password = await readHidden("Password: ");
  const again = await readHidden("Type it again: ");
  if (password !== again) {
    console.error("Those passwords did not match.");
    process.exit(1);
  }
} else {
  console.error("Tip: typing the password when asked is safer. A password passed on the command line can be saved in shell history.");
}

if (password.length < 8) {
  console.error("Use at least 8 characters.");
  process.exit(1);
}

const hash = bcrypt.hashSync(password, 12);
const encoded = Buffer.from(hash, "utf8").toString("base64");
console.log("\nCopy this line into .env, or into your host's secret settings:\n");
console.log(`ADMIN_PASSWORD_HASH=${encoded}`);
console.log("\nThis is a scrambled password, not the password itself. It is safe to store as a secret.");
console.log("Do not commit it, and do not put your real password in the project files.");
