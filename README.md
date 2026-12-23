# crypto-lab-collision-vault

## What It Is

Collision Vault verifies **real, already-published hash collisions** for the broken hash
functions **MD5** (RFC 1321) and **SHA-1** (FIPS 180-4), and contrasts them with the
collision-resistant **SHA-256** (FIPS 180-4) and **SHA3-256** (FIPS 202). These are
cryptographic hash functions: unkeyed, public functions that map arbitrary input to a
fixed-size digest, whose core promise is *collision resistance* — it should be infeasible
to find two different inputs with the same digest. MD5 (Wang & Yu, EUROCRYPT 2005) and SHA-1
(SHAttered, 2017) no longer hold that promise, and this demo recomputes digests live in the
browser over bundled, genuinely different file pairs to prove it. It does **not** find new
collisions — that is a massive offline computation — it verifies real ones and shows the
broken hash failing while the modern hashes keep the files apart.

## When to Use It

- **Use SHA-256 or SHA3-256 when you need collision resistance.** For a file integrity check,
  compare the computed digest with an expected digest obtained from a trusted source, such as a
  signed release manifest. [RFC 9530 §§6.1–6.3](https://www.rfc-editor.org/rfc/rfc9530.html#section-6.1)
  explains the corresponding trust boundary for HTTP digest fields.
- **Distinguish collisions from second preimages.** The SHAttered paper demonstrates a prepared pair
  with the same SHA-1 digest. Matching an independently fixed file is a separate second-preimage problem.
- **Adversarial deduplication or version control identity → SHA-256/SHA-3.** This is exactly
  why Git is migrating object IDs off SHA-1.
- **Legacy, non-security checksums → MD5 or CRC are acceptable only as error detection,**
  never as a defense against an attacker who can craft inputs.
- **Teaching, auditing, or convincing a stakeholder *why* hash choice matters → this demo,**
  which makes "two different files, one digest" concrete and verifiable.
- **When NOT to use MD5 or SHA-1:** never for any security purpose — certificates,
  signatures, integrity against an adversary, or deduplication. Chosen-prefix collisions
  enabled a rogue CA certificate (2008) and the Flame espionage malware (2012).
- **Do NOT** treat this as production code — it is a teaching demo that verifies known collisions, not a hardened hashing or file-integrity library.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-collision-vault](https://systemslibrarian.github.io/crypto-lab-collision-vault/)**

Pick a real collision pair and watch a broken hash produce one digest for two different
files, computed live in your browser, while SHA-256 and SHA3-256 keep them distinct. This
demo is about **hashing only — there is no encryption or decryption.** Controls include the
collision-pair selector (SHAttered SHA-1 PDFs, MD5 identical-prefix, MD5 chosen-prefix), a
byte-diff viewer and whole-file minimap, the broken-hash digest panel, an
identical-vs-chosen-prefix explainer, a block-by-block trace of the hash's internal state
showing the two files' chaining values diverge and get forced back together by the crafted
blocks, the SHA-256/SHA-3 resistance contrast, a verification ledger, a one-byte "tamper"
experiment that breaks the collision, a "mint your own colliding pair" panel that appends bytes
you type to both halves and recomputes — turning the published pair into a brand-new collision
at a digest that did not exist before you pressed the button — and a keyboard-driven presenter
mode.

Beside those pairs sits a 2026 exhibit with a different mechanism: **Neulaser**, a first-round
candidate in China's NGCC hash competition, where two different one-block messages collide because
the state update is not injective. The panel re-runs the published 175,493-evaluation search, shows
the two internal states differing in one word and then identical after a single update, hashes both
messages in full, and offers a one-bit negative control. See *Neulaser (NGCC round one)* below.

That extension panel first measures the three conditions that make a pair *suffix-closed* (equal
lengths, equal un-padded chaining values after the last complete 64-byte block, identical tail
bytes), predicts the outcome from them, and only then hashes; the verdict is a function of the
prediction and the measured digests, and says so loudly if the two ever disagree. Appending
different bytes to the two halves, or to only one of them, breaks the collision — both are
selectable, and both are asserted in the browser suite. This is *not* the length-extension
attack (which forges `H(secret || m || pad || ext)` without the secret); nothing here is secret.

## What Can Go Wrong

- Using MD5 or SHA-1 for any adversarial integrity purpose: practical chosen-prefix collisions let an attacker craft two different files with the same digest, which is how a rogue CA certificate (2008) and the Flame malware (2012) were signed.
- Relying on a hash's collision strength for password storage: collision resistance is the wrong property, and a fast hash only speeds up brute force — use a password KDF instead.
- Length-extension on Merkle–Damgård hashes (MD5, SHA-1, SHA-256): building a MAC as `H(secret || message)` is forgeable; use HMAC.
- Confusing collision resistance with preimage resistance: practical collisions in MD5 and SHA-1 do not imply a practical way to invert a digest of the full padded hash. Do not use either hash where collision resistance is required.
- **Reduced MD5 is a different target.** [Tim Cotten, ePrint 2026/3229](https://opencryptology.org/2026/3229) (preprint revised 9 December 2026) reports a preimage result for the 31-step MD5 compression function with a fixed chaining value. It does not show inversion of a properly padded 31-step hash or of full 64-step MD5.
- Truncating a strong digest too aggressively drops collision security below the birthday bound and can reopen collision risk.

## Real-World Usage

- Git is migrating its object identifiers from SHA-1 to SHA-256 specifically because adversarial SHA-1 collisions are now practical.
- X.509 certificates and Certificate Transparency logs use SHA-256; CAs and browsers deprecated MD5- and SHA-1-based certificate signatures.
- Content addressing and deduplication systems use SHA-256 to give files stable, collision-resistant identities.
- Software distribution can verify SHA-256 or SHA3-256 digests against authenticated release metadata.
- Code signing and TLS handshakes moved off MD5/SHA-1 to SHA-256-family hashes as the broken functions fell.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-collision-vault
cd crypto-lab-collision-vault/demos/collision-vault
npm install
npm run dev
```

No environment variables are required. Everything runs client-side with no backend.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Native TypeScript and lint tooling

The build and CI run native TypeScript 7.0.2 through `tsc`. ESLint still needs
a JavaScript compiler API, so the lock uses Microsoft's
[official side-by-side aliases](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-60):
`@typescript/native` supplies the native compiler, while the `typescript`
compatibility wrapper 6.0.2 exposes the locked TypeScript 6.0.3 JavaScript API.
The separate `tsc6` executable is not used for the build. The existing Node
types are explicit for the included file-reading test fixtures; TypeScript 7
no longer includes installed ambient packages automatically. DOM, WebWorker,
strict checks, and the publish-request controls remain enabled.

`npm run test:tooling` checks the real native compiler and API, all 44 existing
lint scopes and five ignored output directories, and positive/negative
compiler and lint behavior. `npm run lint` runs those controls before the
existing ESLint command.

## Reduced-round research context

The live demo links [2026/232](https://eprint.iacr.org/2026/232) and [2026/1120](https://eprint.iacr.org/2026/1120), distinguishes reported reduced-round results from standard full-round SHA-2, and identifies the September result as a preprint. The separate verifier below now checks the supplied Table 2 36-step pair under explicit compression conventions, with independent checks and full SHA-256 contrast.


## Published reduced-SHA-256 pair

The separate research panel now recomputes the two-block, 36-step collision in Table 2 (p. 14) of [Li et al., ePrint 2026/1120, revised 9 September 2026](https://eprint.iacr.org/2026/1120). It uses the standard SHA-256 IV, big-endian words, steps 0–35 and feed-forward after each block, without appending padding for the reported table value. This is not the appendix’s semi-free-start example. Standard WebCrypto SHA-256 hashes both complete 128-byte messages with normal padding and produces different digests.

The fixture records the original source, mirror retrieval URL and PDF SHA-256 fingerprint. The original PDF endpoint returned HTTP403; the matching revision was retrieved from the ePrint mirror. Only the extracted technical data is bundled, not the PDF. Reproduce the independent check with `python3 demos/collision-vault/tools/verify-sha256-research.py`; CI gates it alongside the TypeScript tests. Tests include all 1,024 one-bit mutations, incorrect round/IV/padding controls, and full 64-step compression cross-checks against independent noble SHA-256 at padding boundaries. The browser computes every displayed result and offers mutation and wrong-round controls. It verifies the pair rather than running the attack search or reproducing its complexity estimates.

## Neulaser (NGCC round one)

*As of November 2026, NGCC is in its first round; the ICCS proposal pages list Round 1 candidates only (checked 18 November 2026). Nothing in round one is standardized or deployed, and candidates can be revised between rounds.*

NGCC (Next-generation Commercial Cryptographic Algorithms) is an open competition run by China's Institute of Commercial Cryptography Standards (ICCS) on the NIST model. Its 35 first-round hash candidates were published on 20 September 2026. Open first rounds exist to find problems early, and NIST's rounds lost candidates the same way.

The exhibit covers one finding against one candidate, **Neulaser v2** (specification dated 30 June 2026; round-one package `Neulaser.zip`, SHA-256 `ffa76faaf6ae1c939ef6b1a726d6bcef19f0f0df63daddfe74a82e2831c4c6b3`).

**The mechanism.** MD5 and SHA-1 collisions follow differential paths: two chaining values differ, and crafted blocks steer them back together. Neulaser's collision needs no steering. Each 16-word module shifts words 1 to 15 down and computes one new word from a local feedback function; the old first word reaches the next state only through that feedback value. Two different first words, `00002743` and `0002ad84`, give the same feedback value `8c41db68`. Two messages that differ only in that word therefore load two different states that become one state after a single update, and stay equal through every later round.

**What the panel computes, and where each figure comes from.** All references are to Yuan, Wu, Wei, Shen, Liu and Zhang, [*Structural Analysis of Seven Hash Functions Submitted to the NGCC*](https://eprint.iacr.org/2026/2152).

| Shown on the page | Source |
|---|---|
| Feedback formula, `p = 4294967291`, the functions `F`, `L1`, `L2` and the S-box | Section 4.1, equations (9) to (11) |
| The intermediate table (`U_F`, `V_F`, `L1`, `L2`, `S(.)`, `F = 87595425` and `368eade4`, `8193x mod p = 04e88743` and `55b32d84`) | Section 4.1, the two tables |
| First repeat at `x = 0002ad84` against `00002743`, after 175,493 evaluations | Section 4.1, "Finding the two constants" |
| The state update and the one-word-then-none difference | Section 4.2, equation (12) and Proposition 2; Appendix A.1 |
| `(n, k, B_n/8, d_n)` = (512, 3, 120, 56), (768, 4, 152, 88), (1024, 5, 184, 120); the messages `00^d_n ‖ BE32(x) ‖ 00^60`; the hash mode | Section 4.3, the parameter table, equation (13) and Corollary 3 |
| IV formula, output words, and the three common digests | Appendix A.1 and A.2 |

The public tracker records the same finding as [hash-21-1](https://ngcc.dev/reports/hash-21.html) (dated 22 September 2026, credited to a report on the ICCS hash forum). A second, unrelated Neulaser state merger (hash-21-2) is not shown.

**How the implementation was written and checked.** `src/research/neulaser.ts` was written from the analysis above and from the v2 specification. The round-one reference code carries no licence and none of it was copied; only the specification and the test-vector values were read from the package. Three things it is checked against, none of them this code:

- the analysis: the intermediate table, the search count and the three digests;
- the specification: the 34 IV words (Section 2.3), two S-box rows (Section 4.1.4, Table 2) and the padding rule (Section 2.1);
- the official known-answer tests: 33 short records and six 2^23-bit records are bundled in `src/__tests__/fixtures/neulaser-official-kat.json`, each file identified by its canonical SHA-256, which matches `hash-21/kat.sha256` in [ngcc-harness](https://github.com/ngcc-dev/ngcc-harness) at commit `ee68a922b690c9e6309183a325befb707eee2a96`.

Before the subset was chosen, the implementation was run once against every record of the three `KAT_2_12` files (4,097 records each, 12,291 in total) and reproduced all of them. `tools/verify-neulaser.py` is a second implementation in Python that shares no code with the TypeScript one and re-derives every fixture value; CI runs it. Reproduce it with `python3 demos/collision-vault/tools/verify-neulaser.py`.

**One convention the specification leaves open.** It does not say how the chaining value and message block become state words. Both submitted implementations load them directly as big-endian 32-bit words with no reduction modulo `p`, and the analysis states its result for that rule. The official known-answer tests confirm it. Reading the final feedback reduction as modulo 2^32, or leaving it unreduced, reproduces none of the 33 bundled short records.

**What this is not.** It is not a break of any deployed hash, it does not bear on SHA-256, SHA-3 or SM3, and it is not a statement about the other NGCC candidates. The panel verifies a published pair and re-runs a published 175,493-step search; it does not find new collisions.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Iterated hash design.** Ivan Bjerre Damgård. A Design Principle for Hash Functions. Advances in Cryptology — CRYPTO '89 Proceedings, Lecture Notes in Computer Science, Springer, 1990, pp. 416–427. [doi:10.1007/0-387-34805-0_39](https://doi.org/10.1007/0-387-34805-0_39). Builds a hash function for messages of any length by applying a fixed-size compression function block by block, the chaining structure that MD5, SHA-1 and SHA-256 share and whose values panel 5 traces for the MD5 and SHA-1 pairs until the two files' states meet.
- **MD5 specification.** Ronald L. Rivest. The MD5 Message-Digest Algorithm. RFC 1321, RFC Editor, 1992. [doi:10.17487/rfc1321](https://doi.org/10.17487/rfc1321). Defines MD5, which takes a message of any length and outputs a 128-bit digest; in each of the lab's two MD5 pairs, the two files share one such digest.
- **MD5 collision attack.** Xiaoyun Wang, Hongbo Yu. How to Break MD5 and Other Hash Functions. Advances in Cryptology – EUROCRYPT 2005, Lecture Notes in Computer Science, Springer, 2005, pp. 19–35. [doi:10.1007/11426639_2](https://doi.org/10.1007/11426639_2). Publishes the attack behind the first practical MD5 collisions, announced in 2004; the lab cites it as the source of its 128-byte MD5 identical-prefix pair.
- **MD5 chosen-prefix collisions.** Marc Stevens, Arjen K. Lenstra, Benne de Weger. Chosen-Prefix Collisions for MD5 and Colliding X.509 Certificates for Different Identities. Advances in Cryptology – EUROCRYPT 2007, Lecture Notes in Computer Science, vol. 4515, Springer, 2007, pp. 1–22. [doi:10.1007/978-3-540-72540-4_1](https://doi.org/10.1007/978-3-540-72540-4_1). Collides MD5 messages whose different prefixes were chosen in advance and uses this for two X.509 certificates with different identities; it is the attack class of the lab's MD5 chosen-prefix pair, the stronger kind that panel 4 contrasts with identical-prefix.
- **SHA function specifications.** National Institute of Standards and Technology (US). Secure Hash Standard (SHS). FIPS 180-4, NIST, 2015. [doi:10.6028/NIST.FIPS.180-4](https://doi.org/10.6028/NIST.FIPS.180-4). The defining SHA-1 and SHA-256 function reference.
- **First SHA-1 collision (SHAttered).** Marc Stevens, Elie Bursztein, Pierre Karpman, Ange Albertini, Yarik Markov. The First Collision for Full SHA-1. Advances in Cryptology – CRYPTO 2017, Lecture Notes in Computer Science, Springer, 2017, pp. 570–596. [doi:10.1007/978-3-319-63688-7_19](https://doi.org/10.1007/978-3-319-63688-7_19). Reports the first collision for the full SHA-1, two different PDF files with one SHA-1 digest: the pair that the SHAttered selection in this lab hashes live.
- **SHA-3 specification.** National Institute of Standards and Technology (US). SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions. FIPS 202, 2015. [doi:10.6028/NIST.FIPS.202](https://doi.org/10.6028/NIST.FIPS.202). The defining SHA3-256 function reference.
- **Reduced-round SHA-256 collisions.** Zhuolong Zhang, Muzhou Li, Lei Gao, Meiqin Wang. Collision Attacks on SHA-256 up to 37 Steps with Improved Trail Search. Advances in Cryptology – EUROCRYPT 2026, Lecture Notes in Computer Science, Springer, 2026, pp. 91–120. [doi:10.1007/978-3-032-25333-0_4](https://doi.org/10.1007/978-3-032-25333-0_4). Gives collision attacks on SHA-256 reduced to at most 37 of its 64 steps, not on the full hash; it is the EUROCRYPT 2026 work that the reduced-round SHA-2 section links as ePrint 2026/232.

<!-- END GENERATED FURTHER READING -->

The page and this list share `demos/collision-vault/src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](demos/collision-vault/docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Hash Zoo](https://systemslibrarian.github.io/crypto-lab-hash-zoo/)
- [Babel Hash](https://systemslibrarian.github.io/crypto-lab-babel-hash/)
- [Merkle Vault](https://systemslibrarian.github.io/crypto-lab-merkle-vault/)
- [World Hashes](https://systemslibrarian.github.io/crypto-lab-world-hashes/)
- [MAC Race](https://systemslibrarian.github.io/crypto-lab-mac-race/)

<!-- END GENERATED RELATED DEMOS -->
