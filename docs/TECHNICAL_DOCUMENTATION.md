# CivitasRoll Pakistan — Technical Documentation
### Enterprise System Architecture, Database Schema, API Specification & Security Reference

| Attribute | Value |
| :--- | :--- |
| **Application Name** | CivitasRoll Pakistan — Electoral Constituency, CNIC & NADRA Voter Registry |
| **Architecture Pattern** | Monolithic Fullstack Next.js App Router (SSR + REST Route Handlers) + PostgreSQL |
| **Revision Cycle** | `2026 Revision · Phase 4.4` |
| **Primary Stack** | Next.js `16.4.6` · React `19.2.6` · TypeScript `5.9.3` · PostgreSQL · Drizzle ORM `0.45.2` |
| **Reporting & Excel** | `exceljs` `4.4.0` (`.xlsx` read/write) · `jspdf` `4.2.1` + `jspdf-autotable` `5.0.9` (A4 Vector PDF) |
| **Validation & Auth** | Zod `4.6.7` (v4 native APIs) · `bcryptjs` `3.0.3` · `jose` `6.3.0` (HS256 JWT) |
| **Styling & Charts** | Tailwind CSS `4.1.17` · Recharts `3.11.3` · `lucide-react` `1.88.0` |
| **Deprecation Policy** | **Strict Zero Deprecated APIs** — verified via TypeScript AST resolved-signature scan (`0` hits) |

---

## Table of Contents

1. [System Architecture Overview](#1-system-architecture-overview)
2. [Technology Stack & Exact Dependencies](#2-technology-stack--exact-dependencies)
3. [Repository & Directory Structure](#3-repository--directory-structure)
4. [PostgreSQL Relational Database Schema](#4-postgresql-relational-database-schema)
5. [Complete REST API Reference](#5-complete-rest-api-reference)
6. [Authentication, Session & RBAC Security Model](#6-authentication-session--rbac-security-model)
7. [Validation Layer (`src/lib/validators.ts`)](#7-validation-layer-srclibvalidatorsts)
8. [NADRA Pakistan Verisys Integration Engine](#8-nadra-pakistan-verisys-integration-engine)
9. [Face & Thumb Biometric Pipeline & Hardware SDK Hooks](#9-face--thumb-biometric-pipeline--hardware-sdk-hooks)
10. [Immutable SHA-256 Chained Audit Ledger](#10-immutable-sha-256-chained-audit-ledger)
11. [Transactional Vote Transfer State Machine](#11-transactional-vote-transfer-state-machine)
12. [Frontend Design System, Fonts & Print CSS](#12-frontend-design-system-fonts--print-css)
13. [Idempotent Database Seeding & Boot Guard](#13-idempotent-database-seeding--boot-guard)
14. [Production Security Hardening & Scaling Guide](#14-production-security-hardening--scaling-guide)

---

## 1. System Architecture Overview

CivitasRoll Pakistan follows a strict **three-tier logical architecture** delivered inside a single Next.js 16 App Router deployment for low latency, end-to-end TypeScript safety, and simplified government infrastructure compliance.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         CLIENT BROWSER (React 19)                            │
│  AppShell · Executive Charts (Recharts) · SVG Cartogram · Biometric Scanner  │
│  Form-21 5-Tab Modal · 6-Tab Voter Dossier · Printable e-CNIC · ⌘K Palette  │
└──────────────────────────────────┬───────────────────────────────────────────┘
                                   │ HTTPS / JSON + HttpOnly JWT Cookies
                                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                 NEXT.JS 16 APP ROUTER (Node.js 22 Runtime)                   │
│                                                                              │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌──────────────────────┐  │
│  │ Auth & RBAC Layer   │  │ Zod Validation      │  │ Domain Services      │  │
│  │ src/lib/auth.ts     │  │ src/lib/validators  │  │ • nadra.ts (Verisys) │  │
│  │ • jose HS256 JWT    │  │ • CNIC formatting   │  │ • audit.ts (SHA-256) │  │
│  │ • bcryptjs hashing  │  │ • 18+ age guard     │  │ • format.ts (i18n)   │  │
│  │ • requireWriteAccess│  │ • Abroad / Family   │  │ • CSV BOM serializer │  │
│  └──────────┬──────────┘  └──────────┬──────────┘  └──────────┬───────────┘  │
│             └────────────────────────┼────────────────────────┘              │
│                                      ▼                                       │
│                   REST Route Handlers (src/app/api/**)                       │
│                All dynamic routes: export const dynamic = "force-dynamic"    │
└──────────────────┬──────────────────────────────────────┬────────────────────┘
                   │ node-postgres Pool (pg 8.20)         │ Optional HTTPS Proxy
                   │ Drizzle ORM 0.45.2                   │ (NADRA_API_URL)
                   ▼                                      ▼
┌─────────────────────────────────────────┐   ┌────────────────────────────────┐
│         POSTGRESQL 15/16/17             │   │  NADRA Pakistan Verisys API    │
│  7 Relational Tables + 20+ B-Tree Idx   │   │  (Falls back to deterministic  │
│  ACID Transactions (Vote Transfers)     │   │   SANDBOX_VERISYS engine)      │
└─────────────────────────────────────────┘   └────────────────────────────────┘
```

### Core Engineering Principles
- **Zero Plaintext Secrets**: Officer passwords hashed with `bcryptjs` (cost factor `10`); biometric templates and audit events stored as `SHA-256` hex digests.
- **Server-Enforced RBAC**: Every mutating endpoint invokes `requireWriteAccess([...roles])` on the server; UI hiding is never relied upon alone.
- **ACID Integrity**: Inter-constituency vote transfer approvals run inside `db.transaction(async (tx) => ...)` updating the voter's constituency, polling booth, serial index, provenance columns, and transfer record atomically.
- **Privacy by Default**: Public citizen lookup (`GET /api/lookup`) masks middle CNIC digits (`61101-••••104-1`) and mobile numbers (`+92-30••••2940`) and omits raw email, NTN, full house/street address, and biometric hashes.
- **Bilingual Unicode / RTL Support**: Full UTF-8 support in PostgreSQL, Google `Noto Sans Arabic` font loading for Urdu **معذوری** labels, and UTF-8 BOM (`\uFEFF`) prefixing on CSV downloads for Microsoft Excel compatibility.

---

## 2. Technology Stack & Exact Dependencies

### Production Dependencies (`package.json`)

| Package | Version | Role |
| :--- | :--- | :--- |
| `next` | `16.4.6` | App Router framework, Turbopack compiler, API Route Handlers |
| `react` / `react-dom` | `19.2.6` | Component rendering & hooks |
| `drizzle-orm` | `0.45.2` | Type-safe SQL query builder & schema definition (`pg-core`) |
| `pg` | `8.20.0` | PostgreSQL connection pooling (`node-postgres`) |
| `zod` | `4.6.7` | Runtime schema validation, coercion & cross-field `superRefine` |
| `bcryptjs` | `3.0.3` | Password hashing & verification (`10` salt rounds) |
| `jose` | `6.3.0` | Edge/Node compatible HS256 JWT signing & verification |
| `exceljs` | `4.4.0` | Native OpenXML `.xlsx` styled workbook generation & upload parsing (replaces legacy SheetJS) |
| `jspdf` | `4.2.1` | Server-side programmatic A4 Portrait/Landscape vector PDF generation (zero screen print) |
| `jspdf-autotable` | `5.0.9` | Modern functional `autoTable(doc, opts)` repeating-header PDF table engine |
| `recharts` | `3.11.3` | Interactive SVG charts (Bar, Stacked Bar, Pie/Donut, Area) |
| `lucide-react` | `1.88.0` | Institutional icon system |
| `dotenv` | `17.3.1` | Environment loading for CLI scripts (`seed.ts`) |
| `tsx` | `4.23.15` | TypeScript script runner for database seeding |

### Development Dependencies

| Package | Version | Role |
| :--- | :--- | :--- |
| `typescript` | `5.9.3` | Static type checking (`tsc --noEmit`) |
| `tailwindcss` / `@tailwindcss/postcss` | `4.1.17` | Utility-first CSS v4 engine |
| `drizzle-kit` | `0.31.10` | Schema push (`drizzle-kit push`) & introspection |
| `eslint` / `eslint-config-next` | `9.39.4` / `16.4.6` | Code quality linting |
| `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom`, `@types/bcryptjs` | Latest compatible | TypeScript definitions |

### npm Scripts

```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit"
}
```

---

## 3. Repository & Directory Structure

```text
.
├── docs/
│   ├── INSTALLATION.md                     # Web, Windows & Linux setup guide
│   ├── TECHNICAL_DOCUMENTATION.md          # This technical architecture reference
│   └── USER_GUIDE_OPTIONS_AND_REPORTS.md   # End-user manual & reports dictionary
├── public/images/
│   ├── hero-civic.png                      # Parliament architectural banner
│   ├── constituency-crest.png              # Institutional emblem seal
│   ├── officer-avatar.png                  # Chief Admin profile portrait
│   ├── voter-male-1.png                    # Studio portrait (adult male)
│   ├── voter-female-1.png                  # Studio portrait (adult female)
│   ├── voter-male-2.png                    # Studio portrait (senior male)
│   └── voter-female-2.png                  # Studio portrait (senior female)
├── src/
│   ├── db/
│   │   ├── index.ts                        # Singleton pg Pool + Drizzle db client
│   │   ├── schema.ts                       # 7 PostgreSQL tables, FKs & indexes
│   │   ├── seed.ts                         # Deterministic idempotent Pakistan seeder
│   │   └── ensure-seed.ts                  # Runtime auto-seed guard
│   ├── lib/
│   │   ├── auth.ts                         # JWT sign/verify, cookies, requireWriteAccess
│   │   ├── audit.ts                        # SHA-256 chained audit log writer
│   │   ├── nadra.ts                        # NADRA Verisys sandbox & live proxy client
│   │   ├── report-catalog.ts               # Client-safe 13-report definitions & PDF sanitizer
│   │   ├── reports.ts                      # Server-side PostgreSQL report dataset builder
│   │   ├── pdf-generator.ts                # jsPDF v4 + autoTable v5 vector A4 PDF engine
│   │   ├── excel-generator.ts              # ExcelJS .xlsx report, 53-col, template & parser
│   │   ├── validators.ts                   # Modern Zod 4 validation schemas (zero deprecated)
│   │   └── format.ts                       # CNIC/EPIC/phone masks, Urdu labels, presets
│   ├── components/
│   │   ├── AppShell.tsx                    # Collapsible & scrollable sidebar, header, RBAC
│   │   ├── ExcelImportModal.tsx            # .xlsx Excel upload, live preview & template modal
│   │   ├── ToastProvider.tsx               # Global user session & toast context
│   │   ├── CommandPalette.tsx              # ⌘K / Ctrl+K unified instant search modal
│   │   ├── OfficerAuthModal.tsx            # Quick RBAC switch, Login & Provision modal
│   │   ├── StatusBadge.tsx                 # Status/NADRA/Biometric/Transfer/Role pills
│   │   ├── ConstituencyMap.tsx             # Interactive SVG cartogram (4 lenses)
│   │   ├── ConstituencyFormModal.tsx       # Create/Edit constituency dialog
│   │   ├── StationFormModal.tsx            # Create/Edit polling station dialog
│   │   ├── VoterFormModal.tsx              # 5-tab Form-21 voter registration/edit modal
│   │   ├── VoterDossierDrawer.tsx          # 6-tab slide-over voter profile inspector
│   │   ├── BiometricScannerPanel.tsx       # Face (webcam/upload) & Thumb scanner panel
│   │   ├── DigitalVoterCard.tsx            # Printable e-CNIC card + QR + Deceased stamp
│   │   └── CsvImportModal.tsx              # Batch CSV upload, preview & import dialog
│   └── app/
│       ├── layout.tsx                      # Root layout & Google Fonts (incl. Urdu)
│       ├── globals.css                     # Tailwind v4 theme, print CSS, scanline anim
│       ├── page.tsx                        # / Executive Command Center
│       ├── constituencies/
│       │   ├── page.tsx                    # /constituencies Master catalog (Grid/Table)
│       │   └── [id]/page.tsx               # /constituencies/:id Deep-dive district view
│       ├── voters/page.tsx                 # /voters Master Voter Directory
│       ├── polling-stations/page.tsx       # /polling-stations Booth & capacity console
│       ├── transfers/page.tsx              # /transfers ECP Form-21 transfer queue
│       ├── reports/page.tsx                # /reports Official A4 Reports Center (Screen/XLS/PDF)
│       ├── analytics/page.tsx              # /analytics Demographics & hygiene scanner
│       ├── lookup/page.tsx                 # /lookup Public 8300 CNIC lookup portal
│       ├── audit/page.tsx                  # /audit Immutable SHA-256 audit ledger
│       ├── docs/page.tsx                   # /docs In-app documentation viewer, .md & PDF export
│       └── api/                            # 28 REST API Route Handlers
├── drizzle.config.json                     # Drizzle Kit configuration
├── next.config.ts                          # Next.js config (images.unoptimized: true)
├── tsconfig.json                           # Strict TypeScript config (@/* path alias)
├── package.json                            # Dependencies & npm scripts
└── README.md                               # Quick overview & docs index
```

---

## 4. PostgreSQL Relational Database Schema

### Entity Relationship Diagram (ERD)

```text
┌──────────────────┐         1:N         ┌────────────────────┐
│  constituencies  │────────────────────▶│  polling_stations  │
│  (PK: id, code)  │   ON DELETE CASCADE │  (PK: id, code)    │
└────────┬─────────┘                     └─────────┬──────────┘
         │ 1:N (ON DELETE RESTRICT)                │ 1:N (ON DELETE SET NULL)
         ▼                                         ▼
┌─────────────────────────────────────────────────────────────┐
│                           voters                            │
│  PK: id · UNIQUE: epic_number, cnic_number                  │
│  CNIC/NADRA · Photo · Face/Thumb Biometrics · Addresses     │
│  NTN/Education/Business · Family Counts · معذوری · Abroad   │
│  Deceased Vital Record · Transfer Provenance                │
└────────┬─────────────────────────────────────────┬──────────┘
         │ 1:N (ON DELETE CASCADE)                 │ 1:N (ON DELETE CASCADE)
         ▼                                         ▼
┌──────────────────────────┐             ┌────────────────────┐
│   voter_family_members   │             │ transfer_requests  │
│  FK: voter_id            │             │ FK: voter_id       │
│  FK: linked_voter_id     │             │ FK: from/to const  │
│      (SET NULL)          │             │ FK: to_station_id  │
└──────────────────────────┘             └────────────────────┘

┌──────────────────┐                     ┌────────────────────┐
│      users       │  (independent auth) │     audit_logs     │
│  PK: id, email   │                     │  PK: id            │
│  badge_code      │                     │  event_hash (SHA)  │
└──────────────────┘                     └────────────────────┘
```

### Table 1: `users` (Officer Credentials & RBAC)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Internal officer ID |
| `name` | `varchar(160)` | `NOT NULL` | Officer full name |
| `email` | `varchar(255)` | `NOT NULL, UNIQUE` | Official login email |
| `password_hash` | `text` | `NOT NULL` | `bcryptjs` salted hash |
| `role` | `varchar(40)` | `NOT NULL, DEFAULT 'DISTRICT_OFFICER'` | `CHIEF_ADMIN` \| `DISTRICT_OFFICER` \| `AUDITOR` |
| `department` | `varchar(120)` | `NOT NULL` | Administrative division |
| `avatar_url` | `text` | Nullable | Officer avatar path |
| `badge_code` | `varchar(40)` | `NOT NULL, UNIQUE` | Official credential code (`CEC-001`, `DRO-204`, `AUD-089`) |
| `created_at` | `timestamp` | `DEFAULT now()` | Provision timestamp |

### Table 2: `constituencies` (Electoral Districts)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Internal constituency ID |
| `code` | `varchar(32)` | `NOT NULL, UNIQUE` | Official code (`NA-48`, `NA-128`, `PP-161`, `PS-110`, `PK-78`) |
| `name` | `varchar(160)` | `NOT NULL` | Official constituency title |
| `state_or_region` | `varchar(120)` | `NOT NULL` | Province / Territory (`Islamabad ICT`, `Punjab`, `Sindh`, `KP`, `Balochistan`) |
| `tier` | `varchar(40)` | `DEFAULT 'PARLIAMENTARY'` | `PARLIAMENTARY` (NA) \| `ASSEMBLY` (PP/PS/PK) \| `MUNICIPAL` (UC) |
| `reservation_type` | `varchar(40)` | `DEFAULT 'GENERAL'` | `GENERAL` \| `RESERVED_A` \| `RESERVED_B` \| `WOMEN_QUOTA` |
| `returning_officer` | `varchar(160)` | `NOT NULL` | Assigned Returning Officer name |
| `officer_contact` | `varchar(120)` | `NOT NULL` | Returning Officer email or phone |
| `target_population` | `integer` | `DEFAULT 25` | Target registered elector count |
| `polling_wards_count` | `integer` | `DEFAULT 12` | Union councils / polling wards |
| `historical_turnout_pct` | `numeric(5,2)` | `DEFAULT '68.50'` | Prior election turnout percentage |
| `area_sq_km` | `numeric(8,2)` | `DEFAULT '140.00'` | Geographic area in km² |
| `status` | `varchar(32)` | `DEFAULT 'ACTIVE'` | `ACTIVE` \| `DELIMITATION_REVIEW` \| `SEALED` |
| `map_col`, `map_row` | `integer` | `DEFAULT 0` | Grid position on interactive SVG cartogram |
| `description` | `text` | Nullable | Boundary notes & district profile |
| `created_at`, `updated_at` | `timestamp` | `DEFAULT now()` | Audit timestamps |

**Indexes:** `constituencies_region_idx`, `constituencies_tier_idx`, `constituencies_status_idx`.

### Table 3: `polling_stations` (Booths & Venues)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Internal station ID |
| `constituency_id` | `integer` | `FK → constituencies.id (CASCADE)` | Parent constituency |
| `station_code` | `varchar(32)` | `NOT NULL, UNIQUE` | Unique booth code (`PS-048-A`) |
| `name` | `varchar(180)` | `NOT NULL` | Venue & booth title |
| `ward_number` | `varchar(32)` | `NOT NULL` | Union Council / Ward (`UC-01`) |
| `address` | `text` | `NOT NULL` | Physical venue address |
| `presiding_officer` | `varchar(140)` | `NOT NULL` | Assigned presiding officer |
| `capacity` | `integer` | `DEFAULT 20` | Target booth voter capacity |
| `accessible` | `boolean` | `DEFAULT true` | Wheelchair / ramp accessibility flag |
| `evm_units` | `integer` | `DEFAULT 3` | Allocated electronic voting machines |
| `status` | `varchar(32)` | `DEFAULT 'READY'` | `READY` \| `INSPECTION` \| `MAINTENANCE` |
| `created_at` | `timestamp` | `DEFAULT now()` | Provision timestamp |

**Indexes:** `polling_stations_constituency_idx`, `polling_stations_status_idx`.

### Table 4: `voters` (Master CNIC & Biometric Roll — 69 Columns)
Grouped logically by domain:

- **Identifiers & NADRA Verisys**: `id` (PK), `epic_number` (`UNIQUE`), `cnic_number` (`varchar(20) UNIQUE`), `cnic_issue_date`, `cnic_expiry_date`, `cnic_is_lifetime` (`boolean`), `cnic_family_number` (FRC #), `nadra_verified` (`boolean`), `nadra_status` (`VERIFIED` \| `PENDING` \| `EXPIRED` \| `MISMATCH` \| `UNVERIFIED`), `nadra_tracking_id`, `nadra_verified_at`, `nadra_remarks`.
- **Portrait Picture**: `photo_url` (`text` — stores static path `/images/...` or compressed JPEG `data:image/jpeg;base64,...` URI).
- **Face & Thumb Biometrics**: `face_biometric_status` (`VERIFIED` \| `ENROLLED` \| `MISMATCH` \| `NOT_ENROLLED`), `face_match_score` (`numeric(5,2)`), `face_template_hash` (`varchar(64)` SHA-256), `face_capture_url`, `thumb_biometric_status`, `thumb_match_score` (`numeric(5,2)`), `thumb_finger_type` (`RIGHT_THUMB` \| `LEFT_THUMB` \| `RIGHT_INDEX` \| `LEFT_INDEX`), `thumb_template_hash` (`varchar(64)` SHA-256), `biometric_verified_at`.
- **Personal Identity**: `full_name`, `guardian_name`, `date_of_birth` (`YYYY-MM-DD`), `age` (`integer`), `gender` (`MALE` \| `FEMALE` \| `NON_BINARY`), `phone`, `email`.
- **Structured Addresses**: `house_number`, `street_number`, `sector_or_block`, `permanent_address`, `current_house_number`, `current_street_number`, `current_address`, `address` (combined search string), `postal_code`, `household_code`, `national_id_last4`.
- **Tax, Education & Business**: `ntn_number`, `is_tax_filer` (`boolean`), `education_level` (10 enum values), `education_detail`, `occupation`, `business_name`.
- **Tenure & Family Counts**: `member_from_date` (`YYYY-MM-DD`), `family_members_count` (`integer`), `voter_members_count` (`integer`).
- **Disability (`معذوری`)**: `has_disability` (`boolean`), `disability_type` (`NONE` \| `PHYSICAL_MOBILITY` \| `VISUAL` \| `HEARING` \| `SPEECH` \| `INTELLECTUAL` \| `MULTIPLE`), `disability_certificate_no`, `disability_notes`.
- **Residency (Pakistan vs Abroad)**: `residency_status` (`IN_PAKISTAN` \| `ABROAD`), `abroad_country`, `abroad_city`.
- **Vital Record (Deceased / Died)**: `is_deceased` (`boolean`), `date_of_death` (`YYYY-MM-DD`), `death_certificate_no`.
- **Constituency & Transfer Provenance**: `constituency_id` (`FK → constituencies.id RESTRICT`), `polling_station_id` (`FK → polling_stations.id SET NULL`), `previous_constituency_code`, `previous_constituency_name`, `transferred_at`, `status` (`VERIFIED` \| `PENDING` \| `TRANSFERRED` \| `FLAGGED` \| `DECEASED` \| `INACTIVE`), `voter_category` (`GENERAL` \| `FIRST_TIME` \| `SENIOR` \| `PWD` \| `SERVICE` \| `OVERSEAS`), `part_number`, `serial_number`, `verification_notes`, `voted_last_cycle`, `created_at`, `updated_at`.

**Indexes (12):** `constituency_id`, `polling_station_id`, `status`, `gender`, `full_name`, `phone`, `cnic_number`, `cnic_family_number`, `residency_status`, `nadra_status`, `has_disability`, `is_deceased`.

### Table 5: `voter_family_members` (NADRA FRC Family Tree)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Record ID |
| `voter_id` | `integer` | `FK → voters.id (CASCADE)` | Primary voter owning this tree |
| `linked_voter_id` | `integer` | `FK → voters.id (SET NULL)` | Auto-linked if member CNIC exists in `voters` |
| `frc_number` | `varchar(32)` | Nullable | Shared NADRA FRC code |
| `full_name` | `varchar(180)` | `NOT NULL` | Member full legal name |
| `cnic_number` | `varchar(20)` | `NOT NULL` | 13-digit CNIC or Child B-Form |
| `relation` | `varchar(40)` | `NOT NULL` | `SPOUSE` \| `FATHER` \| `MOTHER` \| `SON` \| `DAUGHTER` \| `BROTHER` \| `SISTER` \| `GRANDPARENT` \| `OTHER` |
| `date_of_birth`, `age` | `varchar(16)` / `int` | Nullable | DOB & computed age |
| `gender` | `varchar(24)` | `DEFAULT 'MALE'` | Gender |
| `is_voter` | `boolean` | `DEFAULT false` | Eligible registered voter flag |
| `is_deceased` | `boolean` | `DEFAULT false` | Deceased flag |
| `has_disability` | `boolean` | `DEFAULT false` | `معذوری` flag |
| `residency_status` | `varchar(24)` | `DEFAULT 'IN_PAKISTAN'` | `IN_PAKISTAN` \| `ABROAD` |
| `abroad_location` | `varchar(120)` | Nullable | City, Country if abroad |
| `mobile_number` | `varchar(40)` | Nullable | Member contact number |
| `created_at` | `timestamp` | `DEFAULT now()` | Link timestamp |

**Indexes:** `family_voter_idx`, `family_cnic_idx`, `family_frc_idx`.

### Table 6: `transfer_requests` (ECP Form-21 Vote Transfer Queue)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Petition ID |
| `reference_code` | `varchar(36)` | `NOT NULL, UNIQUE` | Official code (`TRF-2026-1041`) |
| `voter_id` | `integer` | `FK → voters.id (CASCADE)` | Relocating elector |
| `from_constituency_id` | `integer` | `FK → constituencies.id (CASCADE)` | Origin seat |
| `to_constituency_id` | `integer` | `FK → constituencies.id (CASCADE)` | Destination seat |
| `to_polling_station_id` | `integer` | `FK → polling_stations.id (SET NULL)` | Target polling booth |
| `reason` | `text` | `NOT NULL` | Relocation justification |
| `proof_document_ref` | `varchar(120)` | `NOT NULL` | Form-21 / utility / lease reference |
| `status` | `varchar(24)` | `DEFAULT 'PENDING'` | `PENDING` \| `APPROVED` \| `REJECTED` |
| `requested_by`, `reviewed_by` | `varchar(160)` | `requested_by NOT NULL` | Filing & approving actors |
| `review_notes` | `text` | Nullable | Decision remarks |
| `created_at`, `reviewed_at` | `timestamp` | `created_at DEFAULT now()` | Petition & decision timestamps |

### Table 7: `audit_logs` (Immutable SHA-256 Ledger)
| Column | SQL Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `serial` | `PRIMARY KEY` | Sequential event ID |
| `event_hash` | `varchar(64)` | `NOT NULL` | Chained SHA-256 hex digest |
| `actor_name` | `varchar(160)` | `NOT NULL` | Officer or system actor name |
| `actor_role` | `varchar(40)` | `NOT NULL` | Role at time of action |
| `action` | `varchar(64)` | `NOT NULL` | Event type (`CREATE_VOTER`, `NADRA_VERIFY`, `BIOMETRIC_FACE`, `BIOMETRIC_THUMB`, `MARK_DECEASED`, `TRANSFER_APPROVED`, etc.) |
| `entity_type` | `varchar(40)` | `NOT NULL` | `VOTER` \| `CONSTITUENCY` \| `POLLING_STATION` \| `TRANSFER` \| `REPORT` \| `SESSION` |
| `entity_id` | `varchar(64)` | `NOT NULL` | CNIC, Constituency code, Ref code, or batch tag |
| `summary` | `text` | `NOT NULL` | Human-readable ledger entry |
| `metadata` | `jsonb` | Nullable | Structured JSON context payload |
| `created_at` | `timestamp` | `DEFAULT now()` | Event UTC timestamp |

---

## 5. Complete REST API Reference

All routes live under `/api/**` and return JSON (`Content-Type: application/json`), except `/api/voters/export` (`text/csv; charset=utf-8`) and `/api/docs/[slug]?download=1` (`text/markdown; charset=utf-8`).

### System, Reporting, Excel I/O & Documentation
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Executes `SELECT 1` on PostgreSQL; returns `{ ok: true }` (`200`) or `{ ok: false }` (`500`). |
| `GET` | `/api/reports/export` | Public | Unified A4 reporting endpoint for all **13 official reports**. Params: `report` (`voters-roll`..`analytics-summary`), `format` (`json` \| `pdf` \| `xlsx`), `orientation` (`portrait` \| `landscape`), `inline=1`, plus report filters. Writes `REPORT_PDF` / `REPORT_EXCEL` audit entries. |
| `GET` | `/api/reports/voter-card/[id]` | Public | Generates official A4 Portrait/Landscape e-CNIC Voter Slip & Dossier in **Vector PDF** (`format=pdf`, default, `"FAST"` compressed portrait & vector QR seal) or **Excel** (`format=xlsx`, 2 sheets incl. FRC family tree) with top-of-page `Printed by`, `Print time`, and `Page X of Y`. Supports `?orientation=portrait\|landscape&format=pdf\|xlsx&inline=1&masked=1`. |
| `GET` | `/api/excel/template` | Public | Downloads formatted multi-sheet OpenXML `.xlsx` import template (`?entity=voters\|constituencies\|polling-stations\|family-members\|transfers`) with sample rows & live `Instructions_&_Codes` sheet. |
| `POST` | `/api/excel/import` | Preview: Public / Commit: Admin & Officer | `multipart/form-data` binary `.xlsx` Excel workbook upload (max 10 MB / 200 rows). Supports all **5 entities** (`voters`, `constituencies`, `polling-stations`, `family-members` w/ parent count sync, `transfers`) and `preview=1` dry-run inspection. Auto-detects row-1 templates or row-6 exported styled sheets. |
| `GET` | `/api/docs/[slug]` | Public | Serves `installation`, `technical`, or `user-guide` docs as JSON, Markdown (`?download=1`), or generated **A4 vector PDF** (`?format=pdf&orientation=portrait\|landscape&inline=1`). |
| `GET` | `/api/search?q=` | Public | Unified `⌘K` search across `voters` (name, CNIC, EPIC, phone, business, NTN, FRC), `constituencies`, and `polling_stations`. |

### Authentication & RBAC
| Method | Endpoint | Auth / Role | Body / Notes |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/auth/me` | Public | Returns active `{ user, authenticated }` session profile. |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → verifies bcrypt hash, issues HttpOnly JWT cookie, logs `LOGIN`. Returns `401` on failure. |
| `POST` | `/api/auth/register` | Public | `{ name, email, password (8+), department, role }` → provisions new officer badge (`201` or `409` duplicate email). |
| `POST` | `/api/auth/logout` | Any | Clears `civitas_session` cookie (`expires=epoch`), sets `civitas_signed_out=1`, logs `LOGOUT`. |
| `POST` | `/api/auth/demo` | Public | `{ role: "CHIEF_ADMIN" \| "DISTRICT_OFFICER" \| "AUDITOR" }` → quick RBAC role switch for seeded officer accounts. |

### Analytics & Audit
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | Public | Full executive KPI payload: voter/NADRA/biometric/abroad/`معذوری`/deceased/NTN/FRC counts, constituency metrics, provincial rollups, education & abroad country breakdowns, enrollment trend, expired CNIC queue, duplicate mobile clusters, high-load booths, pending transfers, recent audit logs. |
| `GET` | `/api/audit` | Public | Paginated SHA-256 ledger. Query params: `search`, `entityType`, `action`, `page`, `pageSize` (max 100). Includes chain `integrity` object (`totalEvents`, `latestHash`, `verified`). |

### Constituencies
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/constituencies` | Public | Lists constituencies enriched with voter/verified/gender/booth stats. Filters: `search`, `region`, `tier`, `status`, `reservation`. |
| `POST` | `/api/constituencies` | Admin / Officer | Creates a new constituency (`201`). Returns `409` if `code` exists. Logs `CREATE_CONSTITUENCY`. |
| `GET` | `/api/constituencies/[id]` | Public | District deep-dive: constituency metadata, KPI summary, demographics, enriched polling stations, district audit logs. |
| `PATCH` | `/api/constituencies/[id]` | Admin / Officer | Updates constituency attributes or seals roll (`SEAL_ROLL` audit entry when status becomes `SEALED`). |
| `DELETE` | `/api/constituencies/[id]` | **Chief Admin Only** | Deletes an **empty** constituency. Returns `403` for Officer/Auditor and `409 Conflict` if any voters remain assigned. |

### Polling Stations
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/polling-stations` | Public | Lists stations with assigned voter counts & utilization %. Filters: `constituencyId`, `status`, `accessible=true`, `search`. |
| `POST` | `/api/polling-stations` | Admin / Officer | Provisions a new booth (`201`, `409` on duplicate `stationCode`). |
| `PATCH` | `/api/polling-stations/[id]` | Admin / Officer | Updates capacity, EVM count, readiness status, accessibility, or presiding officer. |
| `DELETE` | `/api/polling-stations/[id]` | Admin / Officer | Decommissions booth (assigned voters keep constituency with `polling_station_id = NULL`). |

### Master Voter Directory, NADRA, Biometrics & FRC Family
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/voters` | Public | Server-paginated master roll. Query params: `search`, `constituencyId`, `pollingStationId`, `status`, `gender`, `category`, `ageBracket`, `nadraStatus`, `residencyStatus`, `hasDisability`, `educationLevel`, `biometric` (`FULL`/`PENDING`), `sortBy`, `sortDir`, `page`, `pageSize`. |
| `POST` | `/api/voters` | Admin / Officer | Registers new Form-21 voter (`201`). Enforces `18+` age (`400`), unique CNIC & EPIC (`409`), station-to-constituency match (`400`), and returns shared-mobile warning if applicable. |
| `GET` | `/api/voters/[id]` | Public | Full voter dossier + `familyMembers` (FRC table) + `linkedHouseholdVoters` + `transfers` + `auditLogs`. |
| `PATCH` | `/api/voters/[id]` | Admin / Officer | Partial update of any voter field, status transitions, direct transfer provenance tracking, or `isDeceased` synchronization. |
| `DELETE` | `/api/voters/[id]` | Admin / Officer | Deletes voter record permanently (cascades `voter_family_members` & `transfer_requests`) and logs audit hash. |
| `POST` | `/api/nadra/check` | Public | Stateless pre-registration CNIC verification against NADRA Verisys sandbox / live API. |
| `POST` | `/api/voters/[id]/nadra-verify` | Admin / Officer | Runs NADRA verification for an existing voter, persists `nadraVerified`, `nadraStatus`, `nadraTrackingId`, `nadraRemarks`, auto-promotes `PENDING → VERIFIED` if verified, and writes `NADRA_VERIFY` audit log. |
| `POST` | `/api/voters/[id]/biometrics` | Admin / Officer | Body: `{ modality: "FACE" \| "THUMB", fingerType?, captureDataUrl?, livenessPassed?, qualityScore? }`. Computes SHA-256 template hash, persists confidence score & status, logs `BIOMETRIC_FACE` / `BIOMETRIC_THUMB`. |
| `GET` | `/api/voters/[id]/family` | Public | Lists linked CNIC / B-Form records in `voter_family_members`. |
| `POST` | `/api/voters/[id]/family` | Admin / Officer | Links a new family member, auto-links `linkedVoterId` if CNIC exists in `voters`, recalculates parent `familyMembersCount` & `voterMembersCount`. |
| `DELETE` | `/api/voters/[id]/family?memberId=` | Admin / Officer | Unlinks family member and resynchronizes parent family/voter counts. |
| `POST` | `/api/voters/bulk` | Admin / Officer | Body: `{ voterIds: number[], action: "VERIFY" \| "FLAG" \| "PENDING" \| "INACTIVE" \| "DECEASED" \| "TRANSFER" \| "NADRA_VERIFY", constituencyId?, notes? }` (max 200 IDs per batch). |
| `GET` | `/api/voters/export` | Public | Downloads **53-column RFC-4180 CSV with UTF-8 BOM** matching active query filters or `?ids=1,2,3`. Logs `CSV_EXPORT`. |
| `POST` | `/api/voters/import` | Admin / Officer | Body: `{ rows: IncomingRow[] }` (max 200 rows). Row-level validation with per-row error summary; auto-generates missing CNIC/EPIC IDs. Logs `CSV_IMPORT`. |

### Vote Transfers & Public Citizen Lookup
| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/transfers` | Public | Lists ECP Form-21 transfer petitions enriched with voter & origin/destination seat info (`?status=PENDING\|APPROVED\|REJECTED`). |
| `POST` | `/api/transfers` | Admin / Officer | Files a new transfer petition (`400` if destination matches current constituency). |
| `PATCH` | `/api/transfers/[id]` | Admin / Officer | Body: `{ decision: "APPROVED" \| "REJECTED", reviewNotes?, toPollingStationId? }`. Atomic PostgreSQL transaction on `APPROVED`. Returns `409` if already reviewed. |
| `GET` | `/api/lookup` | Public | Privacy-preserving 8300 lookup by `?mode=cnic&cnic=` (also accepts EPIC ID) or `?mode=details&fullName=&dob=&constituencyId=`. Masks phone & middle CNIC digits. |

---

## 6. Authentication, Session & RBAC Security Model

Implemented in `src/lib/auth.ts`:

- **Token Format**: HS256-signed JWT (`jose`) with 7-day expiration (`setExpirationTime("7d")`), payload carrying `{ id, name, email, role, department, badgeCode, avatarUrl }`.
- **Cookie Security**:
  - Name: `civitas_session`
  - Attributes: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 604800`, `secure: true` when `NODE_ENV === "production" && FORCE_HTTPS === "true"`.
  - Sign-out handling: `clearSessionCookie()` expires `civitas_session` (`expires: new Date(0)`) AND sets `civitas_signed_out=1` so `getSessionActor()` returns `null` (enforcing `401 Unauthorized` on all write APIs until an officer logs back in).
- **Default Sandbox Preview Note**: For zero-friction product evaluation prior to explicit sign-out, `getSessionActor()` falls back to `DEFAULT_PREVIEW_ACTOR` (`CHIEF_ADMIN`) only when neither `civitas_session` nor `civitas_signed_out=1` is present. **For strict live government deployment**, replace `return DEFAULT_PREVIEW_ACTOR;` in `src/lib/auth.ts` with `return null;` so unauthenticated visitors receive `401` immediately.

### Server-Enforced RBAC Permission Matrix

| Capability | `CHIEF_ADMIN` | `DISTRICT_OFFICER` | `AUDITOR` | Signed Out |
| :--- | :---: | :---: | :---: | :---: |
| View dashboards, rolls, analytics, audit logs | Yes | Yes | Yes | Yes |
| Public CNIC Lookup (`/lookup`) | Yes | Yes | Yes | Yes |
| Export 53-Column CSV reports | Yes | Yes | Yes | Yes |
| Register / Edit / Delete voters | Yes | Yes | `403` | `401` |
| Run NADRA verification & Batch NADRA | Yes | Yes | `403` | `401` |
| Capture / Verify Face & Thumb Biometrics | Yes | Yes | `403` | `401` |
| Add / Remove FRC CNIC family members | Yes | Yes | `403` | `401` |
| Mark Voter Deceased (`Died`) | Yes | Yes | `403` | `401` |
| Batch CSV Import | Yes | Yes | `403` | `401` |
| File & Approve/Reject Vote Transfers | Yes | Yes | `403` | `401` |
| Create / Edit / Delete Polling Stations | Yes | Yes | `403` | `401` |
| Create / Edit / Seal Constituencies | Yes | Yes | `403` | `401` |
| **Delete Empty Constituency** | **Yes** | **`403`** | **`403`** | **`401`** |

---

## 7. Validation Layer (`src/lib/validators.ts`)

All inbound mutations are parsed via `.safeParse()` using **Zod 4**:

- **CNIC Formatting & Regex**: Strips non-digits, auto-hyphenates to `XXXXX-XXXXXXX-X`, and validates `/^[1-8]\d{4}-\d{7}-\d$/` (ensuring valid Pakistan provincial leading digit `1–8`).
- **Statutory Age Rule**: `computeAgeFromDob(dateOfBirth)` enforced server-side in `POST /api/voters`, `PATCH /api/voters/[id]`, and `POST /api/voters/import`; applicants under `18` receive HTTP `400`.
- **Cross-Field Refinements (`superRefine`)**:
  - `voterMembersCount <= familyMembersCount` (rejects impossible counts).
  - When `residencyStatus === "ABROAD"`, both `abroadCountry` and `abroadCity` are strictly required.
- **Image Payload Guard**: `photoUrl` and `captureDataUrl` capped at `2,500,000` characters (~1.8 MB Base64). Client components compress images via HTML5 Canvas (`image/jpeg`, `0.82–0.84` quality, max `420–480px`).
- **Constituency–Station Referential Check**: API verifies selected `pollingStationId` belongs to the selected `constituencyId` before writing.

---

## 8. NADRA Pakistan Verisys Integration Engine

Implemented in `src/lib/nadra.ts`:

### Dual-Mode Execution
1. **Live Agency Proxy Mode** (`gatewayMode: "LIVE_NADRA_API"`): Automatically activates when both `NADRA_API_URL` and `NADRA_API_KEY` are set in `.env`. Sends an authenticated `POST` request with an 8-second timeout:
   ```json
   {
     "citizenNumber": "61101-4829104-1",
     "fullName": "Muhammad Usman Qureshi",
     "dateOfBirth": "1989-07-18",
     "issueDate": "2020-03-14"
   }
   ```
   Expected JSON response fields: `{ verified: boolean, expired?: boolean, deceased?: boolean, trackingId?: string, message?: string }`.
2. **Institutional Sandbox Verisys Mode** (`gatewayMode: "SANDBOX_VERISYS"`): Deterministic 4-point validation suite:
   - **Check 1 — 13-Digit Structure & Province Prefix**: Maps leading digit (`1`=KP, `2`=FATA/Merged, `3`=Punjab, `4`=Sindh, `5`=Balochistan, `6`=Islamabad ICT, `7`=Gilgit-Baltistan, `8`=AJK).
   - **Check 2 — Trailing Check-Digit Gender Parity**: NADRA assigns odd trailing digits (`1,3,5,7,9`) to Male citizens and even digits (`0,2,4,6,8`) to Female citizens. Mismatches produce status `MISMATCH`.
   - **Check 3 — Issue & Expiry Date Validity**: Verifies `issueDate < expiryDate` and checks expiry against UTC today (unless `cnicIsLifetime = true`). Expired cards produce status `EXPIRED`.
   - **Check 4 — CRMS Vital Status**: Reflects `isDeceased` status (`ALIVE` vs `DECEASED`).
   - Generates unique tracking code: `NADRA-VRS-2026-<8-HEX-SHA256>`.

---

## 9. Face & Thumb Biometric Pipeline & Hardware SDK Hooks

Implemented in `src/components/BiometricScannerPanel.tsx` and `src/app/api/voters/[id]/biometrics/route.ts`:

- **Facial Recognition (`modality: "FACE"`)**:
  - Uses browser WebRTC `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } })` or uploaded JPEG/PNG image.
  - Crops/compresses square frame via offscreen `<canvas>`, renders targeting reticle + 128-point landmark mesh overlay + animated CSS scanline.
  - Server hashes template material (`modality | cnicNumber | frame | timestamp`) with `SHA-256` and persists `face_biometric_status`, `face_match_score`, `face_template_hash`, and `face_capture_url`.
- **Thumb / Fingerprint Recognition (`modality: "THUMB"`)**:
  - Supports `RIGHT_THUMB`, `LEFT_THUMB`, `RIGHT_INDEX`, `LEFT_INDEX`.
  - Includes interactive optical sensor pad simulation AND scan image upload.
  - **Connecting Physical USB Scanners (SecuGen Hamster Pro / DigitalPersona / Suprema)**: Most USB biometric devices expose a local WebAPI service (`https://localhost:8443/SGIFPCapture`). Capture the ISO/IEC 19794-2 template or WSQ/BMP image and NFIQ quality score in the browser, then POST `{ modality: "THUMB", fingerType, captureDataUrl, qualityScore, livenessPassed: true }` directly to `/api/voters/[id]/biometrics`. No database schema changes are required.

---

## 10. Immutable SHA-256 Chained Audit Ledger

Implemented in `src/lib/audit.ts`:

Every mutation reads the most recent `event_hash` from `audit_logs` (`ORDER BY id DESC LIMIT 1`) and computes:

```text
event_hash(n) = SHA-256( JSON({
  prevHash: event_hash(n - 1),
  ts: Date.now(),
  actorName, actorRole, action,
  entityType, entityId, summary
}) )
```

- Genesis seed hash begins at `00000000000000000000000000000000`.
- **Append-Only Production Hardening**: In live deployments, revoke `UPDATE` and `DELETE` privileges on `audit_logs` from the application database role:
  ```sql
  REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM civitas_user;
  ```

---

## 11. Transactional Vote Transfer State Machine

```text
  [Citizen / Officer files Form-21]
                 │
                 ▼
            ┌─────────┐
            │ PENDING │
            └────┬────┘
        ┌────────┴────────┐
        ▼                 ▼
  ┌──────────┐      ┌──────────┐
  │ REJECTED │      │ APPROVED │  ──▶ Executes atomic PostgreSQL db.transaction():
  └──────────┘      └──────────┘      1. Resolves destination polling station
  (Voter stays on                     2. Computes max(serial_number) + 1 in target seat
   original seat)                     3. Saves previous_constituency_code & name
                                      4. Updates constituency_id, polling_station_id,
                                         status = 'TRANSFERRED', transferred_at = now()
                                      5. Marks transfer_requests.status = 'APPROVED'
                                      6. Writes TRANSFER_APPROVED SHA-256 audit log
```

Re-submitting a decision on a non-`PENDING` petition safely returns HTTP `409 Conflict`.

---

## 12. Frontend Design System, Fonts & Print CSS

- **Palette**: Executive Sovereign Navy (`#0F172A`), Institutional Blue (`#1D4ED8`), NADRA Civic Emerald (`#059669`), Crisp Canvas (`#F8FAFC`), Pure Card Surface (`#FFFFFF`), Subtle Slate Hairlines (`#E2E8F0`).
- **Typography (`next/font/google` in `src/app/layout.tsx`)**:
  - Headings / KPIs: `Plus Jakarta Sans` (`--font-display`) with `tabular-nums` alignment
  - UI Body: `Inter` (`--font-sans`)
  - CNICs / EPICs / Hashes / NTNs: `JetBrains Mono` (`--font-mono`)
  - Urdu Bilingual Labels (`معذوری`): `Noto Sans Arabic` (`--font-urdu`, `dir="rtl"`)
- **Collapsible & Scrollable Side Menu (`src/components/AppShell.tsx`)**:
  - Supports closing/opening on both **desktop** (`PanelLeftClose` / `PanelLeftOpen`, shortcut `Ctrl+B` / `⌘B`, persisted in `localStorage`) and **mobile** (slide-over drawer).
  - Main content viewport smoothly expands (`lg:pl-64` ↔ `lg:pl-0`).
  - Navigation list uses `min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth` paired with explicit **Scroll Up** (`ChevronUp`) and **Scroll Down** (`ChevronDown`) interactive bars (`scrollBy({ top: ±160, behavior: "smooth" })`) with live overflow tinting.

### 12.1 Vector A4 Reporting & Excel Engine (Zero Screen Print Policy)
Browser screen printing (`window.print()`) is **strictly prohibited and removed** across the entire codebase (`0` occurrences). All printing runs through three synchronized pipelines:
1. **Paginated True-A4 Screen View (`/reports`)**: Fetches `format=json` (`ReportDataset`) and splits rows into visual A4 paper sheets (`portrait`: 26/31 rows, `landscape`: 16/20 rows) with repeating top banner (`Printed by`, `Print time`, `Page X of Y`), Sovereign Navy masthead, filters, KPI cards on page 1, totals on final page, and SHA-256 footer digest.
2. **Server-Side Vector PDF (`src/lib/pdf-generator.ts`)**: Uses `jsPDF` `4.2.1` + functional `autoTable(doc, options)` `5.0.9` in exact ISO A4 (`210×297 mm` Portrait / `297×210 mm` Landscape). Performs a **two-pass chrome stamp** (`for (let p = 1; p <= doc.getNumberOfPages(); p++)`) to place exact **`Printed by`**, **`Print time`**, and **`Page X of Y`** on the **top of every single page** (plus footer mirror). Includes `toPdfSafeText()` so Urdu scripts render cleanly as readable Latin-equivalent `Mazoori (PWD)` inside standard Helvetica vector PDFs without missing-glyph boxes, while Screen View and `.xlsx` preserve native Unicode Urdu **`معذوری`**.
3. **Server-Side Native Excel (`src/lib/excel-generator.ts`)**: Uses `ExcelJS` `4.4.0` to build styled OpenXML `.xlsx` workbooks with ISO A4 `pageSetup: { paperSize: 9, orientation }`, repeating column headers (`printTitlesRow`), native Excel print header/footer (`oddHeader` with `Printed by`, `Print time`, and `Page &P of &N`), frozen panes, auto-filters, conditional status fill colors, and companion `Executive_Summary` + `Full_53_Col_Voter_Roll` worksheets.

### 12.2 Zero-Deprecated-API Compliance Audit Policy
Every release passes a strict **TypeScript Compiler AST audit** checking:
- Resolved call signatures (`checker.getResolvedSignature(call)`) for `@deprecated` JSDoc tags
- Type references (e.g., replaced all React 19 deprecated `React.FormEvent` with `React.SyntheticEvent<HTMLFormElement>`)
- Property accesses & Zod v4 syntax (replaced deprecated `z.ZodIssueCode.custom` with `"custom"` and `z.string().email()` with `z.email()`)
- Modern functional `autoTable(doc, opts)` instead of prototype patching
- `exceljs` OpenXML instead of outdated SheetJS `xlsx` `0.18.5`
- Next.js `serverExternalPackages: ["exceljs", "jspdf", "jspdf-autotable"]` in `next.config.ts`
- **Executable CI Script**: Run `node scripts/check-deprecated.mjs` anytime to verify zero deprecated TypeScript AST usages and zero `window.print()` invocations.
- **Audit result**: `0` deprecated calls, types, or properties · `0` `window.print()` calls · `0` ESLint errors across all files in `src/`.

---

## 13. Idempotent Database Seeding & Boot Guard

- **`src/db/seed.ts`**: Uses a deterministic linear congruential PRNG (`deterministicRand(20260419)`) so every fresh installation generates consistent, realistic Pakistani constituencies, 13-digit gender-parity CNICs,FRC family trees, overseas addresses, `معذوری` records, expired CNIC anomalies, duplicate mobile clusters, and transfer petitions. Checks `COUNT(*) FROM constituencies` before inserting so re-running is completely safe.
- **`src/db/ensure-seed.ts`**: Deduplicates concurrent cold-start seed checks using an in-memory promise singleton (`seedPromise` + `verifiedSeeded`).

---

## 14. Production Security Hardening & Scaling Guide

1. **Disable Preview Auto-Login**: Return `null` instead of `DEFAULT_PREVIEW_ACTOR` in `src/lib/auth.ts` for live public deployments.
2. **Rotate Seeded Passwords**: Replace all 3 demo officer passwords immediately after first boot.
3. **Strong `AUTH_SECRET`**: Use `>= 48` random bytes; never leave the fallback string in production.
4. **TLS / HTTPS Everywhere**: Terminate TLS 1.3 at Nginx/Cloudflare/ALB and set `FORCE_HTTPS="true"`.
5. **External Object Storage (Large Scale)**: For rolls exceeding `50,000+` electors with high-resolution portraits, migrate `photo_url` / `face_capture_url` from inline Base64 data URIs to encrypted **S3 / MinIO** buckets storing signed URLs.
6. **PostgreSQL Tuning**: Configure connection pooling (`PgBouncer` transaction pooling) if scaling horizontally across multiple Next.js containers, and consider `pg_trgm` GIN indexes on `voters.full_name` and `voters.address` for multi-million-row `ILIKE` searches.
7. **Rate Limiting**: Enforce Nginx `limit_req_zone` on `/api/auth/login` (e.g. `5r/m`) and `/api/lookup` (e.g. `30r/m`) to prevent brute-force credential stuffing or bulk CNIC scraping.
8. **Database Encryption & Backups**: Enable PostgreSQL TLS (`sslmode=require`), disk-level AES-256 encryption at rest, automated encrypted `pg_dump` backups with offsite replication, and quarterly restore drills.

---

*CivitasRoll Pakistan · Technical Architecture Reference · Revision 2026-R4*
