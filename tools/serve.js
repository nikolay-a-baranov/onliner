const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { build } = require("./build.js");

const root = path.resolve(__dirname, "..");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "onliner-serve-"));
const web = path.join(temporary, "public");
const args = [
  require.resolve("http-server/bin/http-server"),
  web,
  "-a", "0.0.0.0",
  "-p", "5173",
  "-c-1",
  "--cors",
  "-d", "false",
];

if (process.argv.includes("--https")) {
  args.push(
    "-S",
    "-C", path.join(root, ".certs", "latitude-5440.pem"),
    "-K", path.join(root, ".certs", "latitude-5440-key.pem"),
  );
}

build.public.sync(web);
const child = spawn(process.execPath, args, { stdio: "inherit" });
let stopping = false;

function stop(signal) {
  if (stopping) return;
  stopping = true;
  child.kill(signal);
}

child.on("error", () => {
  fs.rmSync(temporary, { recursive: true, force: true });
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  fs.rmSync(temporary, { recursive: true, force: true });
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code === null ? 1 : code;
});
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
