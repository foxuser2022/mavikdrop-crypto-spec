#!/usr/bin/env node
/**
 * Mavik Drop Reference Receipt & Manifest Hash Verifier (Node.js >= 22)
 * Usage:
 *   node verify-receipt.mjs verify <receipt.json> [--api https://mavikdrop.com] [--pubkey public.pem]
 *   node verify-receipt.mjs hash-manifest <manifest.json>
 */

import crypto from "node:crypto";
import fs from "node:fs";

const DEFAULT_API_BASE = "https://mavikdrop.com";

function computeCanonicalManifestHash(manifest) {
  if (
    !manifest ||
    typeof manifest.batchId !== "string" ||
    typeof manifest.totalSize !== "number" ||
    !Array.isArray(manifest.files)
  ) {
    throw new Error("Manifest must contain batchId (string), totalSize (number), and files (array).");
  }

  const canonical = {
    batchId: manifest.batchId,
    totalSize: manifest.totalSize,
    files: manifest.files.map((f) => ({
      fileIndex: f.fileIndex,
      name: f.name,
      size: f.size,
      totalChunks: f.totalChunks,
    })),
  };

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(canonical), "utf8")
    .digest("hex");
}

function buildSigningPayload(receipt) {
  const requiredStrings = [
    "receiptId",
    "roomId",
    "peerId",
    "deliveredAtUtc",
    "cipherSuite",
    "manifestHash",
    "signature",
  ];
  for (const field of requiredStrings) {
    if (typeof receipt[field] !== "string" || !receipt[field]) {
      throw new Error(`Missing or invalid receipt field: ${field}`);
    }
  }
  if (typeof receipt.totalFiles !== "number" || typeof receipt.totalBytes !== "number") {
    throw new Error("Missing or invalid totalFiles / totalBytes numeric fields.");
  }

  const canonical = [
    receipt.receiptId,
    receipt.roomId,
    receipt.peerId,
    receipt.deliveredAtUtc,
    String(receipt.totalFiles),
    String(receipt.totalBytes),
    receipt.cipherSuite,
    receipt.manifestHash,
  ].join("|");

  return Buffer.from(canonical, "utf8");
}

function getFlagValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}

async function main() {
  const [, , command, filePath, ...rest] = process.argv;

  if (!command || !filePath || (command !== "verify" && command !== "hash-manifest")) {
    console.error(
      "Usage:\n" +
        "  node verify-receipt.mjs verify <receipt.json> [--api https://mavikdrop.com] [--pubkey public.pem]\n" +
        "  node verify-receipt.mjs hash-manifest <manifest.json>",
    );
    process.exit(1);
  }

  const raw = fs.readFileSync(filePath, "utf8");
  const json = JSON.parse(raw);

  if (command === "hash-manifest") {
    console.log(computeCanonicalManifestHash(json));
    return;
  }

  const payload = buildSigningPayload(json);
  const pubKeyPath = getFlagValue(rest, "--pubkey");

  if (pubKeyPath) {
    const pem = fs.readFileSync(pubKeyPath, "utf8");
    const pubKey = crypto.createPublicKey(pem);
    const valid = crypto.verify(null, payload, pubKey, Buffer.from(json.signature, "base64"));
    console.log(JSON.stringify({ valid, mode: "local-ed25519", receiptId: json.receiptId }, null, 2));
    process.exit(valid ? 0 : 2);
  }

  const apiBase = (getFlagValue(rest, "--api") || DEFAULT_API_BASE).replace(/\/+$/, "");
  const res = await fetch(`${apiBase}/api/receipts/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ receipt: json }),
  });

  if (!res.ok) {
    throw new Error(`Verification API error (${res.status}): ${await res.text()}`);
  }

  const body = await res.json();
  console.log(
    JSON.stringify(
      {
        valid: Boolean(body.valid),
        mode: "remote-api",
        verifyUrl: json.verifyUrl || `${DEFAULT_API_BASE}/verify`,
        receiptId: json.receiptId,
        deliveredAtUtc: json.deliveredAtUtc,
        manifestHash: json.manifestHash,
      },
      null,
      2,
    ),
  );
  process.exit(body.valid ? 0 : 2);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
