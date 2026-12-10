
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const {spawn, spawnSync} = require("node:child_process");

const root = path.resolve(__dirname, "..");

// Environment first, then KEY=VALUE lines of the private file on this host.
function privateSetting(name) {
  if (process.env[name]) return process.env[name];
  const file = process.env.ONLINER_PRIVATE_ENV ||
    path.join(os.homedir(), ".config/onliner/env");
  try {
    const line = fs.readFileSync(file, "utf8").split(/\r?\n/)
      .find((item) => item.split("=")[0].trim() === name);
    return line ? line.slice(line.indexOf("=") + 1).trim() : "";
  } catch {
    return "";
  }
}

function inside() {
  const web = path.join(fs.mkdtempSync(
    path.join(os.tmpdir(), "onliner-web-")), "public");

  const initial = spawnSync(
    "npm", ["run", "build"],
    {cwd: root, stdio: "inherit"}
  );

  if (initial.status !== 0) {
    throw new Error("INITIAL_BUILD_FAILED");
  }

  const {build} = require("./build.js");
  const originalRun = build.run.bind(build);
  const publish = () => build.public.sync(web, {local: true});

  publish();
  build.run = (...args) => {
    const result = originalRun(...args);
    publish();
    return result;
  };

  build.watch();


  const children = [
    spawn(process.execPath, [
      "/app/node_modules/http-server/bin/http-server",
      web, "-a", "0.0.0.0", "-p", "5174",
      "-c0", "--gzip", "-d", "false"
    ], {stdio: "inherit"})
  ];

  let stopping = false;

  function stop(code) {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill("SIGTERM");
    setTimeout(() => process.exit(code), 1000);
  }

  for (const child of children) {
    child.on("error", () => stop(1));
    child.on("exit", code => {
      if (!stopping) stop(code || 1);
    });
  }

  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));
}

function outside() {
  if (process.platform !== "linux") {
    throw new Error("DEV_REQUIRES_LINUX_DOCKER_HOST");
  }

  let image = process.env.ONLINER_DEV_IMAGE;

  if (!image) {
    const stable = spawnSync(
      "docker", ["inspect", "onliner", "--format", "{{.Image}}"],
      {cwd: root, encoding: "utf8"}
    );
    if (stable.status === 0 && stable.stdout.trim()) {
      image = stable.stdout.trim();
    }
  }

  if (!image) {
    const result = spawnSync(
      "docker", ["compose", "config", "--images"],
      {cwd: root, encoding: "utf8"}
    );
    if (result.status !== 0) {
      throw new Error("DEV_IMAGE_DISCOVERY_FAILED");
    }
    const images = result.stdout.trim().split(/\s+/);
    if (images.length !== 1 || !images[0]) {
      throw new Error("DEV_IMAGE_AMBIGUOUS");
    }
    image = images[0];
  }

  const lockHash = crypto.createHash("sha256")
    .update(fs.readFileSync(path.join(root, "package-lock.json")))
    .digest("hex");
  const imageLock = spawnSync(
    "docker", [
      "image", "inspect", image,
      "--format", "{{index .Config.Labels \"org.onliner.package-lock-sha256\"}}"
    ],
    {cwd: root, encoding: "utf8"}
  );
  if (imageLock.status !== 0) {
    throw new Error("DEV_IMAGE_INSPECTION_FAILED");
  }
  const expectedLock = imageLock.stdout.trim();
  if (expectedLock && expectedLock !== "unmanaged" && expectedLock !== lockHash) {
    throw new Error("DEV_IMAGE_DEPENDENCIES_STALE");
  }

  const port = Number(process.env.ONLINER_DEV_PORT || "5174");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error("INVALID_DEV_PORT");
  }

  const baseUrl = privateSetting("ONLINER_DEV_URL") ||
    process.env.ONLINER_BASE_URL;
  if (!baseUrl) {
    throw new Error("MISSING_PRIVATE_SETTING:ONLINER_DEV_URL");
  }

  const name = process.env.ONLINER_DEV_CONTAINER || "onliner-dev";
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), "onliner-dev-build-")
  );

  const args = [
    "run", "--rm", "--init",
    "--name", name,
    "--label", "onliner.role=dev",
    "--read-only",
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--pids-limit", "128",
    "--memory", "768m",
    "--cpus", "1.5",
    "--user", process.getuid() + ":" + process.getgid(),
    "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m",
    "-p", "127.0.0.1:" + port + ":5174",
    "-e", "HOME=/tmp",
    "-e", "NODE_PATH=/app/node_modules",
    "-e", "PATH=/app/node_modules/.bin:/usr/local/bin:/usr/bin:/bin",
    "-e", "ONLINER_BASE_URL=" + baseUrl,
    "-v", workspace + ":/workspace",
    "-w", "/workspace",
    "--entrypoint", "node"
  ];

  function mount(name, optional = false) {
    const source = path.join(root, name);
    if (!fs.existsSync(source) && optional) return;
    if (!fs.lstatSync(source).isDirectory()) {
      throw new Error("INVALID_MOUNT:" + name);
    }
    fs.mkdirSync(path.join(workspace, name), {recursive: true});
    args.push("-v", source + ":/workspace/" + name + ":ro");
  }

  try {
    for (const name of [
      "package.json", "package-lock.json",
      "index.html", "sandbox.html"
    ]) {
      fs.copyFileSync(path.join(root, name),
        path.join(workspace, name));
    }

    fs.symlinkSync("/app/node_modules",
      path.join(workspace, "node_modules"));

    for (const name of ["src", "assets", "tools", "sandbox", "editorial"]) {
      mount(name);
    }

    for (const name of [
      "local-data/ledger",
      "local-data/payroll",
      "local-tools/nb-2027"
    ]) {
      mount(name, true);
    }
  } catch (error) {
    fs.rmSync(workspace, {recursive: true, force: true});
    throw error;
  }

  args.push(image, "tools/dev.js", "--inside");

  const child = spawn("docker", args, {stdio: "inherit"});

  function finish(code) {
    fs.rmSync(workspace, {recursive: true, force: true});
    process.exitCode = code;
  }

  child.on("error", () => finish(1));
  child.on("exit", code => finish(code === null ? 1 : code));

  process.on("SIGINT", () => child.kill("SIGINT"));
  process.on("SIGTERM", () => child.kill("SIGTERM"));
}

if (process.argv.includes("--inside")) inside();
else outside();
