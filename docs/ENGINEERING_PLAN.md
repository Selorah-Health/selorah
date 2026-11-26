# Selorah Platform Engineering Plan

**Status:** Draft for founder/legal review — pre-production / controlled pilot
**Date:** 25 November 2026
**Scope:** Patient-owned record platform + multi-tenant Hospital EMR / Provider Portal
**Team assumption:** 6 engineers (2 backend, 2 frontend, 1 platform/security, 1 full-stack integrations) + fractional DPO/legal counsel

> **Legal status gate.** Selorah has not completed NDPC registration, the DPIA, FHIR conformance certification, or clinical governance sign-off. Until those are complete this plan assumes **no real patient data in production**. `PHI_MODE=off` is the default in every environment except the approved pilot. All consent copy, retention rules, and audit controls below are written to be *compliance-ready*, not to assert compliance.

---

## 0. Repository reality check (do this before anything else)

The plan is grounded in what is actually in the repo, not the marketing description.

| Claim | Reality in repo | Consequence |
|---|---|---|
| Next.js 14 App Router | `frontend/` is a **Vite 8 + React 19 + react-router** SPA. `next` is present as a dependency but not used as the app framework. | Do not build the hospital portal into this SPA. Add a real Next.js app for the portal; migrate the patient app later. |
| Turborepo monorepo | Root `package.json` uses npm `workspaces: ["frontend"]`; `backend/` and `blockchain/` are **not** workspace members and carry their own `package-lock.json`. | Three lockfiles, three install paths. Must be unified. |
| npm | Root, `backend/`, `blockchain/` each have `package-lock.json`; CI and docs use `npm`/`npx`. | pnpm migration is a hard prerequisite for workspace consistency. |
| FHIR / consent / provenance | No FHIR resources, no consent tables, no provenance, no audit hash chain. `medical_records` is a flat file table; `shared_links` is a raw UUID token. | These are greenfield. Build them as a governed core, not as features on top of `medical_records`. |
| Multi-tenant hospitals | No `organizations` or membership model. | Greenfield. |

### 0.1 Required pnpm migration (Week 0, non-negotiable)

**Why pnpm:** content-addressable store + hardlinks means one copy of each package version across all workspaces (typically 50–70% less disk than npm), installs and CI restores are materially faster, and strict `node_modules` isolation stops phantom dependencies that break production builds. `pnpm --filter` also gives deterministic per-app builds, which matters once there are four apps and shared packages.

**Step-by-step:**

1. Rename workspace packages so names are unique. pnpm refuses duplicate names, and today root and `frontend` are both `"selorah"`.
   - root → `"selorah-workspace"` (private)
   - `frontend` → `"@selorah/patient"`
   - `backend` → `"@selorah/api"`
   - `blockchain` → `"@selorah/contracts"`
   - new: `@selorah/hospital`, `@selorah/admin`, `@selorah/shared`, `@selorah/fhir`, `@selorah/consent`
2. Add `pnpm-workspace.yaml` at the root:
   ```yaml
   packages:
     - "frontend"
     - "backend"
     - "blockchain"
     - "apps/*"
     - "packages/*"
   onlyBuiltDependencies:
     - esbuild
     - "@swc/core"
     - playwright
     - hardhat
     - keccak
     - secp256k1
     - bufferutil
     - utf-8-validate
   ```
   pnpm 10 blocks lifecycle scripts by default. Without this list, `esbuild`, Hardhat, and Playwright installs silently break.
3. Add `.npmrc`:
   ```ini
   auto-install-peers=true
   strict-peer-dependencies=false
   prefer-workspace-packages=true
   link-workspace-packages=true
   ```
4. Add to root `package.json`:
   ```json
   "packageManager": "pnpm@10.18.3",
   "engines": { "node": ">=20.11" }
   ```
   Remove the npm `workspaces` field.
5. Convert the existing lockfile once: `pnpm import` (reads `package-lock.json`), then `pnpm install`. Delete all `package-lock.json` files and all `node_modules/` directories. Commit only `pnpm-lock.yaml`.
6. Rewrite scripts:
   ```json
   "dev:patient": "pnpm --filter @selorah/patient dev",
   "dev:hospital": "pnpm --filter @selorah/hospital dev",
   "dev:api": "pnpm --filter @selorah/api dev",
   "build": "pnpm -r --filter './packages/*' build && pnpm --filter @selorah/patient build",
   "typecheck": "pnpm -r exec tsc --noEmit",
   "lint": "pnpm -r lint",
   "test": "pnpm -r test"
   ```
7. CI (`.github/workflows/ci.yml`):
   ```yaml
   - uses: pnpm/action-setup@v4
     with: { version: 10 }
   - uses: actions/setup-node@v4
     with: { node-version: 20, cache: pnpm }
   - run: pnpm install --frozen-lockfile
   - run: pnpm --filter @selorah/patient exec tsc -p tsconfig.json --noEmit
   - run: pnpm --filter @selorah/patient build
   ```
8. Vercel: set **Root Directory = repository root** (not `frontend`, otherwise the workspace lockfile is invisible), Install Command `pnpm install --frozen-lockfile`, Build Command `pnpm --filter @selorah/patient build`, Output `frontend/dist`.
9. Docker: `corepack enable && corepack prepare pnpm@10.18.3 --activate`, then `pnpm fetch` and `pnpm install --offline --frozen-lockfile` for cache-efficient images.
10. Docs: replace every `npm run`, `npx`, and `npm install` in `README.md`, `docs/DEVOPS.md`, `docs/SUBDOMAINS_SETUP.md` with `pnpm`, `pnpm dlx`, and `pnpm install`. Use `pnpm dlx supabase` or add the Supabase CLI as a root devDependency.

**Acceptance:** fresh clone → `pnpm install --frozen-lockfile` → `pnpm build` → `pnpm typecheck` all pass on Linux and macOS; no `package-lock.json` remains; CI is green; Vercel preview deploys.

---

## 1. High-level architecture

### 1.1 Architectural position

Use a **modular monolith + workers**, not microservices. Six engineers cannot operate a service mesh. The consent engine, FHIR layer, provenance, and audit are *modules with hard interfaces*, deployable as one API and one worker fleet. The only genuinely separate runtime is the hospital Next.js app (edge middleware + server components) and the research compute environment.

**Key decision — Supabase stays as the system of record.** Do not put clinical data in a separate FHIR server at MVP. Consent must be enforced in the same transaction boundary as the data; splitting consent (Supabase) from records (external FHIR server) creates a distributed-authorization problem and a second audit surface. Use `@medplum/core` for FHIR types/validation and `fhirpath` for business rules, but keep Postgres + RLS as the enforcement point. Revisit a dedicated FHIR server (Medplum/HAPI) only when external EHR integration demands full FHIR search semantics — and then keep consent in Selorah's layer, not the FHIR server's.

**Key decision — blockchain does not enforce access.** On-chain access-control grants leak metadata (who accessed which patient, when) to every validator, have revocation latency, cost gas per grant, and conflict with erasure/rectification. Use Monad **only** to anchor Merkle roots of audit batches and consent receipts. Enforcement is off-chain, in Postgres RLS + the API policy layer. This is a deliberate reversal of the current "access-control smart contracts" direction and needs founder sign-off (see §7).

### 1.2 Components

- **Edge:** Cloudflare (WAF, bot management, rate limits, DDoS) → Vercel (wildcard `*.selorah.app`).
- **Apps:**
  - `apps/patient` — existing Vite SPA (incremental migration to Next.js only if SEO/SSR needs justify it).
  - `apps/hospital` — **new Next.js 15 App Router** app; edge middleware resolves tenant from host.
  - `apps/admin` — internal ops (tenant verification, break-glass review, audit search), Next.js, separate host `admin.selorah.app`, IP-allowlisted + SSO.
- **API:** `services/api` (Express/TypeScript, modular monolith): `identity`, `tenants`, `patients` (MPI), `fhir`, `consent`, `access-grants`, `documents`, `provenance`, `audit`, `research`, `payouts`, `integrations`, `notifications`.
- **Workers:** `services/worker` (BullMQ on Redis): malware scan, OCR/extraction, de-identification, exports, webhook delivery, anchoring, emails.
- **Data:** Supabase Postgres (primary), Supabase Storage (S3-compatible, SSE-KMS), Upstash Redis (cache/rate limit/queues), Postgres FTS + `pg_trgm` (search; no Elasticsearch at MVP).
- **Security services:** AWS KMS (KEK + org signing keys), Secrets Manager, S3 Object Lock bucket (WORM audit export), Monad anchoring contract.
- **Observability:** OpenTelemetry → Grafana Cloud; Sentry with PHI scrubbing; `pino` structured logs with a redaction allowlist.

### 1.3 Diagram

```mermaid
flowchart TB
  subgraph Edge
    CF[Cloudflare WAF / rate limit]
    V[Vercel wildcard *.selorah.app]
  end

  subgraph Apps
    PAT[Patient SPA]
    HOSP[Hospital Next.js app]
    ADM[Admin console]
  end

  subgraph API["API (modular monolith)"]
    GW[Access Gateway]
    CONSENT[Consent engine]
    FHIR[FHIR service]
    PROV[Provenance + signing]
    MPI[Patient identity / MPI]
    DOC[Documents]
    RES[Research + payouts]
    INT[Integrations]
  end

  subgraph Workers
    OCR[Scan / OCR / extract]
    DEID[De-identification]
    ANCHOR[Merkle anchor]
    HOOK[Webhooks / email]
  end

  subgraph Data
    PG[(Supabase Postgres + RLS)]
    ST[(Object storage SSE-KMS)]
    RD[(Redis)]
    WORM[(S3 Object Lock audit)]
  end

  KMS[AWS KMS]
  MONAD[(Monad: hashes only)]

  CF --> V
  V --> PAT & HOSP & ADM
  PAT & HOSP & ADM --> GW
  GW --> CONSENT
  GW --> FHIR
  GW --> MPI
  GW --> DOC
  GW --> RES
  FHIR --> PG
  CONSENT --> PG
  DOC --> ST
  RES --> PG
  OCR --> ST
  OCR --> PG
  DEID --> PG
  ANCHOR --> MONAD
  ANCHOR --> WORM
  PROV --> KMS
  CONSENT --> RD
  INT --> GW
  HOOK --> RD
```

**Trust boundaries:** browser → edge (untrusted input), edge → API (mTLS/JWT), API → Postgres (scoped DB role + RLS), API → KMS (IAM), worker → storage (scoped credentials). PHI never enters logs, analytics, or the blockchain.

---

## 2. Multi-tenancy and subdomain routing

### 2.1 Hostname model

| Host | Purpose | Indexed |
|---|---|---|
| `www.selorah.app` | marketing | yes |
| `app.selorah.app` | patient app | no |
| `{slug}.selorah.app` | hospital portal | no |
| `admin.selorah.app` | internal ops | no |
| `auth.selorah.app` | auth broker | no |
| `api.selorah.app` | API | no |

Do **not** use path routing. The existing `docs/SUBDOMAINS_SETUP.md` says "do not add a wildcard CNAME". That guidance was correct for a single SPA; it is now superseded. Add `*.selorah.app` as a wildcard domain in Vercel with a wildcard certificate, and keep the wildcard pointed at Vercel so no subdomain is dangling. Mitigations for the risks that guidance was protecting against are in §6.7.

### 2.2 Tenant resolution

`apps/hospital/middleware.ts` runs on every request:

1. Normalize host: lowercase, strip port, reject anything not ending in `.selorah.app` (except the apex and allowlisted hosts).
2. Extract `slug = host.split(".")[0]`.
3. Reject reserved slugs: `www`, `app`, `api`, `admin`, `auth`, `mail`, `smtp`, `status`, `docs`, `support`, `billing`, `billings`, `newsletter`, `staging`, `preview`, `cdn`, `assets`, `static`, `_vercel`, `localhost`.
4. Look up tenant in Redis (`tenant:{slug}`, 60 s TTL) backed by `organizations`. Reject unknown/suspended tenants with **404**, never a redirect to marketing (redirects leak which slugs exist and create open-redirect surface).
5. Strip any inbound `x-selorah-org-id` / `x-tenant-*` headers and set them server-side from the resolved tenant. The API must also re-resolve from the verified JWT, never trust the header alone.
6. Apply tenant CSP, branding, and `Cache-Control: private, no-store` for authenticated pages.

Custom domains (`records.reddington.com`) are Phase 3: `organization_domains` table with a TXT verification token, certificate issuance, and the same resolution path. Do not allow custom domains before tenant verification is automated.

### 2.3 Isolation layers

| Layer | Control |
|---|---|
| DNS/edge | wildcard owned by Vercel; reserved slug list; unknown host → 404; HSTS `includeSubDomains` only after all subdomains are HTTPS |
| Auth | staff session bound to one org; JWT claims `org_id`, `roles`, `session_id`, `mfa_at`; switching org requires re-auth |
| App | `TenantContext` required by every repository method; lint rule bans `db.*` outside repositories |
| DB | `org_id` on all org-owned tables + RLS; clinical data keyed by `patient_id` + access grant, not org ownership |
| Storage | paths `org/{org_id}/...` and `patient/{patient_id}/...`; signed URLs ≤ 60 s; bucket policy denies anonymous |
| Crypto | per-tenant KEK in KMS; per-patient DEK; envelope encryption on documents and sensitive columns |
| Cache | every key includes `org_id`; no shared CDN caching of authenticated responses |
| Audit | `org_id` mandatory on every event; per-tenant export and retention |
| Branding | tenant logo/colors validated and served from an isolated asset domain; CSP forbids inline script; SVG uploads disallowed |

### 2.4 Auth and cookies

- Use `@supabase/ssr` in the hospital app. Cookies are **host-only** (`Domain` unset), `__Host-` prefixed, `Secure`, `SameSite=Lax`. Never set `Domain=.selorah.app` — that would let one tenant's cookie be sent to every other tenant.
- Absolute session 8 h, idle timeout 15 min for clinical roles, 5 min for admin.
- MFA (TOTP or WebAuthn) mandatory for `doctor`, `nurse`, `lab_tech`, `admin`, `owner`.
- OAuth redirect allowlist: do **not** put `https://*.selorah.app/**` in Supabase. Use `auth.selorah.app` as a broker that validates a signed `state` containing the tenant origin against the tenant registry, then redirects. This avoids an open redirect that would hand tokens to an attacker-controlled subdomain.
- A staff account is a `staff_users` record linked to `auth.users`; a patient account is separate. Do not let a staff JWT access patient-app scopes unless explicitly granted.

---

## 3. Data model and FHIR profiles

### 3.1 Standards choice

**HL7 FHIR R4 (4.0.1)**, not R5. R4 has the mature tooling, IPS guidance, SMART on FHIR, and validator support; R5 is still thin in third-party and national interoperability profiles. Re-evaluate R5 in 2028.

Use **International Patient Summary (IPS)** as the canonical portable document for patient download and inter-hospital transfer. It is a constrained FHIR Bundle (`type=document`) with AllergyIntolerance, Condition, Immunization, MedicationStatement, Observation, Procedure — exactly the "health story" Selorah sells.

### 3.2 Minimum MVP resource set

| Domain | Resources |
|---|---|
| Identity | `Patient`, `RelatedPerson`, `Practitioner`, `PractitionerRole`, `Organization`, `Location`, `Endpoint` |
| Clinical | `Encounter`, `Condition`, `Observation`, `DiagnosticReport`, `DocumentReference`, `Media`, `AllergyIntolerance`, `Immunization`, `MedicationRequest`, `MedicationStatement`, `Procedure`, `ServiceRequest`, `Specimen`, `ImagingStudy` |
| Governance | `Consent`, `Provenance`, `AuditEvent`, `Task` (transfer), `Questionnaire`/`QuestionnaireResponse` (intake) |
| Research | `ResearchStudy`, `ResearchSubject`, `Group` |
| Packaging | `Bundle` (IPS document, transfer bundle) |

Not in MVP: `Claim`, `ExplanationOfBenefit`, `Account`, `Invoice`, full `CarePlan` authoring, pharmacy dispense, theatre scheduling.

### 3.3 Storage model

Keep FHIR JSON as the canonical form, with extracted columns for search and RLS. Do not shred every element into relational tables — that is how FHIR projects die.

```sql
create table app.fhir_resources (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references app.patients(id),
  resource_type   text not null,
  resource_id     text not null,              -- FHIR logical id
  version_id      int  not null default 1,
  resource        jsonb not null,
  org_id          uuid references app.organizations(id), -- authoring org, null = patient-owned
  trust_level     text not null,
  status          text,
  effective_at    timestamptz,
  authored_at     timestamptz,
  security_labels text[] not null default '{}',
  deleted_at      timestamptz,
  created_at      timestamptz not null default now(),
  unique (resource_type, resource_id, version_id)
);

create index on app.fhir_resources (patient_id, resource_type, effective_at desc);
create index on app.fhir_resources using gin (resource jsonb_path_ops);
create index on app.fhir_resources using gin (security_labels);
create index on app.fhir_resources (org_id, authored_at desc);
```

- **Append-only versions.** A correction creates version `n+1` and a `Provenance` with `activity=amend` and a reason. Never `UPDATE` clinical content. The "current" view is the max `version_id` per `(resource_type, resource_id)`.
- **Search projection:** `Observation.code`, `DiagnosticReport.code`, `DocumentReference.type` extracted into `resource_search` (resource_id, system, code, display) for indexed code search.
- **Documents:** binaries in object storage; `DocumentReference.content.attachment` holds a stable internal reference, `hash` (base64 SHA-256), `size`, `contentType`. Signed URLs are minted per request, never stored.
- **MPI:** `patients` (UUID, Selorah ID `SEL-XXXX-XXXX`), `patient_identifiers` (`system`, `value_hmac`, `value_last4`, `verified_at`). NIN is stored as HMAC-SHA256 with a KMS-held pepper, never plaintext. Merges are recorded in `patient_merges` and are reversible with audit.

### 3.4 Profiles

Store `StructureDefinition` / `ValueSet` JSON in `packages/fhir/profiles/` and validate every write in CI and at the API boundary (`@medplum/core` `validateResource`, plus `fhir-validator` for full HL7 validation nightly).

| Profile | Base | Constraints |
|---|---|---|
| `selorah-patient` | Patient | Selorah ID required; NIN masked; address at state/LGA granularity for sharing |
| `selorah-documentreference` | DocumentReference | `attachment.hash` required; trust-level extension; `author` + `authenticator` |
| `selorah-observation` | Observation | LOINC code required for lab/vital; `derivedFrom` when OCR-derived; trust extension |
| `selorah-diagnosticreport` | DiagnosticReport | `presentedForm` for original PDF; `performer` org; `result` links |
| `selorah-encounter` | Encounter | `serviceProvider` = hospital org; `participant` with role |
| `selorah-consent` | Consent | purpose, scope, period, actor, data, legal-basis extension |
| `selorah-provenance` | Provenance | signature required for attested records; anchor extension |
| `selorah-ips` | Bundle (document) | IPS composition + required sections |

Custom extension namespace: `https://selorah.app/fhir/StructureDefinition/{name}`. Register publicly later; version them and never change semantics in place.

### 3.5 FHIR API surface

Expose `/fhir/R4` only for the subset that passes conformance tests. Do not claim "FHIR compliant" until Inferno/Touchstone passes are published. MVP search: `Patient?identifier=`, `Patient?_id=`, `Observation?patient=&category=&date=ge…`, `DiagnosticReport?patient=&date=`, `DocumentReference?patient=&type=`, `_include`, `_revinclude`, `_count`, `_sort`, `_elements`. Return `OperationOutcome` on errors, `Bundle` with `link.self/next`, and `ETag`/`If-Match` for optimistic concurrency.

---

## 4. Provenance and verification

### 4.1 Trust levels (single enum, everywhere)

| Level | Meaning | Badge |
|---|---|---|
| `patient_asserted` | patient typed it, no document | grey "Patient-reported" |
| `patient_document` | patient uploaded a file, unverified | amber "Patient upload — unverified" |
| `ocr_extracted` | machine-extracted, not confirmed | amber "Extracted — unverified" |
| `patient_confirmed` | patient reviewed extracted values | blue "Patient-confirmed" |
| `clinician_entered` | staff entered, not yet signed | blue outline "Entered by {name}" |
| `clinician_attested` | licensed clinician signed | blue "Clinician-attested" |
| `facility_verified` | hospital/lab countersigned | green "Verified by {org}" |
| `external_verified` | external org signature validated | green "Verified by {org} (external)" |
| `imported` | bulk import, source unknown | grey "Imported" |

Every resource carries `meta.tag` with `system=https://selorah.app/CodeSystem/trust-level` and a `Provenance` record. The badge component reads both; it never infers trust from `author`.

### 4.2 Signing

- Org signing key: **ECDSA P-256** in AWS KMS (`Sign`), public JWK in `org_signing_keys`. ES256 is supported by KMS/HSM and by JWS; Ed25519 is not available in KMS, so do not design around it.
- Sign the **canonical JSON** (RFC 8785 JCS) of the resource's `Provenance` + target hash. Store `Provenance.signature` as a detached JWS (`sigFormat=application/jose`), with `type` = `urn:iso-astm:E1762-95:2013` / `1.2.840.10065.1.12.1.5` (verification signature).
- Also store `sha256` of the original document in `DocumentReference.content.attachment.hash`. A verifier can re-hash the bytes and verify the JWS independently.
- **Platform countersign** on facility-verified records: Selorah signs the tuple `(org_key_id, resource_hash, timestamp)` so a later key compromise is detectable.
- Key rotation: `org_signing_keys` has `valid_from`/`valid_to`; signatures carry `kid`; old keys remain for verification only.

### 4.3 Anchoring

- Every hour, build a Merkle tree over new `provenance` + `audit_events` hashes, write the root + batch id to `anchor_batches`.
- A daily job submits the root to the Monad anchor contract (one tx per day, batched). Store `tx_hash`, block number, and the proof path per event.
- Only hashes and batch ids go on-chain. No patient ids, org names, timestamps finer than the day, or counts. Salt patient-scoped hashes with a per-batch random salt to prevent correlation.
- The chain is **evidence**, not the source of truth. Verification UI shows "Anchored on Monad — block 12345" only when the proof validates locally.

### 4.4 OCR / PDF mapping

1. Store the immutable original (`Binary`) + SHA-256. Never overwrite.
2. Malware scan (ClamAV) and MIME sniffing; strip EXIF; reject SVG/HTML.
3. Classify document type (rules first; LLM-assisted with human review only). Do not auto-trust.
4. OCR: Tesseract for MVP; AWS Textract/Google Document AI for tables and handwriting. Persist bounding boxes and confidence.
5. Extract candidate `Observation`/`DiagnosticReport` with `derivedFrom` → the `DocumentReference`. Trust = `ocr_extracted`.
6. A lab tech/clinician reviews and attests; the attested resource gets `clinician_attested` or `facility_verified` and a signature.
7. `Provenance` chain: patient upload → assembler (OCR) → attester. All three agents visible in the UI.

---

## 5. Consent management

### 5.1 Legal model (NDPA 2023)

Health data is sensitive personal data. Consent must be **informed, affirmative, specific, freely given, and as easy to withdraw as to give**. Requirements encoded in the model:

- Separate consents per purpose: clinical care, care coordination/transfer, research (academic), research (commercial), public health, AI training. No bundling.
- Separate consent for cross-border transfer and for secondary use.
- Plain-language notice, versioned (`notice_version`), with a record of exactly what the patient saw.
- Capture evidence: method (in-app, QR, paper + upload), timestamp, IP, user agent, OTP/step-up result, witness (for paper), language.
- Withdrawal must not require a support ticket or a reason; one tap + confirmation, effective immediately.
- Minors: guardian consent under 18, with re-consent at majority. Verify age policy with counsel.
- Consent receipts: issue a signed JWS receipt to the patient (downloadable), and store its hash. This is strong evidence and a trust feature.

### 5.2 FHIR Consent profile

```json
{
  "resourceType": "Consent",
  "status": "active",
  "scope": { "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/consentscope", "code": "patient-privacy" }] },
  "category": [{ "coding": [{ "system": "http://loinc.org", "code": "59284-0" }] }],
  "patient": { "reference": "Patient/8f1c..." },
  "dateTime": "2026-11-25T10:00:00Z",
  "performer": [{ "reference": "Patient/8f1c..." }],
  "policy": [{ "uri": "https://selorah.app/legal/consent/v3" }],
  "provision": {
    "type": "permit",
    "period": { "start": "2026-11-25T10:00:00Z", "end": "2027-02-25T10:00:00Z" },
    "actor": [{ "reference": { "reference": "Organization/reddington" } }],
    "purpose": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/v3-ActReason", "code": "TREAT" }] }],
    "action": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/consentaction", "code": "access" }] }],
    "securityLabel": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/v3-Confidentiality", "code": "R" }] }],
    "data": [{ "meaning": "related", "reference": { "reference": "Patient/8f1c..." } }],
    "extension": [
      { "url": "https://selorah.app/fhir/StructureDefinition/consent-legal-basis",
        "valueCodeableConcept": { "coding": [{ "system": "https://selorah.app/CodeSystem/ndpa-basis", "code": "explicit-consent" }] } },
      { "url": "https://selorah.app/fhir/StructureDefinition/consent-scope",
        "valueCodeableConcept": { "coding": [{ "system": "https://selorah.app/CodeSystem/consent-scope", "code": "summary" }] } }
    ]
  }
}
```

Scopes: `summary`, `full-history`, `condition:{code}`, `date-range:{from}:{to}`, `document:{id}`, `write-back`, `transfer:{org}`.
Purposes: `TREAT`, `ETREAT` (emergency), `HOPERAT`, `RESEARCH`, `PUBHLTH`, `PATRQT`.
Research subtypes and commercial use are extension codes, not free text.

### 5.3 Consent state machine

`draft → proposed → active → inactive` with terminal reasons `withdrawn`, `expired`, `rejected`, `entered-in-error`. Every transition appends to `consent_events` (append-only). `patients.consent_epoch` increments on any withdrawal or material change.

### 5.4 Enforcement — the access grant pattern

Do not evaluate consent on every row. Mint a short-lived **Access Grant** once, then let RLS check the grant. This is fast, auditable, and revocable.

1. `POST /access-grants` with `{patient, org, purpose, scope, consent_id}`.
2. Server verifies: authenticated staff + org membership + role + MFA + active consent + not expired + scope covers request. For patient-initiated QR, the patient approves on their device.
3. Insert `access_grants`: `id`, `patient_id`, `org_id`, `user_id`, `purpose`, `scopes`, `resource_filter jsonb`, `consent_id`, `consent_version`, `consent_epoch`, `expires_at` (≤ 15 min), `one_time`, `revoked_at`.
4. Mint a JWT with `grant_id`, `org_id`, `purpose`, `exp`. API sets `app.grant_id` / `app.org_id` on the DB session per request.
5. RLS policy on `fhir_resources`:
   ```sql
   create policy fhir_read on app.fhir_resources
   for select to app_user using (
     patient_id = app.current_patient_id()
     and app.grant_active(app.current_grant_id())
     and app.grant_covers(app.current_grant_id(), resource_type, security_labels, effective_at)
   );
   ```
   `grant_covers` is a `stable` SQL function reading the grant row; `grant_active` checks `revoked_at is null and expires_at > now()`.
6. Every read writes an `audit_events` row (batch per screen, with the resource list).
7. Revocation: `update access_grants set revoked_at = now()` + increment `consent_epoch` + publish `consent.revoked`. RLS denies immediately; cached grants carry the epoch and are rejected on mismatch; the hospital UI receives the Realtime event and closes the view. Target: **< 2 s to UI, < 30 s worst case for in-flight tokens**.

**Break-glass:** separate grant type `emergency`, requires a reason and step-up MFA, max 15 min, limited scope, patient + compliance notified immediately, flagged for mandatory review within 24 h, never usable for research. This is the only path that bypasses prior patient approval, and it is heavily audited.

### 5.5 Consent UI rules

- One purpose per screen; "Accept all" is banned.
- Withdrawal button on the same screen as the grant, no dark patterns, no retention interstitial.
- Show exactly who can see what, for how long, and what happens on withdrawal.
- Localize (English, Nigerian Pidgin, Hausa, Igbo, Yoruba) with professional translation and legal review; do not machine-translate consent copy.

---

## 6. Hospital EMR / Provider Portal

### 6.1 Scope boundary (MVP)

In: tenant onboarding + verification, staff/roles, patient lookup (QR/Selorah ID/NIN), consent-checked read of the portable record with provenance badges, encounter + note + vitals + lab result write-back, inter-hospital transfer, access-grant management, org audit log, settings/branding.

Out: billing, pharmacy dispensing, theatre scheduling, inventory, HR, full admissions. If a hospital needs these, integrate via HL7v2/FHIR, don't build them.

### 6.2 Core screens

1. **Lookup** — QR scanner, Selorah ID, NIN. Shows patient photo/initials, consent state, and the requested scope before any clinical data renders.
2. **Patient timeline** — IPS summary, filters (condition, date, type, source), provenance badges, "verified by" drawer, watermark with staff name + timestamp.
3. **Encounter** — reason, vitals, notes, diagnosis, orders, attachments; save as draft locally (org-scoped) until signed.
4. **Write-back review** — diff of what will be added to the vault, trust level, signature, patient notification.
5. **Transfers** — outbound/inbound inbox, destination org verification, bundle preview.
6. **Access grants** — active grants, expiry, revoke, request extension (patient approves).
7. **Audit** — searchable org log, export CSV/JSON, retention notice.
8. **Staff & roles** — invite, role, MFA status, deactivate; role changes audited.
9. **Settings** — branding, NDPA/registration details, data-sharing defaults, retention policy, contacts.

### 6.3 Roles

`owner`, `admin`, `doctor`, `nurse`, `lab_tech`, `front_desk`, `auditor`. Least privilege: front desk can look up and start a grant but cannot read clinical detail; nurses can read + write observations; doctors can attest; lab techs can attest lab results; auditors read audit logs only; owner/admin manage staff but cannot read clinical data unless also clinical.

### 6.4 Write-back rules

- Hospital does **not** keep a full copy. The portal reads through the API; the only local persistence is the org-scoped draft until signature, then it is committed to the patient vault and the local draft is deleted (or reduced to a reference).
- Every write is a new FHIR resource version + `Provenance` (`activity=create/update`, `agent` = practitioner + org, `recorded` timestamp, signature).
- Trust: `clinician_entered` at save, `clinician_attested` on signature, `facility_verified` after org countersign (KMS).
- Patient is notified (push/email/SMS) with a plain-language summary and a link to view/dispute.
- Corrections: new version + `Provenance.activity=amend` + reason; never silent edit. The patient sees the history.

### 6.5 Inter-hospital transfer

- Source selects resources + destination (must be a verified Selorah tenant) + purpose `TREAT`.
- Server builds an IPS `Bundle` + `Provenance` + a `Consent` scoped to the destination org, signs the bundle hash.
- Delivery is in-platform (destination inbox) or a single-use encrypted link; **never email PHI**.
- Destination accepts → creates an `Encounter` referencing the bundle → both sides audit. The patient sees the transfer and can revoke future access (already-transferred copies are governed by the destination's legal retention — disclose this).

### 6.6 Real-time revocation

Supabase Realtime channel `org:{org_id}:access` + `patient:{patient_id}:consent`. On revoke: API updates DB, publishes event, hospital client closes the record view, clears client cache (React Query `removeQueries`), and shows "Access revoked by patient". Server-side, RLS is the real enforcement; Realtime is UX. Add a 30 s polling fallback for flaky networks.

### 6.7 Subdomain-specific threats and controls

| Threat | Control |
|---|---|
| Host-header injection | Resolve tenant server-side from normalized `Host`; strip client headers; never use `X-Forwarded-Host` without a trusted proxy check |
| Subdomain takeover / dangling DNS | Wildcard owned by Vercel; no per-tenant CNAMEs until custom domains ship; monitor Certificate Transparency; DNSSEC; CAA records |
| Cookie leakage across tenants | host-only cookies, no `Domain=.selorah.app`, `__Host-` prefix, no shared localStorage |
| Tenant enumeration | unknown slug → identical 404 + timing; no "did you mean" |
| Branding XSS | sanitize tenant-supplied colors/URLs; disallow inline script/SVG; strict CSP per tenant |
| Cache poisoning | `Cache-Control: private, no-store` on authenticated responses; tenant in cache key; no shared CDN cache for PHI |
| Open redirect via auth | auth broker with signed state + tenant allowlist; exact redirect URIs |
| Cross-tenant IDOR | `org_id` in JWT + RLS + repository guard + contract tests that assert 404 across tenants |
| Phishing on lookalike subdomains | DMARC `p=quarantine`→`reject`, SPF/DKIM, brand monitoring, reserved slug list |

---

## 7. De-identification and research pipeline

### 7.1 Two release modes

1. **Pseudonymised** — re-identifiable only by Selorah under a DUA + ethics approval. `ResearchSubject` id = `HMAC-SHA256(patient_uuid, study_salt)`. The mapping table is in a separate schema with dual-control access.
2. **Anonymised** — irreversible. No mapping is retained. Requires an expert-determination sign-off recorded in `deid_assessments` (risk of re-identification below threshold, documented methods, reviewer, date). Use HIPAA Safe Harbor's 18 identifiers plus Nigeria-specific identifiers (NIN, phone, address, MRN, plate number, biometric ids) as the baseline; add NDPA's "anonymous" test.

### 7.2 Pipeline

```mermaid
flowchart LR
  A[Eligible cohort<br/>active RESEARCH consent] --> B[Snapshot<br/>dataset version]
  B --> C[Structured de-id<br/>date shift, age band, geo]
  C --> D[Free-text de-id<br/>Presidio + Nigerian recognizers]
  D --> E[Quality gates<br/>k-anonymity, l-diversity, uniqueness]
  E --> F{Mode}
  F -->|pseudonymised| G[Secure compute<br/>no raw export]
  F -->|anonymised| H[Aggregate-only release]
  G --> I[Output review + DP noise]
  H --> I
  I --> J[Release + audit + canaries]
```

- Date shifting: per-patient random offset (consistent within a patient, preserves intervals); ages > 89 → `90+`; geography → state/LGA; facility names generalized when they identify a small cohort.
- Free text: Microsoft Presidio + custom recognizers for Nigerian phone formats, NIN (11 digits), names, addresses, hospital names; human review for any residual risk. Never rely on regex alone.
- Quality metrics: k-anonymity ≥ 11 (configurable), l-diversity on sensitive attributes, t-closeness where feasible; suppress small cells in aggregates (< 11 → suppressed, not rounded).
- Canary records: a small number of synthetic "patients" seeded per dataset to detect leakage; their presence in a partner environment is a breach signal.
- Every dataset version is immutable, hashed, and listed in `research_datasets` with its consent snapshot and de-id report.

### 7.3 Access controls

- Researcher org onboarding: legal entity, DUA signed (e-signature + stored PDF), ethics approval (NHREC or institutional IRB), NDPA lawful basis memo, named users, MFA, IP allowlist optional.
- `ResearchStudy` + `ResearchSubject` + `Group` in FHIR; access via a study-scoped grant, not a human one.
- **Secure compute environment** (separate VPC / ephemeral notebooks) with no outbound internet, query approval, and output review. Raw row-level export is disabled by default; only aggregates or approved extracts leave.
- Watermarking + per-user query fingerprints; audit every query, export, and download.
- Differential privacy for aggregate releases where utility allows; minimum cell size; no differencing attacks (limit repeated queries with overlapping filters).

### 7.4 Revenue share (75/25) without exposing identity

Tables: `research_studies`, `research_datasets`, `dataset_members` (study_id, patient_pseudonym, inclusion_weight), `usage_events` (study, dataset version, units, timestamp), `revenue_pools` (study, gross, costs, distributable), `patient_allocations` (pool, patient_pseudonym, amount, status), `payouts` (patient_id, amount, provider, reference, status, tax_withheld).

Flow:
1. Contract funds are received into a segregated account/ledger **before** dataset access.
2. Usage is metered per query/export/compute-hour; the meter writes immutable `usage_events`.
3. At billing close, `distributable = gross − direct costs` (hosting, de-id, review, payment fees), then 75% to patients, 25% to Selorah. The cost definition must be in the DUA.
4. Allocation is pro-rata by inclusion (and optionally usage weight), computed inside a secure job that joins pseudonyms to patient ids; researchers never see the mapping.
5. Payouts via Paystack/Flutterwave to the patient's verified account/wallet, with KYC, WHT/VAT handling, statements, and a 12-month unclaimed-funds policy.
6. Patient-facing statement: study purpose, amount, period, how it was calculated. Researcher-facing: aggregate only.

**Legal caution:** paying for health data can undermine "freely given" consent if it looks like inducement. Keep research consent separate from care, make payment optional, never condition treatment on participation, and get counsel + ethics review before the first paid study.

---

## 8. Security, encryption, threat model

### 8.1 Stack evaluation

| Current | Verdict | Change |
|---|---|---|
| Supabase Postgres/Auth/Storage/Realtime | Keep | RLS everywhere; separate DB roles; no service-role key in request paths |
| Express API | Keep | Add typed contracts (zod), centralized `authorize()`, rate limits, request IDs |
| `medical_records` flat table | Replace | FHIR resource store + documents + provenance |
| `shared_links` raw UUID | Replace | Hashed, single-use, short-TTL tokens + patient approval |
| Blockchain access control | Change | Hash anchoring only (see §1.1) |
| npm + 3 lockfiles | Replace | pnpm workspace |
| `.env` files | Keep out of git (already ignored) | Move to Secrets Manager; rotate anything ever committed |

### 8.2 Encryption

- **In transit:** TLS 1.3 at edge; HSTS after all subdomains are HTTPS; mTLS between API and workers where possible.
- **At rest:** Postgres volume encryption (Supabase) + **application-level envelope encryption** for documents and sensitive columns (NIN HMAC pepper, phone, address). Per-patient DEK (AES-256-GCM), wrapped by a per-tenant KEK in KMS; KEK rotation re-wraps DEKs only.
- **Searchable fields:** store HMACs for exact-match identifiers; never deterministic encryption of low-entropy values without a pepper.
- **Backups:** encrypted, separate account, Object Lock; restore drill quarterly.
- **Honest limitation:** full end-to-end encryption where Selorah cannot decrypt is incompatible with provider viewing, OCR, de-identification, break-glass, and key recovery. Offer **zero-knowledge patient-private items** (client-side encrypted, never shared) and **managed encryption with strict access control + audit** for clinical records. Say this plainly in the privacy notice.

### 8.3 Patient key management and recovery

- Patient master key derived from passkey/WebAuthn + Argon2id, or generated client-side and wrapped with a key derived from a passphrase.
- Recovery: Shamir split (patient device share + Selorah escrow share in KMS + trusted-contact share), or social recovery. Escrow requires dual control and is audited.
- If the patient loses all shares and escrow is disabled, data is unrecoverable — the UI must state this before enabling.
- Key rotation on device change; revoke old device wraps.

### 8.4 QR access design

- QR contains `https://app.selorah.app/s/{token}` where token = 256-bit random, stored **hashed**, TTL 60–120 s, single-use, bound to patient + scope + nonce.
- Staff must be authenticated in a verified tenant; scanning opens a confirmation screen showing org, staff, scope, and duration. Patient approves on their device (push) unless they pre-authorised a scope.
- Replay: token consumed on first use; reuse triggers an alert and audit event.
- Never embed a JWT, PHI, NIN, or long-lived identifier in the QR. Never rely on QR secrecy alone — it is a bearer token for 90 s.

### 8.5 Threat model (top scenarios)

| # | Threat | Impact | Mitigation |
|---|---|---|---|
| T1 | Consent bypass via service-role key or a missed `authorize()` | Catastrophic | No service-role in app runtime; single `AccessGateway`; RLS as second line; contract tests; SAST rule banning `supabaseAdmin` outside workers |
| T2 | Cross-tenant leakage via host header/cache/IDOR | Catastrophic | Tenant resolution at edge, RLS, tenant-scoped cache, cross-tenant tests in CI |
| T3 | Insider bulk access | High | Break-glass + reason + review, anomaly detection (volume, off-hours, impossible travel), dual control for exports, quarterly access review |
| T4 | Research partner re-identification/leak | High | k-anonymity, secure compute, output review, canaries, DUA + audit + contractual penalties |
| T5 | Key loss / ransomware | High | KMS, escrow, PITR, Object Lock backups, restore drills |
| T6 | Subdomain takeover / phishing | High | Wildcard owned, CT monitoring, DNSSEC/CAA, DMARC reject, reserved slugs |
| T7 | OCR/extraction error becomes "verified" | High | Trust levels, human attestation, original preserved, `derivedFrom` |
| T8 | NIN lookup abuse / identity fraud | High | HMAC + pepper, consent/step-up, rate limits, audit, no plaintext |
| T9 | Blockchain metadata leak | Medium | Hashes only, salted, daily batch, no identifiers |
| T10 | Regulatory status overclaim | High | `PHI_MODE`, pilot controls, no "compliant" marketing until sign-off |

---

## 9. Compliance and auditability

### 9.1 NDPA 2023 control checklist (counsel to confirm section mapping)

- [ ] NDPC registration as data controller/processor of major importance (status tracked)
- [ ] Lawful basis recorded per processing activity; explicit consent for health data
- [ ] Privacy notice: plain language, versioned, purpose-specific, withdrawal instructions
- [ ] Consent records: affirmative, specific, timestamped, evidence retained
- [ ] DPIA before pilot and before any new research use
- [ ] Record of processing activities (ROPA) maintained
- [ ] DPO appointed and published; contact in app and notices
- [ ] Data minimization and purpose limitation enforced in code (scopes)
- [ ] Retention schedule per record class; automated deletion jobs
- [ ] Data subject rights: access, rectification, erasure, restriction, portability, objection — with SLAs and audit
- [ ] Breach response: detect, contain, notify NDPC within 72 hours, notify subjects where high risk
- [ ] Cross-border transfer: adequacy/safeguards, DPIA, contractual clauses; data residency decision
- [ ] Processor agreements with Supabase, Vercel, KMS, email/SMS, OCR, payment providers
- [ ] Security: encryption, access control, logging, vulnerability management, pen test
- [ ] Staff training + confidentiality undertakings
- [ ] Children/minors: guardian consent, age assurance
- [ ] Marketing: separate opt-in, unsubscribe
- [ ] Annual compliance audit/report where required
- [ ] Incident register and post-incident reviews

### 9.2 Audit log design

```sql
create table app.audit_events (
  id            uuid primary key default gen_random_uuid(),
  seq           bigint generated always as identity,
  occurred_at   timestamptz not null default now(),
  org_id        uuid,
  actor_user_id uuid,
  actor_role    text,
  action        text not null,          -- read, list, export, write, consent.grant, consent.withdraw, login, break_glass
  resource_type text,
  resource_id   text,
  patient_id    uuid,
  purpose       text,
  consent_id    uuid,
  grant_id      uuid,
  outcome       text not null,          -- allow, deny, error
  ip            inet,
  user_agent    text,
  request_id    text,
  detail        jsonb not null default '{}',
  prev_hash     bytea not null,
  hash          bytea not null
);
```

- `hash = sha256(prev_hash || JCS(event_without_hash))`; a `before insert` trigger computes it under a `security definer` function.
- Revoke `UPDATE`/`DELETE` from `app_user`; only `INSERT` + `SELECT` (and only compliance roles select all).
- Monthly partitions; daily export to S3 Object Lock (compliance mode, 7 years) in a separate AWS account; Merkle root anchored to Monad.
- Emit a FHIR `AuditEvent` representation for interoperability (same event, different projection).
- Required events: every read/list/export, consent grant/withdraw/change, grant mint/revoke, break-glass, write-back, transfer, research query/export, staff/role change, tenant setting change, login/MFA failure, admin access.
- Retention: audit 7 years (or per counsel); clinical records per medical-records retention (commonly 5–7 years; minors to 21); research datasets per DUA + ethics.

### 9.3 Erasure vs research integrity

- Erasure is not absolute where retention is legally required (medical records, tax, fraud) or where research has already been published/aggregated.
- Implement: delete/de-link direct identifiers, tombstone clinical resources (keep a non-identifying stub for referential integrity), remove from future datasets, retain already-released aggregate/pseudonymised data only if the DUA and ethics approval permit, and record the legal basis for refusal in `erasure_requests`.
- Patient-facing explanation must be specific, not boilerplate.

### 9.4 Pre-production posture

- `PHI_MODE=off` in dev/staging; synthetic data only (Synthea + Nigerian name/locale packs).
- No production PHI until: NDPC registration confirmed, DPIA signed, pen test passed, DPAs signed, clinical governance sign-off, and a documented pilot cohort with explicit consent.
- Feature flags per capability (`hospital_portal`, `research_marketplace`, `nin_lookup`, `blockchain_anchor`) so a legal stop can disable a capability without a deploy.
- Incident runbook + on-call + status page rehearsed before pilot.
- Do not claim "NDPA compliant", "FHIR certified", or "HIPAA compliant" in marketing until the evidence exists.

---

## 10. Risk register

| # | Risk | L | I | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Consent bypass / authorization bug | M | Critical | Single gateway, RLS, contract tests, no service role, pen test | Backend lead |
| R2 | Cross-tenant data leak | M | Critical | Host resolution, RLS, tenant cache keys, cross-tenant CI tests | Platform |
| R3 | Re-identification of research data | M | Critical | k-anonymity, expert determination, secure compute, canaries, DUA | Research lead |
| R4 | Insider misuse | H | High | Break-glass, anomaly detection, dual control, audit review | Security |
| R5 | Key loss / unrecoverable records | M | High | Escrow, KMS, recovery drills, user warnings | Platform |
| R6 | Subdomain takeover / phishing | M | High | Wildcard owned, CT monitoring, DNSSEC/CAA, DMARC | Platform |
| R7 | OCR error treated as verified | H | High | Trust levels, human attestation, originals preserved | Product |
| R8 | NIN lookup abuse / identity fraud | M | High | HMAC, consent/step-up, rate limits, audit | Backend |
| R9 | Regulatory overclaim / enforcement | M | High | `PHI_MODE`, pilot controls, legal review, no compliance claims | Founder |
| R10 | Vendor outage (Supabase/Vercel/KMS) | M | High | PITR, backups, status page, documented failover, export path | Platform |
| R11 | Blockchain metadata leak / immutability conflict | L | Medium | Hashes only, salted, off-chain enforcement | Founder/eng |

---

## 11. Technology recommendations

| Area | Recommendation | Why | Alternative |
|---|---|---|---|
| Package manager | **pnpm 10 + workspaces** | speed, disk, strict deps, `--filter` | npm (current) |
| Hospital app | **Next.js 15 App Router** | middleware host routing, server components, streaming, mature auth patterns | Remix, SvelteKit |
| Patient app | Keep Vite SPA; migrate only if needed | avoid a rewrite; 6-person team | Next.js now |
| API | Express + TypeScript, modular monolith | existing team skill; simple ops | Fastify, NestJS |
| DB | Supabase Postgres + RLS | existing, strong RLS, realtime, storage | self-hosted Postgres |
| Query layer | Kysely + `postgres.js`; Supabase client only for auth/storage | typed SQL, session vars, complex RLS | Drizzle, Prisma (RLS friction) |
| FHIR | `@medplum/core`, `fhirpath`, `fhir-validator` | types, validation, no custom parser | full Medplum/HAPI server |
| Consent | Postgres tables + SQL policy functions + typed TS wrapper | one transaction boundary, fast RLS | OPA/Cedar (adds latency/ops) |
| Signing | AWS KMS ECDSA P-256 + `jose` | HSM-backed, JWS-native | Vault Transit |
| Encryption | AES-256-GCM envelope, per-patient DEK, KMS KEK | blast-radius reduction, rotation | pgcrypto only |
| Queue | BullMQ + Redis (Upstash) | mature, retries, DLQ | pg-boss (fewer services) |
| OCR | Tesseract now; Textract/Document AI for tables | cost, accuracy trade-off | cloud-only |
| De-id | Presidio + custom recognizers + ARX for k-anonymity | mature, auditable | hand-rolled regex |
| Observability | OpenTelemetry + Grafana + Sentry (scrubbed) | vendor-neutral, PHI-safe | Datadog |
| WAF | Cloudflare | bot/DDoS/rate limit, Turnstile | Vercel WAF |
| Anchoring | Monad, daily Merkle root | cheap, EVM, team already on Hardhat | IOTA (revisit) |
| Payouts | Paystack/Flutterwave | NGN rails, KYC | bank transfer batch |
| CI security | gitleaks, semgrep, trivy, `pnpm audit`, Renovate | shift-left | manual review |
| Testing | Vitest, Playwright, k6, Testcontainers | unit→e2e→load | Jest/Cypress |

---

## 12. Decisions requiring founder/legal sign-off

1. **Data controller/processor roles** — is Selorah a controller, a processor for each hospital, or a joint controller? Determines notices, DPAs, and breach ownership. *Recommended default: Selorah is controller of the patient vault; hospital is controller of its own clinical records; processor terms where Selorah hosts.*
2. **NIN usage** — is NIN lookup lawful without prior patient consent? Which NIMC-licensed verification provider? *Recommended: NIN only for verification/matching with patient OTP, never as an open lookup key.*
3. **Data residency** — Nigeria-only, or EU/af-south-1 with NDPA transfer safeguards? Supabase has no Nigerian region. *Recommended: EU now + documented safeguards, plan local hosting before scale.*
4. **Blockchain scope** — confirm hashes-only anchoring, no on-chain consent/access control. *Recommended: yes.*
5. **Research payments** — legality/tax of 75/25, WHT/VAT, whether payment affects "freely given" consent. *Recommended: legal opinion + ethics approval before first paid study.*
6. **Minors** — age of consent, guardian verification, re-consent at 18.
7. **Retention periods** — clinical, audit, research, backups; erasure exceptions.
8. **Break-glass policy** — who may invoke, review SLA, patient notification.
9. **Hospital onboarding** — verification evidence (CAC, MDCN licence, facility licence), contract template, suspension criteria.
10. **Cross-border research** — which jurisdictions, adequacy, NDPC approval.
11. **Pilot cohort** — size, consent wording, ethics committee, go/no-go criteria.
12. **Compliance claims** — approved marketing language until certifications land.
13. **Insurance** — cyber liability, clinical negligence interface.
14. **Custom domains** — allowed for hospitals, or Selorah subdomain only.
15. **Revenue-share accounting** — segregated funds, cost definition, audit.

---

## 13. Phased roadmap

### Phase 0 — Foundations (Weeks 0–2)

- pnpm migration + workspace layout + unique package names + CI + Vercel + docs.
- Remove `package-lock.json`, add `pnpm-lock.yaml`, fix `onlyBuiltDependencies`.
- Monorepo skeleton: `apps/hospital`, `packages/fhir`, `packages/consent`, `packages/shared`.
- Secrets audit + rotation; move to Secrets Manager; enable gitleaks.
- Staging environment + synthetic data + `PHI_MODE` flag.
- Threat model workshop; DPIA draft; NDPC registration status check; DPA templates.
- **Exit:** green CI on pnpm, staging deploy, no secrets in git history (or rotation plan).

### Phase 1 — Governed core (Weeks 2–8)

- `organizations`, `org_memberships`, `patients`, `patient_identifiers`, MPI matching + manual merge.
- FHIR resource store + versions + profiles + validation in CI.
- Documents: upload, malware scan, SHA-256, storage policies, signed URLs.
- Provenance + trust levels + KMS signing + badge component.
- Consent engine: schema, lifecycle, receipts, withdrawal, `consent_check`, access grants, RLS.
- Audit: hash chain, partitions, WORM export, admin search.
- Patient app: upload → OCR → review → confirm; QR share with patient approval; consent center.
- **Exit:** end-to-end "upload → verify → share → revoke" on synthetic data; RLS cross-tenant tests pass; pen-test prep.

### Phase 2 — Hospital portal MVP (Weeks 8–14)

- Next.js hospital app + wildcard subdomain + tenant middleware + auth broker.
- Tenant onboarding, verification workflow, branding, staff/roles/MFA.
- Lookup (QR, Selorah ID, NIN with consent), consent-checked timeline, provenance UI.
- Encounter + write-back + signature + patient notification.
- Access grants screen + Realtime revocation.
- Org audit log + export.
- **Exit:** pilot hospital on `{slug}.selorah.app`; cross-tenant isolation test; revocation < 2 s; clinical sign-off on write-back.

### Phase 3 — Interop and transfer (Weeks 14–20)

- IPS export/import; inter-hospital transfer with signed bundles.
- Lab integration: SFTP + HL7v2 ORU adapter; FHIR ingestion endpoint.
- External signature verification; anchor batches to Monad; verification page.
- SMART on FHIR (read-only) + `.well-known/smart-configuration`.
- **Exit:** one real lab feed in staging; transfer between two tenants; anchor proof verifies.

### Phase 4 — Research and monetisation (Weeks 20–26)

- Research onboarding, DUA, ethics records, study/dataset versioning.
- De-id pipeline + quality gates + secure compute + output review.
- Usage metering, revenue pools, patient allocations, payout integration, statements.
- **Exit:** one approved synthetic study end-to-end; legal sign-off on paid pilot.

### Continuous

- Monthly dependency/security review; quarterly restore + access review; pen test before pilot and annually; Inferno/Touchstone conformance; DPIA refresh per new purpose.

### Team allocation

| Person | Phase 1 | Phase 2 | Phase 3–4 |
|---|---|---|---|
| Backend A | FHIR store, provenance | write-back, transfer | FHIR API, SMART |
| Backend B | consent, access grants, RLS | auth/tenancy, audit | research pipeline |
| Frontend A | patient upload/consent | hospital timeline/lookup | research portal |
| Frontend B | patient QR/share | hospital encounter/settings | admin console |
| Platform | pnpm, CI, KMS, staging, observability | subdomains, WAF, Realtime | anchoring, secure compute |
| Full-stack | MPI, documents, OCR | integrations | lab adapters, payouts |

---

## 14. Definition of done (platform-level)

- Consent is enforced by RLS and proven by cross-tenant/negative tests, not by UI.
- Every clinical resource has a trust level and a verifiable provenance chain.
- Every access is in an append-only, hash-chained, WORM-exported audit log.
- Revocation takes effect in < 2 s in the UI and < 30 s worst case server-side.
- No PHI in logs, analytics, error reports, or on-chain.
- `pnpm install --frozen-lockfile && pnpm build && pnpm test` passes from a clean clone.
- A new hospital can be onboarded, verified, staffed, and serving patients without a code deploy.
- A patient can download an IPS, revoke access, and see exactly who saw what.
