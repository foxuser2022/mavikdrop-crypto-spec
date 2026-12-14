# Mavik Drop Cryptographic & Framing Specification (v1)

**Canonical Home:** [https://mavikdrop.com/](https://mavikdrop.com/)  
**Public Receipt Verifier:** [https://mavikdrop.com/verify](https://mavikdrop.com/verify)

This document specifies the client-side cryptography, binary chunk framing, DTLS safety verification, transport fallback handling, and Ed25519 delivery receipt verification used across Mavik Drop Web (Web Crypto API) and Mobile (Dart/Flutter Isolate E2EE).

---

## 1. Key Derivation & Room Pairing

Mavik Drop derives a `256`-bit `AES-GCM` symmetric content key (`K_room`) strictly on the sender and recipient devices. The signaling server never receives `K_room`, the URL `#fragment`, the 4-digit pairing PIN, or any custom room password.

### 1.1 Direct Share-Link Mode (URL `#fragment`)

1. The sender generates a random `256`-bit `AES-GCM` key `K_room` using `crypto.subtle.generateKey` (Web) or `AesGcm.with256bits().newSecretKey()` (Mobile).
2. `K_room` is exported as raw bytes (`32` bytes) and encoded as **unpadded base64url** (`+` -> `-`, `/` -> `_`, trailing `=` stripped).
3. The share URL embeds the key exclusively in the URI fragment:
   ```text
   https://mavikdrop.com/?room=<roomId>#<base64url(K_room)>
   https://mavikdrop.com/?request=<roomId>#<base64url(K_room)>
   ```
4. Recipients decode `#<base64url(K_room)>` locally in browser/app memory.

### 1.2 Short-Code + 6-Digit PIN Pairing

When pairing via a 6-character lookup code (e.g., `7K9-M2P`) and 6-digit PIN:

1. Normalize `cleanCode`: strip non-alphanumeric characters and uppercase (`^[A-Z0-9]{6}$`).
2. Generate a random 6-digit numeric PIN (`100000..999999`) via CSPRNG.
3. Derive `K_room` locally using **PBKDF2-HMAC-SHA256**:
   - **Input keying material:** UTF-8(`${cleanCode}:${pin.trim()}`)
   - **Salt:** UTF-8(`MavikDrop-ShortCode-v1-${cleanCode}`)
   - **Iterations:** `300,000`
   - **Hash:** `SHA-256`
   - **Derived key:** `256`-bit `AES-GCM`

### 1.3 Custom Room Password Protection (Pro / Business)

When a sender sets a custom room password (`password`, minimum 6 characters):

1. Generate a random `32`-byte salt `S_frag` (`base64url` encoded into the URL `#fragment`).
2. Derive the room key `K_room` locally using **PBKDF2-HMAC-SHA256**:
   - **Input keying material:** UTF-8(`password`)
   - **Salt:** raw `32` bytes decoded from `S_frag`
   - **Iterations:** `600,000`
   - **Hash:** `SHA-256`
   - **Derived key:** `256`-bit `AES-GCM`
3. Compute a zero-knowledge password verifier token stored on the signaling room:
   ```text
   verifier = base64url(IV_12B) + "." + base64url(AES_GCM_256(K_room, IV_12B, "MAVIKDROP_PW_VERIFIER_v1"))
   ```
4. Recipients enter `password`, derive `K_room`, and decrypt `verifier` locally before attempting chunk decryption. Incorrect passwords fail locally without server password knowledge.

---

## 2. Binary Chunk Framing & AEAD Encryption

Files are split into sequential chunks of `CHUNK_SIZE = 65,536` bytes (`64 KiB`, with a minimum of `1` chunk for `0`-byte files).

Each chunk is encrypted independently with `AES-GCM-256` and a fresh CSPRNG `96`-bit (`12`-byte) Initialization Vector (`IV`), prefixed with an `18`-byte binary header:

```text
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|       fileIndex (uint16BE)    |       chunkIndex (uint32BE    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|   ...chunkIndex cont.)        |                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+                               +
|                         96-bit IV (12 bytes)                  |
+                               +-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                               |                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+                               +
|       AES-GCM-256 Ciphertext + 128-bit GCM Auth Tag           |
|              (plaintextLength + 16 bytes)                     |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

### Field Definitions

| Offset | Length | Type | Description |
| :--- | :--- | :--- | :--- |
| `0` | `2` bytes | `uint16` (Big-Endian) | Zero-based file index within the batch manifest (authenticated as AAD) |
| `2` | `4` bytes | `uint32` (Big-Endian) | Zero-based chunk index within the file (authenticated as AAD) |
| `6` | `12` bytes | `uint8[12]` | Fresh random `96`-bit AES-GCM IV (`nonce`) |
| `18` | `N + 16` bytes | `bytes` | AES-GCM-256 ciphertext followed by the 16-byte authentication tag (bound to bytes `0..5` AAD) |

Any chunk whose GCM tag or header AAD fails verification is rejected immediately prior to writing to local storage (OPFS / SQLite).

---

## 3. DTLS Mutual Safety Verification

To allow peers to confirm there is no active person-in-the-middle modifying WebRTC SDP DTLS certificates:

1. Both peers extract the `a=fingerprint:<alg> <hex>` value from their local and remote WebRTC SDP descriptions and normalize to uppercase.
2. Sort the two fingerprints lexicographically: `[fpA, fpB] = [localFp, remoteFp].sort()`.
3. Compute the `SHA-256` digest of UTF-8(`${roomId}::${fpA}|${fpB}`). Let `H` be the `32`-byte digest:
   - **6-Digit Numeric Code:** `((H[0] << 16) | (H[1] << 8) | H[2]) % 1_000_000`, zero-padded to 6 digits and formatted as `XXX XXX`.
   - **4-Emoji Fingerprint:** `[E[H[3] % 16], E[H[4] % 16], E[H[5] % 16], E[H[6] % 16]]` joined by spaces, where `E` is:
     `["🛡️", "🔑", "🧭", "🏔️", "⚡", "🌿", "⚓", "🔭", "💎", "🛰️", "🦊", "🌊", "🔥", "🎯", "🧩", "🕊️"]`.

Both devices display identical digits and emojis when the DTLS key exchange is uncompromised.

---

## 4. Transport Modes & Zero-Knowledge Relays

1. **Direct WebRTC P2P (`lan_direct` / `p2p_direct`):** Ordered `RTCDataChannel`s (`file-stream` for binary chunk frames, `control-sync` for JSON control packets) over DTLS 1.3.
2. **Ephemeral TURN Relay (`turn_relay`):** For paid tiers behind symmetric NAT/firewalls, Coturn credentials are issued with a 6-hour TTL using `HMAC-SHA1` (`use-auth-secret`) over `${expiryTimestamp}:${tier}:${peerId}`.
3. **WebSocket Encrypted Relay (`ws_relay`):** If ICE fails or times out after `10` seconds, the exact `18`-byte-framed AES-GCM packets are base64-encoded and forwarded inside `RELAY_CHUNK` envelopes.
4. **Encrypted Offline Dead-Drop (`deaddrop`, Pro 50 GB / Business 250 GB):** Raw `18`-byte-framed AES-GCM ciphertext blobs are uploaded via `PUT /api/deaddrop/:roomId/chunks/:fileIndex/:chunkIndex` and deleted automatically upon room expiration (`7` days Pro / `30` days Business).

In all relay and vault modes, infrastructure sees only ciphertext authenticated with `K_room`.

---

## 5. Canonical Manifest Hashing & Ed25519 Delivery Receipts

Business-tier transfers issue cryptographically signed delivery receipts upon transfer completion (`TRANSFER_COMPLETE` -> `DELIVERY_RECEIPT`).

### 5.1 Canonical Manifest Hash

Both sender/server (`Node.js`) and client (`WebCrypto` / `Dart`) compute the identical `SHA-256` hex digest over a canonical JSON serialization with fixed key order:

```json
{
  "batchId": "<string>",
  "totalSize": 123456,
  "files": [
    {
      "fileIndex": 0,
      "name": "example.pdf",
      "size": 123456,
      "totalChunks": 2
    }
  ]
}
```

- `manifestHash = lowercaseHex(SHA-256(UTF-8(JSON.stringify(canonical))))`
- Notice `fileId`, `relativePath`, `mimeType`, and `chunkSize` are intentionally excluded from the canonical hash object so cross-platform clients produce byte-identical JSON.

### 5.2 Ed25519 Receipt JSON Schema

```json
{
  "receiptId": "rcpt_xxxxxxxxxxxx",
  "roomId": "xxxxxxxxxx",
  "peerId": "rx_xxxxxxxx",
  "deliveredAtUtc": "2026-12-13T00:00:00.000Z",
  "totalFiles": 1,
  "totalBytes": 123456,
  "cipherSuite": "AES-GCM-256 + DTLS 1.3",
  "manifestHash": "<64-char lowercase SHA-256 hex>",
  "clientHashMatched": true,
  "verifyUrl": "https://mavikdrop.com/verify",
  "signature": "<base64 Ed25519 signature>"
}
```

### 5.3 Ed25519 Signing Payload

The Ed25519 signature is computed directly over the pipe-delimited UTF-8 canonical string (Ed25519 Pure / EdDSA with `null` digest parameter in `node:crypto`):

```text
signingPayload = UTF-8(
  [
    receiptId,
    roomId,
    peerId,
    deliveredAtUtc,
    String(totalFiles),
    String(totalBytes),
    cipherSuite,
    manifestHash
  ].join("|")
)
```

### 5.4 Public Verification (`/verify`)

Every Business-tier `.json` receipt includes `"verifyUrl": "https://mavikdrop.com/verify"` so any recipient, legal counsel, or compliance auditor can verify authenticity via:

- **Web UI:** [https://mavikdrop.com/verify](https://mavikdrop.com/verify)
- **HTTP API:** `POST https://mavikdrop.com/api/receipts/verify` with JSON body `{ "receipt": <receiptObject> }`, returning `{ "valid": true | false }`.

---

## 6. Trust Boundaries & Honest Limitations

- **What signaling sees:** Ephemeral `roomId`, optional 6-character lookup code, manifest metadata (file names, relative paths, sizes, MIME types, chunk counts), WebRTC SDP/ICE descriptors, and optional LAN radar subnet grouping.
- **What signaling never sees:** Plaintext file bytes, `K_room`, URL `#fragment` keys, 4-digit PINs, or custom room passwords.
- **Endpoint assumption:** Browser-side encryption cannot protect against compromised sender/recipient devices or malicious browser extensions. Share links containing `#fragment` keys should be sent over trusted channels or protected with a custom room password.
