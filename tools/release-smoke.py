#!/usr/bin/env python3
"""Isolated deterministic checks for tools/release.py."""

from __future__ import annotations

import copy
import datetime as dt
import fcntl
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest import mock

import release


OLD_IMAGE = "sha256:" + "1" * 64
NEW_IMAGE = "sha256:" + "2" * 64
OLD_TAG = "onliner:release-20261208-000000"
NEW_TAG = "onliner:release-20261208-120000"
WEB_ACCEPTANCE = release.web_acceptance


def stable(root, image=OLD_IMAGE, tag=OLD_TAG):
    return {
        "exists": True,
        "id": "stable-container",
        "image": image,
        "configuredImage": tag,
        "running": True,
        "health": "healthy",
        "composeConfigHash": "config-" + image[-4:],
        "security": {
            "readOnly": True,
            "capDrop": ["ALL"],
            "securityOpt": ["no-new-privileges:true"],
            "pidsLimit": 64,
            "memory": 256 * 1024 * 1024,
            "nanoCpus": 1_000_000_000,
            "privileged": False,
            "user": "node",
            "ports": {
                "5173/tcp": [{"HostIp": "127.0.0.1", "HostPort": "5173"}],
            },
        },
        "mounts": sorted([{
            "source": str((root / source).resolve()),
            "target": target,
            "readOnly": True,
        } for source, target in (
            ("local-data/ledger", "/app/web/local-data/ledger"),
            ("local-data/payroll", "/app/web/local-data/payroll"),
            ("local-tools/nb-2027", "/app/web/local-tools/nb-2027"),
        )], key=lambda item: item["target"]),
    }


class Backend:
    def __init__(self, root):
        self.root = root
        self.stable = stable(root)
        self.dev = {
            "exists": True,
            "id": "dev-container",
            "image": OLD_IMAGE,
            "configuredImage": OLD_TAG,
            "running": True,
            "health": None,
            "composeConfigHash": None,
            "security": {"readOnly": True},
            "mounts": [],
        }
        self.images = {OLD_TAG: OLD_IMAGE, NEW_TAG: NEW_IMAGE}
        self.build_failure = False
        self.activation_failure = False
        self.activations = []

    def state(self, name, optional=False):
        value = self.dev if name == release.DEV_CONTAINER else self.stable
        return copy.deepcopy(value)

    def build(self, context, tag, base_url):
        if self.build_failure:
            raise release.ReleaseError("BUILD_FAILED:fixture")
        self.images[tag] = NEW_IMAGE
        return b"fixture build: PASS\n"

    def image_id(self, tag):
        return self.images[tag]

    def compose_config(self, files):
        text = "\n".join(Path(path).read_text(encoding="utf-8") for path in files)
        tag = NEW_TAG if NEW_TAG in text else self.stable["configuredImage"]
        return "name: onliner\nservices:\n  web:\n    image: " + tag + "\n"

    def activate(self, config):
        text = Path(config).read_text(encoding="utf-8")
        self.activations.append(Path(config).name)
        if NEW_TAG in text:
            if self.activation_failure:
                self.activation_failure = False
                self.stable = stable(self.root, NEW_IMAGE, NEW_TAG)
                raise release.ReleaseError("ACTIVATION_FAILED:fixture")
            self.stable = stable(self.root, NEW_IMAGE, NEW_TAG)
        else:
            self.stable = stable(self.root, OLD_IMAGE, OLD_TAG)

    def wait_healthy(self, expected_image, timeout=90):
        if self.stable["image"] != expected_image:
            raise release.ReleaseError("STABLE_HEALTH_TIMEOUT")
        return copy.deepcopy(self.stable)


class ReleaseSmoke(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="onliner-release-test-")
        self.root = Path(self.temporary.name) / "repo"
        self.state = Path(self.temporary.name) / "state"
        for directory in (
            "src", "assets", "tools", "sandbox", "app", ".github/workflows",
            "local-data/ledger", "local-data/payroll", "local-tools/nb-2027",
            "archive/workspace",
        ):
            (self.root / directory).mkdir(parents=True, exist_ok=True)
        files = {
            ".dockerignore": "**\n!Dockerfile\n",
            "Dockerfile": "FROM node:24.15.0-bookworm-slim\nRUN npm run verify\n",
            "compose.yaml": "services:\n  web:\n    image: " + OLD_TAG + "\n",
            "package.json": '{"scripts":{"verify":"true"}}\n',
            "package-lock.json": '{"lockfileVersion":3}\n',
            "index.html": "index\n",
            "manifest.webmanifest": "{}\n",
            "sandbox.html": "sandbox\n",
            ".github/workflows/build.yml": "name: fixture\n",
            "src/app.js": "export const value = 1;\n",
            "assets/icon.svg": "<svg/>\n",
            "tools/build.js": "console.log('build');\n",
            "sandbox/app.js": "console.log('sandbox');\n",
            "app/index.html": "app\n",
            "local-data/ledger/index.json": '{"private":true}\n',
            "local-data/payroll/nb.json": '{"private":true}\n',
            "local-tools/nb-2027/index.html": "private\n",
            "archive/workspace/private.txt": "private archive\n",
            "secrets.local.json": '{"secret":true}\n',
        }
        for name, value in files.items():
            (self.root / name).write_text(value, encoding="utf-8")
        self.backend = Backend(self.root)
        self.clock = lambda: dt.datetime(2026, 12, 8, 12, 0, tzinfo=dt.timezone.utc)
        self.manager = release.ReleaseManager(
            root=self.root,
            state=self.state,
            backend=self.backend,
            now=self.clock,
        )
        self.web = mock.patch.object(release, "web_acceptance", return_value=[{
            "path": "/dist/launchpad.js",
            "status": 200,
        }])
        self.web.start()

    def tearDown(self):
        self.web.stop()
        self.temporary.cleanup()

    def prepare(self):
        return self.manager.prepare()

    def test_prepare_binds_snapshot_image_and_keeps_private_data(self):
        private = (self.root / "local-data/ledger/index.json").read_bytes()
        receipt = self.prepare()
        self.assertEqual(receipt["status"], "PASS")
        self.assertEqual(receipt["image"], NEW_IMAGE)
        self.assertEqual(self.backend.stable["image"], OLD_IMAGE)
        snapshot_path = self.state / "20261208-120000.snapshot.tar"
        self.assertEqual(snapshot_path.stat().st_mode & 0o777, 0o400)
        with tarfile.open(snapshot_path, "r") as archive:
            names = archive.getnames()
        self.assertIn("package-lock.json", names)
        self.assertNotIn("local-data/ledger/index.json", names)
        self.assertNotIn("secrets.local.json", names)
        self.assertNotIn("archive/workspace/private.txt", names)
        self.assertTrue(release.excluded(Path("archive/workspace/private.txt")))
        self.assertEqual((self.root / "local-data/ledger/index.json").read_bytes(), private)

    def test_web_acceptance_requires_archive_404(self):
        with mock.patch.object(release, "request", return_value={}) as request:
            WEB_ACCEPTANCE()
        archive = [
            item for item in request.call_args_list
            if item.args[1:] == ("/archive/", 404)
        ]
        self.assertEqual(len(archive), 2)

    def test_changed_and_unconfirmed_candidates_are_rejected(self):
        self.prepare()
        source = self.root / "src/app.js"
        source.write_text("changed\n", encoding="utf-8")
        with self.assertRaisesRegex(release.ReleaseError, "CANDIDATE_SOURCE_CHANGED"):
            self.manager.apply("20261208-120000")
        source.write_text("export const value = 1;\n", encoding="utf-8")
        receipt_path = self.state / "20261208-120000.json"
        receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
        receipt["status"] = "FAIL"
        release.write_json(receipt_path, receipt)
        with self.assertRaisesRegex(release.ReleaseError, "CANDIDATE_NOT_CONFIRMED"):
            self.manager.apply("20261208-120000")

    def test_parallel_operation_is_rejected(self):
        self.state.mkdir()
        lock_path = self.state / ".release.lock"
        with lock_path.open("a+b") as stream:
            fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            with self.assertRaisesRegex(release.ReleaseError, "RELEASE_OPERATION_LOCKED"):
                self.manager.prepare()

    def test_build_failure_writes_failed_receipt(self):
        self.backend.build_failure = True
        with self.assertRaisesRegex(release.ReleaseError, "BUILD_FAILED"):
            self.prepare()
        receipt = json.loads(
            (self.state / "20261208-120000.json").read_text(encoding="utf-8")
        )
        self.assertEqual(receipt["status"], "FAIL")
        self.assertEqual(self.backend.stable["image"], OLD_IMAGE)

    def test_activation_failure_restores_and_verifies_previous(self):
        self.prepare()
        self.backend.activation_failure = True
        with self.assertRaisesRegex(release.ReleaseError, "RECOVERY_PASS"):
            self.manager.apply("20261208-120000")
        self.assertEqual(self.backend.stable["image"], OLD_IMAGE)
        activation = json.loads(
            (self.state / "20261208-120000.activation.json").read_text(encoding="utf-8")
        )
        self.assertEqual(activation["recoveryStatus"], "PASS")
        self.assertFalse((self.state / "operation.json").exists())
        self.assertEqual(self.backend.dev["id"], "dev-container")

    def test_apply_rollback_and_retries_are_idempotent(self):
        self.prepare()
        activation = self.manager.apply("20261208-120000")
        self.assertEqual(activation["status"], "PASS")
        count = len(self.backend.activations)
        self.manager.apply("20261208-120000")
        self.assertEqual(len(self.backend.activations), count)
        rollback = self.manager.rollback("20261208-120000")
        self.assertEqual(rollback["status"], "PASS")
        count = len(self.backend.activations)
        self.manager.rollback("20261208-120000")
        self.assertEqual(len(self.backend.activations), count)
        self.assertEqual(self.backend.stable["image"], OLD_IMAGE)

    def test_interrupted_apply_is_recovered_before_next_operation(self):
        self.prepare()
        paths = self.manager.paths("20261208-120000")
        previous = self.backend.compose_config([self.root / "compose.yaml"])
        release.write_atomic(paths["previous"], previous.encode("utf-8"))
        self.backend.stable = stable(self.root, NEW_IMAGE, NEW_TAG)
        self.manager.journal({
            "operation": "apply",
            "release": "20261208-120000",
            "phase": "activating",
            "recoveryConfig": str(paths["previous"]),
            "recoveryImage": OLD_IMAGE,
            "recoveryRelease": None,
            "devBefore": release.dev_identity(self.backend.dev),
        })
        self.manager.recover()
        self.assertEqual(self.backend.stable["image"], OLD_IMAGE)
        self.assertFalse((self.state / "operation.json").exists())
        recovery = json.loads(
            (self.state / "20261208-120000.recovery.json").read_text(encoding="utf-8")
        )
        self.assertEqual(recovery["status"], "PASS")


if __name__ == "__main__":
    unittest.main(verbosity=2)
