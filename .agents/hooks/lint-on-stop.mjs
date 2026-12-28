import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function respond(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function evaluate() {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (!raw) {
    respond({ decision: "allow" });
    return;
  }

  const input = JSON.parse(raw);
  if (
    input.continuationActive ||
    input.terminationReason !== "NO_TOOL_CALL" ||
    input.fullyIdle === false
  ) {
    respond({ decision: "allow" });
    return;
  }

  const repoRoot =
    typeof input.cwd === "string" && input.cwd.length > 0
      ? input.cwd
      : path.resolve(process.cwd(), "..");

  try {
    execFileSync("npm", ["run", "lint"], {
      cwd: repoRoot,
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 10000,
    });
    respond({ decision: "allow" });
  } catch (err) {
    const stdout = err?.stdout ? String(err.stdout) : "";
    const stderr = err?.stderr ? String(err.stderr) : "";
    const details = `${stdout}\n${stderr}`.trim().slice(0, 1200);
    respond({
      decision: "continue",
      reason: `Biome lint failed:\n${details || "Run npm run lint to inspect errors."}`,
    });
  }
}

try {
  evaluate();
} catch {
  respond({ decision: "allow" });
}
