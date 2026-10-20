import fs from "node:fs";

export default function globalSetup(): void {
  fs.rmSync("/tmp/chellshub-e2e-0913", { recursive: true, force: true });
}
