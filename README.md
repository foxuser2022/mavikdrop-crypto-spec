# Mavik Drop — Open Cryptography, Framing & Verification Specification

[![Mavik Drop](https://img.shields.io/badge/Mavik%20Drop-mavikdrop.com-1B5EB8)](https://mavikdrop.com/)
[![Public Verifier](https://img.shields.io/badge/Verify%20Receipts-mavikdrop.com%2Fverify-00C4B4)](https://mavikdrop.com/verify)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](./LICENSE)

This repository publishes the **open cryptographic protocol, binary framing, and Ed25519 delivery receipt verification specification** for **[Mavik Drop](https://mavikdrop.com/)** — a zero-knowledge, browser-and-mobile peer-to-peer file transfer platform with zero unencrypted cloud storage.

> **Live Service:** [https://mavikdrop.com/](https://mavikdrop.com/)  
> **Public Receipt Verifier:** [https://mavikdrop.com/verify](https://mavikdrop.com/verify)  
> **Architecture Deep-Dive:** [How We Built a P2P File Transfer App That Resumes After Wi-Fi Drops Without Cloud Storage (Dev.to)](https://dev.to/fox_vision_tech/how-we-built-a-peer-to-peer-file-transfer-app-that-resumes-after-wi-fi-drops-without-cloud-storage-53li)

---

## Architecture Highlights

- **URL `#fragment` Key Isolation:** 256-bit `AES-GCM` transfer keys live after the `#` fragment in share URLs. Per HTTP specification, browsers never send URL fragments to web servers.
- **Zero-Knowledge Pairing & Password Locks:**
  - **6-Character Code + 4-Digit PIN:** Derives the 256-bit key locally via `PBKDF2-HMAC-SHA256` (`300,000` iterations).
  - **Custom Room Passwords (Pro / Business):** Derives a hardened key via `PBKDF2-HMAC-SHA256` (`600,000` iterations) salted with the raw URL `#fragment` bytes, verified locally via an encrypted `MAVIKDROP_PW_VERIFIER_v1` AEAD token.
- **18-Byte Authenticated Chunk Framing:** Every `64 KiB` chunk carries a big-endian `(fileIndex, chunkIndex)` header and a fresh `96`-bit random `IV`, encrypted with `AES-GCM-256`.
- **DTLS Mutual Safety Verification:** Both peers derive a matching **6-digit + 4-emoji Safety Code** from their live WebRTC DTLS certificate fingerprints and `roomId` to detect MitM interference.
- **Audit-Ready Ed25519 Delivery Receipts:** Business-tier transfers issue cryptographically signed `.json` receipts binding the canonical `SHA-256` manifest hash and UTC delivery timestamp, verifiable publicly at **[https://mavikdrop.com/verify](https://mavikdrop.com/verify)**.

---

## Repository Contents

| File | Description |
| :--- | :--- |
| [`SPEC.md`](./SPEC.md) | Full normative specification (key derivation, 18B framing, DTLS safety code, fallback relays, canonical manifest hash, and Ed25519 receipts) |
| [`SELF_HOSTING.md`](./SELF_HOSTING.md) | Docker Compose deployment architecture (Signaling/Relay + Redis + Web + Coturn TURN) |
| [`verify-receipt.mjs`](./verify-receipt.mjs) | Zero-dependency Node.js (`>=22`) CLI to verify Ed25519 `.json` receipts and compute canonical manifest hashes |
| [`AWESOME_SUBMISSIONS.md`](./AWESOME_SUBMISSIONS.md) | Ready-to-use GitHub publishing commands and `awesome-privacy` / `awesome-selfhosted` submission notes |
| [`LICENSE`](./LICENSE) | MIT License |

---

## Quick Verification Example

Verify a Business-tier `.json` delivery receipt from the command line using Node.js 22+:

```bash
node verify-receipt.mjs verify ./MavikDrop-Receipt-rcpt_example.json
```

Or verify any `.json` receipt directly in your browser at **[https://mavikdrop.com/verify](https://mavikdrop.com/verify)**.
