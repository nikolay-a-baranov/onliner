#!/usr/bin/env python3
"""Bounded Docker release lifecycle for the S920 Onliner host."""

from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
STATE = Path(os.environ.get(
    "ONLINER_RELEASE_STATE",
    Path.home() / ".local/state/onliner/releases",
)).resolve()
PRIVATE_ENV = Path(os.environ.get(
    "ONLINER_PRIVATE_ENV",
    Path.home() / ".config/onliner/env",
))


def private_setting(name):
    """Environment first, then KEY=VALUE lines of the private file on this host."""
    value = os.environ.get(name)
    if value:
        return value
    try:
        lines = PRIVATE_ENV.read_text(encoding="utf-8").splitlines()
    except OSError:
        return ""
    for line in lines:
        key, separator, rest = line.partition("=")
        if separator and key.strip() == name:
            return rest.strip()
    return ""


STABLE_URL = private_setting("ONLINER_STABLE_URL").rstrip("/")
LOCAL_URL = os.environ.get(
    "ONLINER_STABLE_LOCAL_URL",
    "http://127.0.0.1:5173",
).rstrip("/")
STABLE_CONTAINER = os.environ.get("ONLINER_STABLE_CONTAINER", "onliner")
DEV_CONTAINER = os.environ.get("ONLINER_DEV_CONTAINER", "onliner-dev")
RELEASE_PATTERN = re.compile(r"^[0-9]{8}-[0-9]{6}$")
BUILD_FILES = (
    ".dockerignore",
    "Dockerfile",
    "compose.yaml",
    "package.json",
    "package-lock.json",
    "index.html",
    "manifest.webmanifest",
    "sandbox.html",
    ".github/workflows/build.yml",
)
BUILD_TREES = ("src", "assets", "tools", "sandbox", "app")
PRIVATE_PREFIXES = (
    "archive/",
    "local-data/",
    "local-tools/",
    ".certs/",
    ".git/",
)
PRIVATE_NAMES = {"secrets.local.json", ".env"}
MAX_FILES = 5000
MAX_BYTES = 64 * 1024 * 1024
MAX_LOG_BYTES = 512 * 1024


class ReleaseError(RuntimeError):
    pass


class BuildFailure(ReleaseError):
    def __init__(self, message, log):
        super().__init__(message)
        self.log = log


def canonical(value):
    return json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


def digest_bytes(value):
    return hashlib.sha256(value).hexdigest()


def digest_file(path):
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def write_atomic(path, value, mode=0o600):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = path.with_name(path.name + ".partial")
    with temporary.open("wb") as stream:
        stream.write(value)
        stream.flush()
        os.fsync(stream.fileno())
    os.chmod(temporary, mode)
    os.replace(temporary, path)


def write_json(path, value):
    write_atomic(path, json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        indent=2,
    ).encode("utf-8") + b"\n")


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise ReleaseError(f"INVALID_JSON:{path.name}:{error}") from error


def safe_release_id(value):
    if not RELEASE_PATTERN.fullmatch(value or ""):
        raise ReleaseError("INVALID_RELEASE_ID")
    return value


def excluded(relative):
    value = relative.as_posix()
    parts = relative.parts
    if value.startswith(PRIVATE_PREFIXES):
        return True
    if any(part in {"__pycache__", "node_modules"} for part in parts):
        return True
    if any(part in PRIVATE_NAMES or part.startswith(".env") for part in parts):
        return True
    if relative.suffix in {".pem", ".key", ".pyc"}:
        return True
    return False


def source_files(root=ROOT):
    candidates = [root / name for name in BUILD_FILES]
    for name in BUILD_TREES:
        tree = root / name
        if not tree.is_dir():
            raise ReleaseError(f"MISSING_BUILD_TREE:{name}")
        candidates.extend(sorted(tree.rglob("*")))
    files = []
    total = 0
    for path in candidates:
        relative = path.relative_to(root)
        if excluded(relative) or path.is_dir():
            continue
        if path.is_symlink() or not path.is_file():
            raise ReleaseError(f"UNSAFE_BUILD_INPUT:{relative.as_posix()}")
        size = path.stat().st_size
        total += size
        files.append((relative, path, size))
    missing = [name for name in BUILD_FILES if not (root / name).is_file()]
    if missing:
        raise ReleaseError("MISSING_BUILD_INPUT:" + ",".join(missing))
    if len(files) > MAX_FILES or total > MAX_BYTES:
        raise ReleaseError(f"BUILD_INPUT_LIMIT:{len(files)}:{total}")
    return sorted(files, key=lambda item: item[0].as_posix())


def manifest(root=ROOT):
    files = source_files(root)
    entries = [{
        "path": relative.as_posix(),
        "size": size,
        "sha256": digest_file(path),
    } for relative, path, size in files]
    return {
        "files": entries,
        "fileCount": len(entries),
        "totalBytes": sum(item["size"] for item in entries),
        "sha256": digest_bytes(canonical(entries)),
    }


def snapshot(path, root=ROOT):
    files = source_files(root)
    temporary = path.with_name(path.name + ".partial")
    with tarfile.open(temporary, "w", format=tarfile.PAX_FORMAT) as archive:
        for relative, source, _ in files:
            info = archive.gettarinfo(str(source), arcname=relative.as_posix())
            info.uid = 0
            info.gid = 0
            info.uname = ""
            info.gname = ""
            info.mtime = 0
            info.mode = 0o644
            with source.open("rb") as stream:
                archive.addfile(info, stream)
    os.chmod(temporary, 0o400)
    os.replace(temporary, path)
    return digest_file(path)


def extract_snapshot(path, target):
    with tarfile.open(path, "r") as archive:
        for member in archive.getmembers():
            member_path = Path(member.name)
            if (
                not member.isfile()
                or member_path.is_absolute()
                or ".." in member_path.parts
            ):
                raise ReleaseError("UNSAFE_SNAPSHOT_MEMBER")
        archive.extractall(target, filter="data")


class Command:
    def run(self, args, cwd=ROOT, check=True):
        result = subprocess.run(
            [str(value) for value in args],
            cwd=cwd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        if check and result.returncode:
            tail = result.stdout[-4000:].strip()
            raise ReleaseError(
                f"COMMAND_FAILED:{args[0]}:{result.returncode}:{tail}"
            )
        return result


class DockerBackend:
    def __init__(self, root=ROOT, command=None):
        self.root = root
        self.command = command or Command()

    def inspect(self, name, optional=False):
        result = self.command.run(
            ["docker", "inspect", name],
            cwd=self.root,
            check=False,
        )
        if result.returncode and optional:
            return None
        if result.returncode:
            raise ReleaseError(f"CONTAINER_INSPECT_FAILED:{name}")
        try:
            values = json.loads(result.stdout)
            return values[0]
        except (ValueError, IndexError) as error:
            raise ReleaseError(f"INVALID_CONTAINER_INSPECT:{name}") from error

    def image_id(self, tag):
        result = self.command.run([
            "docker", "image", "inspect", tag,
            "--format", "{{.Id}}",
        ], cwd=self.root)
        value = result.stdout.strip()
        if not value.startswith("sha256:"):
            raise ReleaseError("INVALID_IMAGE_ID")
        return value

    def build(self, context, tag, base_url):
        package_lock_hash = digest_file(context / "package-lock.json")
        result = self.command.run([
            "docker", "build",
            "--build-arg", f"ONLINER_BASE_URL={base_url}",
            "--build-arg", f"ONLINER_PACKAGE_LOCK_SHA256={package_lock_hash}",
            "--label", "onliner.release.snapshot=bounded-v1",
            "--tag", tag,
            ".",
        ], cwd=context, check=False)
        output = result.stdout.encode("utf-8", errors="replace")
        if len(output) > MAX_LOG_BYTES:
            output = b"[truncated to final 512 KiB]\n" + output[-MAX_LOG_BYTES:]
        if result.returncode:
            raise BuildFailure((
                f"BUILD_FAILED:{result.returncode}:" +
                result.stdout[-4000:].strip()
            ), output)
        return output

    def compose_config(self, files):
        args = [
            "docker", "compose",
            "--project-directory", str(self.root),
            "--project-name", "onliner",
        ]
        for path in files:
            args.extend(["--file", str(path)])
        args.append("config")
        return self.command.run(args, cwd=self.root).stdout

    def activate(self, config):
        self.command.run([
            "docker", "compose",
            "--project-directory", str(self.root),
            "--project-name", "onliner",
            "--file", str(config),
            "up", "--detach", "--no-build", "--force-recreate", "web",
        ], cwd=self.root)

    def state(self, name, optional=False):
        value = self.inspect(name, optional=optional)
        if value is None:
            return {"exists": False}
        host = value.get("HostConfig", {})
        config = value.get("Config", {})
        runtime = value.get("State", {})
        health = runtime.get("Health", {}).get("Status")
        mounts = sorted([{
            "source": item.get("Source"),
            "target": item.get("Destination"),
            "readOnly": not item.get("RW", True),
        } for item in value.get("Mounts", [])], key=lambda item: item["target"] or "")
        return {
            "exists": True,
            "id": value.get("Id"),
            "image": value.get("Image"),
            "configuredImage": config.get("Image"),
            "running": bool(runtime.get("Running")),
            "health": health,
            "composeConfigHash": config.get("Labels", {}).get(
                "com.docker.compose.config-hash"
            ),
            "security": {
                "readOnly": bool(host.get("ReadonlyRootfs")),
                "capDrop": sorted(host.get("CapDrop") or []),
                "securityOpt": sorted(host.get("SecurityOpt") or []),
                "pidsLimit": host.get("PidsLimit"),
                "memory": host.get("Memory"),
                "nanoCpus": host.get("NanoCpus"),
                "privileged": bool(host.get("Privileged")),
                "user": config.get("User"),
                "ports": host.get("PortBindings"),
            },
            "mounts": mounts,
        }

    def wait_healthy(self, expected_image, timeout=90):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            value = self.state(STABLE_CONTAINER)
            if (
                value["running"]
                and value["health"] == "healthy"
                and value["image"] == expected_image
            ):
                return value
            time.sleep(2)
        raise ReleaseError("STABLE_HEALTH_TIMEOUT")


def stable_identity(value, config_sha256):
    return {
        "image": value.get("image"),
        "configuredImage": value.get("configuredImage"),
        "composeConfigHash": value.get("composeConfigHash"),
        "security": value.get("security"),
        "mounts": value.get("mounts"),
        "configSha256": config_sha256,
    }


def dev_identity(value):
    return {
        "exists": value.get("exists"),
        "id": value.get("id"),
        "image": value.get("image"),
        "running": value.get("running"),
        "security": value.get("security"),
        "mounts": value.get("mounts"),
    }


def validate_security(value, root=ROOT):
    security = value.get("security", {})
    expected_mounts = sorted([{
        "source": str((root / source).resolve()),
        "target": target,
        "readOnly": True,
    } for source, target in (
        ("local-data/ledger", "/app/web/local-data/ledger"),
        ("local-data/payroll", "/app/web/local-data/payroll"),
        ("local-tools/nb-2027", "/app/web/local-tools/nb-2027"),
    )], key=lambda item: item["target"])
    requirements = [
        value.get("running"),
        value.get("health") == "healthy",
        security.get("readOnly"),
        security.get("capDrop") == ["ALL"],
        "no-new-privileges:true" in security.get("securityOpt", []),
        not security.get("privileged"),
        security.get("user") == "node",
        security.get("pidsLimit") == 64,
        security.get("memory") == 256 * 1024 * 1024,
        security.get("nanoCpus") == 1_000_000_000,
        value.get("mounts") == expected_mounts,
    ]
    ports = security.get("ports") or {}
    bindings = ports.get("5173/tcp") or []
    requirements.append(bindings == [{"HostIp": "127.0.0.1", "HostPort": "5173"}])
    if not all(requirements):
        raise ReleaseError("STABLE_SECURITY_CONTRACT_MISMATCH")


def request(base, path, expected, minimum=0, parse_json=False):
    url = base + path
    try:
        with urllib.request.urlopen(url, timeout=15) as response:
            status = response.status
            body = response.read(2 * 1024 * 1024)
    except urllib.error.HTTPError as error:
        status = error.code
        body = error.read(4096)
    except (OSError, urllib.error.URLError) as error:
        raise ReleaseError(f"HTTP_FAILED:{url}:{error}") from error
    if status != expected:
        raise ReleaseError(f"HTTP_STATUS:{url}:{status}:EXPECTED:{expected}")
    if len(body) < minimum:
        raise ReleaseError(f"HTTP_CONTENT:{url}")
    if parse_json:
        try:
            json.loads(body)
        except ValueError as error:
            raise ReleaseError(f"HTTP_JSON:{url}") from error
    return {"path": path, "status": status, "bytes": len(body)}


def web_acceptance():
    checks = []
    for base in (LOCAL_URL, STABLE_URL):
        checks.extend([
            request(base, "/", 200),
            request(base, "/app/", 200, minimum=100),
            request(base, "/dist/launchpad.js", 200, minimum=100),
            request(base, "/dist/manifest.json", 200, parse_json=True),
            request(base, "/local-data/ledger/index.json", 200, parse_json=True),
            request(base, "/local-data/payroll/nb.json", 200, parse_json=True),
            request(base, "/local-tools/nb-2027/", 200),
        ])
        for path in (
            "/.git/config",
            "/.env",
            "/.certs/latitude-5440-key.pem",
            "/secrets.local.json",
            "/package.json",
            "/Dockerfile",
            "/compose.yaml",
            "/tools/build.js",
            "/archive/",
        ):
            checks.append(request(base, path, 404))
    return checks


class ReleaseManager:
    def __init__(self, root=ROOT, state=STATE, backend=None, now=None):
        self.root = Path(root).resolve()
        self.state = Path(state).resolve()
        self.backend = backend or DockerBackend(self.root)
        self.now = now or (lambda: dt.datetime.now(dt.timezone.utc))

    @contextlib.contextmanager
    def locked(self):
        self.state.mkdir(parents=True, exist_ok=True, mode=0o700)
        os.chmod(self.state, 0o700)
        path = self.state / ".release.lock"
        with path.open("a+b") as stream:
            try:
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as error:
                raise ReleaseError("RELEASE_OPERATION_LOCKED") from error
            yield

    def paths(self, release_id):
        safe_release_id(release_id)
        base = self.state / release_id
        return {
            "receipt": base.with_suffix(".json"),
            "snapshot": base.with_suffix(".snapshot.tar"),
            "log": base.with_suffix(".prepare.log"),
            "candidate": base.with_suffix(".compose.candidate.yaml"),
            "previous": base.with_suffix(".compose.previous.yaml"),
            "activation": base.with_suffix(".activation.json"),
            "rollback": base.with_suffix(".rollback.json"),
        }

    def active(self):
        path = self.state / "active.json"
        return read_json(path) if path.exists() else None

    def current_config(self, stable):
        active = self.active()
        if active and active.get("image") == stable.get("image"):
            path = Path(active.get("config", ""))
            if path.parent == self.state and path.is_file():
                value = path.read_text(encoding="utf-8")
                if digest_bytes(value.encode()) == active.get("configSha256"):
                    return value
        value = self.backend.compose_config([self.root / "compose.yaml"])
        if stable.get("configuredImage") not in value:
            raise ReleaseError("ACTIVE_CONFIG_UNRESOLVED")
        return value

    def render_candidate(self, current, tag, release_id):
        with tempfile.TemporaryDirectory(prefix="onliner-compose-") as temporary:
            base = Path(temporary) / "base.yaml"
            override = Path(temporary) / "override.yaml"
            base.write_text(current, encoding="utf-8")
            override.write_text(
                "services:\n  web:\n    image: " + tag + "\n",
                encoding="utf-8",
            )
            return self.backend.compose_config([base, override])

    def prepare(self):
        with self.locked():
            if (self.state / "operation.json").exists():
                raise ReleaseError("RECOVERY_REQUIRED")
            release_id = self.now().strftime("%Y%m%d-%H%M%S")
            paths = self.paths(release_id)
            current_manifest = manifest(self.root)
            if paths["receipt"].exists():
                receipt = read_json(paths["receipt"])
                if (
                    receipt.get("status") == "PASS"
                    and receipt.get("source", {}).get("sha256") == current_manifest["sha256"]
                    and paths["snapshot"].is_file()
                    and digest_file(paths["snapshot"]) == receipt.get("snapshot", {}).get("sha256")
                    and paths["candidate"].is_file()
                    and digest_file(paths["candidate"]) == receipt.get("candidateConfigSha256")
                    and self.backend.image_id(receipt["tag"]) == receipt.get("image")
                ):
                    return receipt
                raise ReleaseError("RELEASE_ID_COLLISION")
            stable = self.backend.state(STABLE_CONTAINER)
            validate_security(stable, self.root)
            current_config = self.current_config(stable)
            current_config_hash = digest_bytes(current_config.encode())
            dev = self.backend.state(DEV_CONTAINER, optional=True)
            tag = "onliner:release-" + release_id
            snapshot_hash = snapshot(paths["snapshot"], self.root)
            started = self.now().isoformat()
            try:
                with tempfile.TemporaryDirectory(prefix="onliner-release-") as temporary:
                    extract_snapshot(paths["snapshot"], temporary)
                    log = self.backend.build(Path(temporary), tag, STABLE_URL)
                write_atomic(paths["log"], log)
                image = self.backend.image_id(tag)
                candidate = self.render_candidate(current_config, tag, release_id)
                write_atomic(paths["candidate"], candidate.encode("utf-8"))
                receipt = {
                    "schema": "onliner-release/v1",
                    "release": release_id,
                    "status": "PASS",
                    "phase": "prepared",
                    "preparedAt": self.now().isoformat(),
                    "startedAt": started,
                    "tag": tag,
                    "image": image,
                    "baseUrl": STABLE_URL,
                    "source": current_manifest,
                    "snapshot": {
                        "file": paths["snapshot"].name,
                        "sha256": snapshot_hash,
                    },
                    "build": {
                        "dockerfile": next(
                            item["sha256"] for item in current_manifest["files"]
                            if item["path"] == "Dockerfile"
                        ),
                        "args": {
                            "ONLINER_BASE_URL": STABLE_URL,
                            "ONLINER_PACKAGE_LOCK_SHA256": next(
                                item["sha256"] for item in current_manifest["files"]
                                if item["path"] == "package-lock.json"
                            ),
                        },
                        "log": paths["log"].name,
                    },
                    "candidateConfigSha256": digest_bytes(candidate.encode()),
                    "stableBefore": stable_identity(stable, current_config_hash),
                    "devBefore": dev_identity(dev),
                }
                write_json(paths["receipt"], receipt)
                return receipt
            except Exception as error:
                if isinstance(error, BuildFailure):
                    write_atomic(paths["log"], error.log)
                failure = {
                    "schema": "onliner-release/v1",
                    "release": release_id,
                    "status": "FAIL",
                    "phase": "prepare",
                    "failedAt": self.now().isoformat(),
                    "tag": tag,
                    "source": current_manifest,
                    "snapshot": {
                        "file": paths["snapshot"].name,
                        "sha256": snapshot_hash,
                    },
                    "error": str(error)[-4000:],
                }
                write_json(paths["receipt"], failure)
                raise

    def validate_candidate(self, release_id):
        paths = self.paths(release_id)
        receipt = read_json(paths["receipt"])
        if receipt.get("status") != "PASS" or receipt.get("phase") != "prepared":
            raise ReleaseError("CANDIDATE_NOT_CONFIRMED")
        if digest_file(paths["snapshot"]) != receipt["snapshot"]["sha256"]:
            raise ReleaseError("CANDIDATE_SNAPSHOT_CHANGED")
        if manifest(self.root)["sha256"] != receipt["source"]["sha256"]:
            raise ReleaseError("CANDIDATE_SOURCE_CHANGED")
        if digest_file(paths["candidate"]) != receipt["candidateConfigSha256"]:
            raise ReleaseError("CANDIDATE_CONFIG_CHANGED")
        if self.backend.image_id(receipt["tag"]) != receipt["image"]:
            raise ReleaseError("CANDIDATE_IMAGE_CHANGED")
        return receipt, paths

    def journal(self, value=None):
        path = self.state / "operation.json"
        if value is None:
            return read_json(path) if path.exists() else None
        write_json(path, value)

    def clear_journal(self):
        path = self.state / "operation.json"
        if path.exists():
            path.unlink()

    def set_active(self, config, image, release_id=None):
        write_json(self.state / "active.json", {
            "release": release_id,
            "image": image,
            "config": str(config),
            "configSha256": digest_file(config),
            "updatedAt": self.now().isoformat(),
        })

    def verify_runtime(self, image, dev_before):
        stable = self.backend.wait_healthy(image)
        validate_security(stable, self.root)
        checks = web_acceptance()
        dev_after = dev_identity(self.backend.state(DEV_CONTAINER, optional=True))
        if dev_after != dev_before:
            raise ReleaseError("DEV_CHANGED_DURING_RELEASE")
        return {"stable": stable, "dev": dev_after, "web": checks}

    def recover(self):
        journal = self.journal()
        if not journal:
            return None
        config = Path(journal["recoveryConfig"])
        if config.parent != self.state or not config.is_file():
            raise ReleaseError("INVALID_RECOVERY_CONFIG")
        self.backend.activate(config)
        verification = self.verify_runtime(
            journal["recoveryImage"], journal["devBefore"]
        )
        self.set_active(
            config,
            journal["recoveryImage"],
            journal.get("recoveryRelease"),
        )
        write_json(self.state / (journal["release"] + ".recovery.json"), {
            "status": "PASS",
            "recoveredAt": self.now().isoformat(),
            "operation": journal["operation"],
            "image": journal["recoveryImage"],
            "verification": verification,
        })
        self.clear_journal()
        return verification

    def apply(self, release_id):
        with self.locked():
            self.recover()
            receipt, paths = self.validate_candidate(release_id)
            if paths["activation"].exists():
                activation = read_json(paths["activation"])
                stable = self.backend.state(STABLE_CONTAINER)
                if activation.get("status") == "PASS" and stable.get("image") == receipt["image"]:
                    return activation
            stable = self.backend.state(STABLE_CONTAINER)
            current_config = self.current_config(stable)
            current_hash = digest_bytes(current_config.encode())
            if stable_identity(stable, current_hash) != receipt["stableBefore"]:
                raise ReleaseError("STABLE_CHANGED_SINCE_PREPARE")
            validate_security(stable, self.root)
            dev_before = dev_identity(self.backend.state(DEV_CONTAINER, optional=True))
            if dev_before != receipt["devBefore"]:
                raise ReleaseError("DEV_CHANGED_SINCE_PREPARE")
            write_atomic(paths["previous"], current_config.encode("utf-8"))
            self.journal({
                "operation": "apply",
                "release": release_id,
                "phase": "activating",
                "recoveryConfig": str(paths["previous"]),
                "recoveryImage": stable["image"],
                "recoveryRelease": self.active().get("release") if self.active() else None,
                "devBefore": dev_before,
            })
            try:
                self.backend.activate(paths["candidate"])
                verification = self.verify_runtime(receipt["image"], dev_before)
            except Exception as activation_error:
                try:
                    self.backend.activate(paths["previous"])
                    recovery = self.verify_runtime(stable["image"], dev_before)
                    self.set_active(
                        paths["previous"],
                        stable["image"],
                        self.active().get("release") if self.active() else None,
                    )
                    recovery_status = "PASS"
                    self.clear_journal()
                except Exception as recovery_error:
                    recovery = {"error": str(recovery_error)[-4000:]}
                    recovery_status = "FAIL"
                failure = {
                    "status": "FAIL",
                    "release": release_id,
                    "failedAt": self.now().isoformat(),
                    "image": receipt["image"],
                    "previousImage": stable["image"],
                    "error": str(activation_error)[-4000:],
                    "recoveryStatus": recovery_status,
                    "recovery": recovery,
                }
                write_json(paths["activation"], failure)
                raise ReleaseError(
                    f"ACTIVATION_FAILED:RECOVERY_{recovery_status}:{activation_error}"
                ) from activation_error
            activation = {
                "status": "PASS",
                "release": release_id,
                "activatedAt": self.now().isoformat(),
                "image": receipt["image"],
                "tag": receipt["tag"],
                "previousImage": stable["image"],
                "candidateConfigSha256": digest_file(paths["candidate"]),
                "previousConfigSha256": digest_file(paths["previous"]),
                "verification": verification,
            }
            write_json(paths["activation"], activation)
            self.set_active(paths["candidate"], receipt["image"], release_id)
            self.clear_journal()
            return activation

    def rollback(self, release_id):
        with self.locked():
            self.recover()
            paths = self.paths(release_id)
            receipt = read_json(paths["receipt"])
            activation = read_json(paths["activation"])
            if activation.get("status") != "PASS":
                raise ReleaseError("RELEASE_NOT_ACTIVATED")
            stable = self.backend.state(STABLE_CONTAINER)
            previous_image = activation["previousImage"]
            if paths["rollback"].exists() and stable.get("image") == previous_image:
                return read_json(paths["rollback"])
            if stable.get("image") != receipt.get("image"):
                raise ReleaseError("STABLE_IS_NOT_REQUESTED_RELEASE")
            dev_before = dev_identity(self.backend.state(DEV_CONTAINER, optional=True))
            self.journal({
                "operation": "rollback",
                "release": release_id,
                "phase": "rolling-back",
                "recoveryConfig": str(paths["candidate"]),
                "recoveryImage": receipt["image"],
                "recoveryRelease": release_id,
                "devBefore": dev_before,
            })
            try:
                self.backend.activate(paths["previous"])
                verification = self.verify_runtime(previous_image, dev_before)
            except Exception as rollback_error:
                try:
                    self.backend.activate(paths["candidate"])
                    recovery = self.verify_runtime(receipt["image"], dev_before)
                    self.set_active(paths["candidate"], receipt["image"], release_id)
                    recovery_status = "PASS"
                    self.clear_journal()
                except Exception as recovery_error:
                    recovery = {"error": str(recovery_error)[-4000:]}
                    recovery_status = "FAIL"
                failure = {
                    "status": "FAIL",
                    "release": release_id,
                    "failedAt": self.now().isoformat(),
                    "error": str(rollback_error)[-4000:],
                    "recoveryStatus": recovery_status,
                    "recovery": recovery,
                }
                write_json(paths["rollback"], failure)
                raise ReleaseError(
                    f"ROLLBACK_FAILED:RECOVERY_{recovery_status}:{rollback_error}"
                ) from rollback_error
            result = {
                "status": "PASS",
                "release": release_id,
                "rolledBackAt": self.now().isoformat(),
                "image": previous_image,
                "fromImage": receipt["image"],
                "verification": verification,
            }
            write_json(paths["rollback"], result)
            self.set_active(paths["previous"], previous_image)
            self.clear_journal()
            return result

    def status(self):
        receipts = []
        if self.state.exists():
            for path in sorted(self.state.glob("????????-??????.json"))[-20:]:
                value = read_json(path)
                receipts.append({
                    "release": value.get("release", path.stem),
                    "status": value.get("status"),
                    "phase": value.get("phase"),
                    "tag": value.get("tag"),
                    "image": value.get("image"),
                })
        return {
            "schema": "onliner-release-status/v1",
            "stable": self.backend.state(STABLE_CONTAINER, optional=True),
            "dev": self.backend.state(DEV_CONTAINER, optional=True),
            "active": self.active(),
            "pendingRecovery": self.journal(),
            "releases": receipts,
        }


def parser():
    value = argparse.ArgumentParser(description=__doc__)
    subparsers = value.add_subparsers(dest="command", required=True)
    subparsers.add_parser("prepare")
    apply_parser = subparsers.add_parser("apply")
    apply_parser.add_argument("release_id")
    rollback_parser = subparsers.add_parser("rollback")
    rollback_parser.add_argument("release_id")
    subparsers.add_parser("status")
    return value


def main(argv=None):
    arguments = parser().parse_args(argv)
    if not STABLE_URL:
        print(json.dumps({
            "status": "FAIL",
            "error": "MISSING_PRIVATE_SETTING:ONLINER_STABLE_URL",
        }, ensure_ascii=False, sort_keys=True, indent=2), file=sys.stderr)
        return 1
    manager = ReleaseManager()
    try:
        if arguments.command == "prepare":
            result = manager.prepare()
        elif arguments.command == "apply":
            result = manager.apply(arguments.release_id)
        elif arguments.command == "rollback":
            result = manager.rollback(arguments.release_id)
        else:
            result = manager.status()
        if arguments.command != "status":
            release_id = result.get("release")
            paths = manager.paths(release_id)
            result = {
                key: result.get(key)
                for key in (
                    "status", "phase", "release", "tag", "image",
                    "previousImage", "recoveryStatus",
                )
                if result.get(key) is not None
            } | {
                "receipt": str(paths[
                    "receipt" if arguments.command == "prepare"
                    else "activation" if arguments.command == "apply"
                    else "rollback"
                ]),
            }
        print(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2))
        return 0
    except ReleaseError as error:
        print(json.dumps({
            "status": "FAIL",
            "error": str(error),
        }, ensure_ascii=False, sort_keys=True, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
