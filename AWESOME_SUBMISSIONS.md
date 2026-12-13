# Publishing to GitHub & Awesome Lists

Because GitHub CLI (`gh`) and git remotes are not configured on this machine, follow these steps once you are signed in to your GitHub account.

---

## 1. Publish This Open Spec as a Public GitHub Repository

1. Create a new public repository on GitHub named **`mavikdrop-crypto-spec`** (empty, without README/license since they are already here).
2. From this `open-spec` directory, initialize and push:

```bash
cd open-spec
git init -b main
git add .
git commit -m "docs: publish Mavik Drop AES-GCM-256 + Ed25519 receipt open spec"
git remote add origin https://github.com/foxuser2022/mavikdrop-crypto-spec.git
git push -u origin main
```

3. Set the repository About description and website:
   - **Description:** `Open zero-knowledge AES-GCM-256 + URL #fragment architecture and Ed25519 delivery receipt verification specification for Mavik Drop.`
   - **Website:** `https://mavikdrop.com/`
   - **Topics:** `cryptography`, `webrtc`, `e2ee`, `aes-gcm`, `ed25519`, `zero-knowledge`, `p2p-file-sharing`

---

## 2. Submitting to `awesome-privacy` (`pluja/awesome-privacy`)

> **Important Note on `awesome-privacy` Guidelines:** `awesome-privacy` lists privacy-respecting **open-source** services/tools (or audited/transparent privacy tools depending on category). If you publish only the spec repository without open-sourcing the web/server client, `awesome-privacy` reviewers may ask for the full client source repository. Link clearly to both the app (`https://mavikdrop.com/`) and your public spec/source repository.

Suggested entry under **File Sharing**:

```markdown
- [Mavik Drop](https://mavikdrop.com/) - Zero-knowledge peer-to-peer file and folder transfer in the browser using WebRTC DTLS + AES-GCM-256 (`#fragment` keys), PBKDF2 pairing/passwords, and verifiable Ed25519 delivery receipts. ([Crypto Spec](https://github.com/foxuser2022/mavikdrop-crypto-spec))
```

Steps:
1. Fork `https://github.com/pluja/awesome-privacy`.
2. Edit `README.md` (File Sharing section, alphabetical order) and ensure `awesome-privacy` contribution rules are met.
3. Open a Pull Request titled: `Add Mavik Drop (zero-knowledge WebRTC P2P file sharing)`.

---

## 3. Submitting to `awesome-selfhosted` (`awesome-selfhosted/awesome-selfhosted`)

> **Important Requirement for `awesome-selfhosted`:** `awesome-selfhosted` **strictly requires** the listed project repository itself to contain the full, runnable, OSI-licensed open-source self-hostable codebase (e.g. `server/`, `web/`, and `docker-compose.yml`), not only a documentation repository.
>
> - If you publish a **Self-Hosted Community / Enterprise repository** containing `server/`, `web/`, `coturn/`, and `docker-compose.yml` under an OSI-approved license (such as AGPL-3.0, Apache-2.0, or MIT), you can submit that repository to `awesome-selfhosted` under **File Transfer - Single-click & drag-n-drop upload / Peer-to-peer filesharing**.
> - If the application source remains closed-source and only `open-spec` is public, **skip `awesome-selfhosted`** (it will be rejected by their automated linter/maintainers) and target `awesome-privacy` / cryptography & WebRTC resources instead.

Suggested `awesome-selfhosted` entry (only if publishing the runnable self-hosted repo with `docker-compose.yml`):

```markdown
- [Mavik Drop](https://mavikdrop.com/) - Direct browser-to-browser encrypted file and folder transfer over WebRTC with AES-GCM-256, Coturn fallback, and Ed25519 delivery receipts. ([Source Code](https://github.com/foxuser2022/<SELF_HOSTED_REPO>)) `MIT` `TypeScript/Docker`
```
