# CivitasRoll Pakistan — Complete User Guide: Developed Options & Reports
### End-User Operations Manual, Feature Inventory & Official Report Dictionary

| Metadata | Details |
| :--- | :--- |
| **Platform** | CivitasRoll Pakistan — Electoral Constituency, CNIC & NADRA Voter Registry |
| **Audience** | Chief Election Commissioners, District Returning Officers (DROs), Data Enumerators, Compliance Auditors & Citizens |
| **Revision Cycle** | `2026 General Electoral Roll · Phase 4.4` |
| **Modules Included** | 11 Complete Web Modules · **13 Official A4 Structured Reports** (Screen / Excel / PDF) · **5-Entity Excel `.xlsx` Upload & Download** |
| **Printing Policy** | ISO A4 Portrait (`210×297 mm`) & Landscape (`297×210 mm`) · **Zero Screen Print** (`Printed by`, `Print time`, `Page X of Y` at top of every page) |

---

## Table of Contents

1. [Officer Accounts, Roles & Quick-Start](#1-officer-accounts-roles--quick-start)
2. [Global Navigation & Productivity Controls](#2-global-navigation--productivity-controls)
3. [Complete Inventory of Developed Options (Module by Module)](#3-complete-inventory-of-developed-options-module-by-module)
   - [3.1 Executive Command Center (`/`)](#31-executive-command-center-)
   - [3.2 Electoral Constituencies Catalog (`/constituencies`)](#32-electoral-constituencies-catalog-constituencies)
   - [3.3 Constituency Deep-Dive Dossier (`/constituencies/[id]`)](#33-constituency-deep-dive-dossier-constituenciesid)
   - [3.4 Master Voter Directory (`/voters`)](#34-master-voter-directory-voters)
   - [3.5 Register / Edit Voter — 5-Tab Form-21 Modal](#35-register--edit-voter--5-tab-form-21-modal)
   - [3.6 Voter Dossier Drawer — 6-Tab Live Inspector](#36-voter-dossier-drawer--6-tab-live-inspector)
   - [3.7 Polling Stations & Booths (`/polling-stations`)](#37-polling-stations--booths-polling-stations)
   - [3.8 Constituency Transfer Queue (`/transfers`)](#38-constituency-transfer-queue-transfers)
   - [3.9 Analytics & Roll Hygiene (`/analytics`)](#39-analytics--roll-hygiene-analytics)
   - [3.10 Public Roll Lookup Portal 8300 (`/lookup`)](#310-public-roll-lookup-portal-8300-lookup)
   - [3.11 Immutable Audit Ledger (`/audit`)](#311-immutable-audit-ledger-audit)
   - [3.12 Documentation & Manuals Hub (`/docs`)](#312-documentation--manuals-hub-docs)
4. [Complete Voter Information Data Dictionary](#4-complete-voter-information-data-dictionary)
5. [All Developed Reports, Charts, Slips & Exports](#5-all-developed-reports-charts-slips--exports)
6. [Complete 53-Column CSV Export Dictionary](#6-complete-53-column-csv-export-dictionary)
7. [Batch CSV Import Template & Rules](#7-batch-csv-import-template--rules)
8. [Standard Operating Procedures (Step-by-Step SOPs)](#8-standard-operating-procedures-step-by-step-sops)
9. [Pre-Seeded Demo Dataset & Verified Sample CNICs](#9-pre-seeded-demo-dataset--verified-sample-cnics)

---

## 1. Officer Accounts, Roles & Quick-Start

Click your **Profile Card** at the bottom-left of the sidebar or the **Role Badge** in the top-right header to open the **Officer Access & RBAC Portal**, which provides three tabs:
- **Quick RBAC**: 1-click switching between the three official clearance tiers.
- **Sign In**: Email + password authentication with signed JWT session cookies.
- **Provision**: Create new official officer accounts (`8+` character password, badge auto-generated).

### Seeded Official Accounts

| Role | Display Name | Badge | Email | Default Password | Capabilities |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Chief Election Commissioner** (`CHIEF_ADMIN`) | Eleanor Vance | `CEC-001` | `admin@civitasroll.gov` | `CivitasAdmin2026!` | Full system control including deleting empty constituencies, sealing rolls, NADRA & biometric checks, voter CRUD, transfers, imports & exports. |
| **District Returning Officer** (`DISTRICT_OFFICER`) | Tariq Mehmood | `DRO-204` | `officer@civitasroll.gov` | `CivitasOfficer2026!` | Full operational access: register/edit/verify/flag/mark-died voters, NADRA & biometrics, FRC family linking, stations, Form-21 transfers, CSV import/export. *(Cannot delete constituencies.)* |
| **Compliance Auditor** (`AUDITOR`) | Ayesha Nair | `AUD-089` | `auditor@civitasroll.gov` | `CivitasAudit2026!` | **Read-Only clearance**: inspect every roll, analytics chart, e-CNIC slip, SHA-256 audit hash, and download CSV exports. All write/edit/delete attempts display a clear banner & server-enforced restriction. |

> **Security Note:** Change default passwords immediately when moving to live production.

---

## 2. Global Navigation & Productivity Controls

Available on every screen inside the persistent `AppShell`:

- **Collapsible & Scrollable Left Institutional Sidebar** *(works on BOTH Desktop & Mobile)*:
  - **Close / Reopen Toggle**: Click the **Close Side Menu** button at the top-right of the sidebar (or press **`Ctrl+B` / `⌘B`**) to collapse the sidebar on desktop and expand wide data tables/reports to 100% viewport width. Reopen anytime via the **`Menu`** button in the top-left header. State persists automatically in browser storage.
  - **Scroll Up & Scroll Down Controls**: The sidebar menu scrolls vertically via mouse wheel, touch swipe, or custom scrollbar **AND** includes dedicated **`Scroll Up`** (`▲`) and **`Scroll Down`** (`▼`) interactive buttons at the top and bottom of the navigation rail — supporting **single-click step scroll**, **press-and-hold continuous scroll**, and **double-click jump to top/bottom** — automatically highlighting in blue when off-screen items exist.
  - *Electoral Registry*: **Command Center**, **Constituencies**, **Voter Directory**, **Polling Stations**, **Transfer Queue** *(with live amber badge count of pending petitions)*.
  - *Reports, Intelligence & Trust*: **Reports (A4/PDF/XLS)**, **Analytics & Hygiene**, **Public Roll Lookup**, **Audit Ledger**, **Docs & Manuals**.
  - *Live Roll Cycle Card*: Shows active cycle (`2026 Revision · Phase 4.3`) and `Live DB` indicator.
  - *Officer Profile Card*: Displays avatar, name, badge code, and active clearance role.
- **Global Command Search Palette (`⌘K` on Mac / `Ctrl+K` on Windows & Linux)**:
  - Instant cross-table search across **Registered Voters** (by Name, 13-digit CNIC, EPIC ID, Mobile, Business Name, NTN, FRC #, Household ID — displays portraits & status pills), **Constituencies** (code, name, province, returning officer), **Polling Stations** (code, venue, ward), and **Quick Navigation Routes**.
  - Press `ESC` or click outside to close.
- **Status Banners**:
  - Amber banner when operating in **Compliance Auditor (Read-Only)** mode.
  - Blue banner when **Signed Out** with quick `Officer Sign In` button.
- **Toast Notification Stack** *(bottom-right)*: Instant confirmation/warning/error feedback with automatic dismiss for every action (register, verify, NADRA check, biometric scan, family sync, transfer, export).

---

## 3. Complete Inventory of Developed Options (Module by Module)

### 3.1 Executive Command Center (`/`)
High-level national operations dashboard summarizing the entire registry in real time:
- **Architectural Hero Masthead**: Quick buttons for **Register Elector (Form-21)**, **Open Biometric Dossier** *(flagship voter)*, and **Public CNIC Lookup**, plus live pills for **NADRA OK %**, **FRC Links**, and **Audit Chain Count**.
- **4 Primary Interactive KPI Cards** *(click any card to drill straight into the filtered view)*:
  1. `Total Registered Voters` (with verified % and NTN holder count)
  2. `NADRA CNIC Verified` (with expired CNIC alert count)
  3. `Constituencies & Booths` (active/sealed seats, ready/total booths, EVM count)
  4. `Face & Thumb Biometrics` (dual-matched %, separate face & thumb counts)
- **4 Special Cohort Quick-Filter Chips**:
  1. `Abroad (Overseas)` → jumps to `/voters?residencyStatus=ABROAD`
  2. `معذوری (Special)` → jumps to `/voters?hasDisability=true`
  3. `Vote Transferred` → jumps to `/voters?status=TRANSFERRED`
  4. `Deceased (Died)` → jumps to `/voters?status=DECEASED`
- **Interactive National Constituency Cartogram**: Click or hover any geometric district tile across all provinces; switch between **4 heatmap lenses** (`Verified %`, `Coverage %`, `Turnout %`, `Voters`) with live inline District Dossier Preview.
- **Clickable Bar Chart**: Registered vs. Verified voters per constituency (clicking any bar opens `/constituencies/[id]`).
- **Roll Status Donut & Gender Balance Bar**: Displays all 6 statuses including `Transferred` and `Deceased`.
- **Age Cohorts Chart**: Horizontal breakdown (`18–25`, `26–40`, `41–60`, `60+`).
- **Inline Pending Vote Transfers Queue**: Approve (`✓`) or Reject (`✗`) Form-21 transfer petitions straight from the homepage.
- **Live Audit Ledger Stream**: Latest 5 SHA-256 hashed governance events.

---

### 3.2 Electoral Constituencies Catalog (`/constituencies`)
Master directory of all constitutional seats (`NA`, `PP`, `PS`, `PK`, Municipal/UC):
- **View Mode Toggle**: Switch between **Executive Card Grid** and **Comparison Data Table**.
- **4 Filters**: Keyword search (code, name, officer, province), **Province / Region** dropdown, **Constitutional Tier** (`National Assembly NA`, `Provincial Assembly PP/PS/PK`, `Local Govt / UC Ward`), and **Status** (`Active Roll`, `Delimitation Review`, `Roll Sealed`).
- **Summary Strip**: Filtered Districts, Registered Electors, Verification Rate, Total Polling Booths.
- **Card / Row Details**: Seat code badge, tier tag, reservation type (`General Open`, `Women Reserved`, `Minority / Reserved`, `Special Rural Quota`), registered count, verified %, ready/total booths, coverage progress bar against target population, Returning Officer name, historical turnout %, micro gender split bar.
- **CRUD Actions**:
  - **+ New Constituency**: Gazette a new district with province autocomplete (`Islamabad ICT`, `Punjab`, `Sindh`, `Khyber Pakhtunkhwa`, `Balochistan`, `Gilgit-Baltistan`, `Azad Jammu & Kashmir`).
  - **Edit**: Update seat name, Returning Officer, contact, target population, wards, turnout %, area km², status (including **Sealing Roll**), or description.
  - **Delete** *(Chief Admin only)*: Safeguarded — blocks deletion if any voters remain assigned (`409 Conflict`).

---

### 3.3 Constituency Deep-Dive Dossier (`/constituencies/[id]`)
Dedicated management console for a single constitutional seat:
- **Seat Masthead**: Code, tier, reservation type, status badge, boundary profile description, Returning Officer card (name, email, area km², ward count, historical turnout %).
- **4 District KPIs**: Registered Voters (with coverage %), Verified Active %, Polling Stations (with avg load per booth), Pending & Flagged count.
- **Header Actions**: `Edit` district, `Register Voter` *(auto-preselects this constituency)*, and **`Export District CSV`**.
- **4 Tabs**:
  1. **Voter Roll**: Search within district, filter by **Polling Booth** and **Status** (incl. `Deceased`), showing Serial #, CNIC + EPIC ID, Portrait Photo, Name + `معذوری` tag, Family/Voter counts, Age/Gender, `House # / Street #` + Booth code, Category + Abroad location, and Status. Click any row to open the full slide-over Voter Dossier Drawer.
  2. **Polling Stations**: Station cards with booth load utilization bars (color-coded green/amber/red), EVM unit count, ADA/ramp badge, presiding officer, **+ Add Polling Station**, and inline **Edit**.
  3. **Demographics**: District-specific Age Cohort bar chart, Gender Balance donut chart, and Station Capacity vs. Assigned Voters comparison chart.
  4. **Audit Logs**: Filtered SHA-256 history referencing this constituency.

---

### 3.4 Master Voter Directory (`/voters`)
The central registry powering day-to-day electoral operations:
- **7 Status Pill Tabs** *(with live database counts)*:
  `All Electors` · `Verified` · `Pending Review` · `Vote Transferred` · `Flagged` · `Deceased (Died)` · `Inactive`
- **11 Multi-Facet Filters**:
  1. Unified text search (`CNIC`, `name`, `mobile`, `NTN`, `business name`, `House #`, `Street #`, `abroad country/city`, `guardian`, `FRC #`, `postal code`)
  2. `Constituency` dropdown
  3. Cascading `Polling Booth` dropdown *(auto-filters by selected constituency)*
  4. `NADRA Status` (`Verified`, `Not Verified`, `CNIC Expired`, `NADRA Pending`, `Mismatch`)
  5. `Location` (`In Pakistan Only`, `Abroad (Overseas)`)
  6. `Age Bracket` (`18–25`, `26–40`, `41–60`, `61+ Senior`)
  7. `Gender` (`Male`, `Female`, `Other`)
  8. `Biometrics` (`Face + Thumb Verified`, `Needs Biometric Capture`)
  9. `Education` (10 qualification levels)
  10. **`معذوری Only`** quick toggle button *(highlights special persons requiring accessibility)*
  11. `Reset` button to clear all filters at once
- **6 Sort Options**: Roll Order · Recently Added · Name (A–Z) · CNIC (Asc) · Longest Member (`memberFromDate`) · Age (Oldest).
- **Rich Table Columns**: Checkbox · Portrait Picture + Name + `معذوری` pill + Age/Gender + Mobile · 13-digit CNIC + NADRA badge + Expiry status *(red if expired)* · Interactive **Face** & **Thumb** biometric status icons · Constituency + Booth + `↳ from [prior seat]` provenance · `H# / St#` + Sector or Abroad `City, Country` pill · `Voter/Family` count + Business/Education + NTN · Status badge *(with DOD if deceased)* · `Open` Dossier button.
- **6 Floating Bulk Action Bar Options** *(select 1 to 200 voters)*:
  1. **Batch Verify NADRA**: Runs live NADRA Verisys validation across all selected CNICs at once.
  2. **Verify**: Marks selected voters as `VERIFIED`.
  3. **Transfer Vote**: Opens destination constituency selector and moves all selected voters atomically with provenance tracking.
  4. **Flag**: Flags selected voters for supervisory review.
  5. **Died**: Marks selected voters as `DECEASED` with today's date stamp.
  6. **CSV**: Exports only the selected voter IDs as a 53-column CSV.
- **Toolbar Actions**: **Upload Excel (`.xlsx`)** *(with 1-click formatted template download & live sheet preview)* · **Excel (`.xlsx`)** *(styled multi-sheet workbook incl. full 53-column roll)* · **A4 Report** *(opens `/reports` pre-filtered for Screen View / PDF / Excel)* · **CSV Import & Export** · **Register Voter**.
- **Excel Upload & Download Across All Lists**:
  - **Voters (`/voters`)**: Upload `.xlsx` + Download Template + Download styled 53-col `.xlsx` (also supports selected-rows Excel export from the floating Bulk Action Bar!).
  - **Constituencies (`/constituencies`)**: Upload `.xlsx` + Download Template + Download styled `.xlsx` summary.
  - **Polling Stations (`/polling-stations`)**: Upload `.xlsx` + Download Template + Download styled `.xlsx` booth matrix.
  - **CNIC Family Members / FRC (`/voters` → `FRC Excel` & `/reports` Excel Hub)**: Upload `.xlsx` + Download Template + auto-recalculates parent `Family Members` & `Voter Members` counts + Download full FRC `.xlsx`.
  - **Transfers (`/transfers`)**: Upload Form-21 `.xlsx` + Download Template + Download styled `.xlsx` + A4 Report.
  - **Audit Ledger (`/audit`)**: 1-click Download styled `.xlsx` + A4 PDF Report.
  - **Central Excel Hub (`/reports` left rail)**: 1-click **Up / Dn** buttons for all 5 live Excel lists (`Voters`, `Constituencies`, `Polling Stations`, `CNIC Family FRC`, `Vote Transfers`).
- **Server-Side Pagination**: 15 records per page with page count and Prev/Next controls.

---

### 3.5 Register / Edit Voter — 5-Tab Form-21 Modal
Clean guided registration modal accessible from `/`, `/voters`, and `/constituencies/[id]`:

| Step Tab | Included Options & Fields |
| :--- | :--- |
| **1. Photo & CNIC** | Portrait **Picture Upload** (JPG/PNG/WebP with auto-resize), **Live Webcam Capture** (`Snap` / `Stop`), demo studio portrait selector, `Remove` photo · **13-digit CNIC** auto-hyphenated (`XXXXX-XXXXXXX-X`), **CNIC Issue Date**, **CNIC Expiry Date**, **Lifetime CNIC** checkbox, **1-Click Inline `Verify CNIC with NADRA`** button with instant 4-point receipt · Constituency, Polling Booth, Vote Serial / EPIC ID (with generator), **Member From Date**, Roll Status. |
| **2. Personal & Tax** | Full Legal Name, Father/Husband/Guardian Name, **Date of Birth** with live **Age** & `18+` eligibility badge, Gender (with Odd/Even CNIC hint), Elector Category, **Mobile Number**, Email · **Education Qualification** (10 tiers), Degree/Institution Detail, **Business Name / Employer**, Occupation/Role, **NTN (National Tax Number)**, Active FBR ATL Tax Filer toggle. |
| **3. Addresses** | **Permanent Address (`مستقل پتہ`)**: **House #**, **Street #**, Sector/Block, Postal Code, Full Permanent Address · **Current Address (`موجودہ پتہ`)**: `Same as Permanent Address` smart toggle, Current House #, Current Street #, Block/Part Code, Full Current Address. |
| **4. Family & Abroad** | **NADRA FRC Family #**, Household ID, **Total Family Members**, **Voter Members** *(validated `<=` total family)* · **Currently in Pakistan or Abroad** segmented toggle → when **Abroad**, reveals **Country** (15+ presets with autocomplete) and **City** (smart city presets per country) · **Disability (`معذوری`)** toggle → **Disability Type** (bilingual English & Urdu), NADRA Special CNIC / Certificate #, Polling Station Accommodation Notes. |
| **5. Vital / Notes** | **Deceased (`Died / وفات`)** toggle → **Date of Death**, **NADRA CRMS Death Certificate #** · Prior Election Cycle Voted checkbox · Returning Officer / Field Enumeration Remarks. |

---

### 3.6 Voter Dossier Drawer — 6-Tab Live Inspector
Opens on clicking any voter row, portrait, CNIC, or `Open` button:
- **Sticky Dark Header**: Portrait photo *(grayscale if deceased)*, CNIC chip, Roll Status badge, NADRA status badge, Full Name, Constituency code & EPIC ID.
- **Tab 1 — `Dossier`**:
  - Conditional **Deceased Archival Banner** *(with `Restore Active` option)* and **Vote Transferred Provenance Banner** (`Moved from NA-XX → NA-YY`).
  - Quick Officer Bar: `Verify` · `Verify NADRA` · `Flag` · `Mark Died` *(inline Date of Death & Death Certificate # capture)* · `Edit`.
  - **CNIC, NADRA Pakistan & Biometrics Card**: Full CNIC, Issue/Expiry dates, expired warning, NADRA Tracking Ref, Face & Thumb statuses + `%` scores, latest expandable 4-point NADRA Verisys receipt.
  - **4 Summary Tiles**: Member From Date *(with computed tenure e.g. `8 yrs`)* · Family / Voters count · Location (`In Pakistan` / `Abroad City, Country`) · **`معذوری`** status.
  - **Structured Permanent & Current Address Cards** *(highlighting `House #` & `Street #`)*, **Education / Business / NTN Card**, **Identity & Contact Card**, **Constituency & Booth Card**, and safeguarded **Delete Voter** panel.
- **Tab 2 — `Biometrics` (Face & Thumb Recognition Lab)**:
  - **Facial Recognition & Liveness**: Side-by-side CNIC reference photo vs. live verification frame with geometric landmark mesh overlay and animated scanline. Options: `Live Camera`, `Upload Photo`, `Verify Face Match`. Saves confidence score (`%`) and SHA-256 face hash.
  - **Thumb & Fingerprint Scanner**: Finger selector (`Right Thumb / دائیں انگوٹھا`, `Left Thumb / بائیں انگوٹھا`, `Right Index`, `Left Index`), interactive optical scanner pad with progress bar, `Scan & Verify Thumb`, and `Upload Scan`. Saves minutiae match score (`%`) and SHA-256 template hash.
- **Tab 3 — `Family (CNIC)` (NADRA FRC Tree)**:
  - Top 3 summary cards: `Total Family Members`, `Voter Members`, `NADRA FRC #`.
  - Primary/Self reference card.
  - Full list of linked CNIC / B-Form members displaying Relation, Name, `Voter ✓` vs `Minor (B-Form)` vs `Non-Voter`, `Deceased`, `معذوری`, `Abroad` location, CNIC, Age, Mobile #.
  - **`+ Add Member`** inline form: Links new member, auto-connects if their CNIC exists in the master voter roll, and **auto-recalculates parent `Family Members` & `Voter Members` counts**.
  - Unlink (`Trash`) button with count re-sync.
  - **Co-Registered Voters Sharing Same FRC / Household**: Click any relative to jump directly to their dossier.
- **Tab 4 — `e-CNIC Card`**: Printable official digital smart voter slip with QR matrix, portrait, biometric pills, `معذوری` tag, abroad pill, transfer pill, and `DECEASED · ARCHIVED` watermark stamp if applicable.
- **Tab 5 — `Move Vote`**: File an official **ECP Form-21 Inter-Constituency Transfer Petition** *(automatically disabled if voter is marked deceased)*.
- **Tab 6 — `Audit`**: Lists all transfer petitions + chained SHA-256 audit log entries linked to this voter's CNIC / EPIC ID.

---

### 3.7 Polling Stations & Booths (`/polling-stations`)
- **4 KPI Cards**: Stations Ready (`X/Y`), Total Booth Capacity & Utilization %, Wheelchair Accessible % (ADA), Allocated EVM Units.
- **Filters**: Search (code, venue, ward, presiding officer), Constituency dropdown, Readiness (`Ready`, `Inspection`, `Maintenance`), `Accessible Only` checkbox.
- **Table & CRUD**: Station code, venue, ward/UC, address, constituency link, presiding officer, color-coded capacity progress bar, EVM count, ramp icon, status badge, **+ Add Station**, **Edit**, and **Delete/Decommission**.

---

### 3.8 Constituency Transfer Queue (`/transfers`)
- **4 Queue Tabs** *(with live counts)*: `All Petitions` · `Pending Review` · `Approved & Relocated` · `Rejected`.
- **Petition Cards**: Reference code (`TRF-2026-1041`), status badge, document proof ref (`ECP-F21-...`), clickable voter name & CNIC, visual route pill (`Origin Code → Destination Code + Proposed Booth`), relocation justification, filer/reviewer timestamps, and decision notes.
- **Actions**:
  - **`+ File Transfer Petition`**: Pick voter, destination seat, document ref, and reason.
  - **`Approve & Relocate`**: Atomically moves voter to the new constituency, marks status `Vote Transferred`, assigns new serial number, and writes provenance.
  - **`Reject`**: Prompts for optional rejection reason logged to the audit trail.

---

### 3.9 Official Reports Center (`/reports`) — Zero Screen Print Engine
Dedicated ISO A4 reporting workbench providing all **12 structured institutional reports** in **A4 Portrait (`210 × 297 mm`)** and **A4 Landscape (`297 × 210 mm`)**:
- **Mandatory Header on TOP of Every Single Page**:
  - **`Printed by:`** Officer Full Name, Badge Code & RBAC Role (e.g., `Eleanor Vance (CEC-001 · Chief Election Commissioner)`)
  - **`Print time:`** Exact formatted UTC timestamp (`DD MMM YYYY, HH:MM:SS UTC`)
  - **`Page X of Y:`** Exact page number out of total pages (also mirrored in footer with SHA-256 checksum digest)
- **3 True Output Formats (Zero `window.print()` Screen Print)**:
  1. **Screen View**: Paginated visual A4 paper sheets on screen with `Single Page` stepper (`Page 1 of N`) or `Show All Pages` mode, responsive A4 Portrait/Landscape proportions, Sovereign Navy masthead, KPI cards on page 1, repeating column headers & totals row.
  2. **Excel Format (`.xlsx`)**: Native OpenXML workbook styled via `ExcelJS` with ISO A4 `pageSetup`, repeating column headers, native Excel print header/footer (`Printed by`, `Print time`, `Page &P of &N`), frozen panes, auto-filters, conditional status colors, and companion `Executive_Summary` sheet (plus full `Full_53_Col_Voter_Roll` tab for Voters Roll!).
  3. **PDF Format (`.pdf`)**: Server-generated crisp **vector PDF** via `jsPDF` + `autoTable`. Includes **`Open A4 PDF (Print)`** (opens inline vector PDF in browser PDF viewer for direct printer output) and **`Download PDF (.pdf)`** (saves `.pdf` attachment). Every PDF/Excel export logs a `REPORT_PDF` / `REPORT_EXCEL` entry in the immutable SHA-256 audit ledger.

### 3.9b Analytics & Roll Hygiene (`/analytics`)
Dedicated intelligence & data-quality console featuring interactive Recharts visualizations, expired CNIC queue, duplicate mobile scanner, and direct **`A4 Reports`**, **`Excel (.xlsx)`**, and **`Brief PDF`** buttons (no screen print).

---

### 3.10 Public Roll Lookup Portal 8300 (`/lookup`)
Citizen-facing self-service verification portal modeled on Pakistan's ECP 8300 experience:
- **Search Mode 1**: **13-Digit Pakistan CNIC** *(auto-hyphenated)* or **ECP Vote Serial ID**, with 4 clickable verified demo CNIC chips (`NA-48`, `NA-128`, `NA-241`, `NA-31`).
- **Search Mode 2**: **Full/Partial Legal Name** + optional Date of Birth + optional Constituency.
- **Privacy Protection**: Automatically masks middle CNIC digits (`61101-••••104-1`) and mobile number (`+92-30••••2940`). Never exposes NTN, full house/street address, email, or biometric hashes publicly.
- **Output**: Match confirmation strip with NADRA + Roll status badges, **Printable Digital Voter Slip**, Constituency & Returning Officer card, and Assigned Polling Location card (with ramp readiness & overseas info).

---

### 3.11 Immutable Audit Ledger (`/audit`)
Tamper-evident governance log for courts, observers, and internal auditors:
- **Chain Integrity Banner**: Displays algorithm (`SHA-256 Chained Ledger`), Total Events count, and live `HEAD` hash digest.
- **Filters**: Search (officer name, CNIC/EPIC, action code, hash prefix, summary) + **Entity Type** (`Voter Records`, `Constituencies`, `Polling Stations`, `Transfer Petitions`, `CSV Exports / Reports`, `Officer Sessions`).
- **Expandable Rows**: Click any row to reveal the **Full 64-character SHA-256 Event Digest** and **Structured JSON Metadata Payload**.
- **Pagination**: 20 events per page, newest first.

---

### 3.12 Documentation & Manuals Hub (`/docs`)
In-app documentation portal exposing all three official project documents (`INSTALLATION.md`, `TECHNICAL_DOCUMENTATION.md`, and `USER_GUIDE_OPTIONS_AND_REPORTS.md`):
- Instant tab switcher between the 3 documents
- Live quick-search / section filter
- **Copy Raw Markdown** button
- **`PDF (Portrait)`** & **`PDF (Land)`** buttons — generate real server-side A4 vector PDFs with `Printed by`, `Print time`, and `Page X of Y` at the top of every page (no screen printing)
- **1-Click Download `.md` File** button for offline distribution

---

## 4. Complete Voter Information Data Dictionary

Every requested attribute is natively supported in PostgreSQL, Form-21 UI, Dossier Drawer, API, and 53-column CSV export:

| Requested Attribute | Field Label in App | Format / Options | Validation / Behavior |
| :--- | :--- | :--- | :--- |
| **Picture** | Official Portrait Picture | JPG / PNG / WebP upload, live webcam, or studio preset | Auto-resized client-side; up to 1.8 MB |
| **CNIC Number** | CNIC Number (13-digit) | `XXXXX-XXXXXXX-X` (auto-hyphenated) | Unique across DB (`409` on duplicate); leading digit `1–8` |
| **CNIC Issue Date** | CNIC Issue Date | `YYYY-MM-DD` | Must precede expiry date |
| **CNIC Expiry Date** | CNIC Expiry Date / Lifetime | `YYYY-MM-DD` or `Lifetime` toggle | Auto-flags expired cards in roll & hygiene queue |
| **NADRA Verification** | Verify CNIC with NADRA | `VERIFIED` / `PENDING` / `EXPIRED` / `MISMATCH` / `UNVERIFIED` | 4-point check + `NADRA-VRS-2026-XXXXXXXX` receipt |
| **Face Recognition** | Face Recognition & Liveness | Webcam / Upload / Match | Confidence score (`%`) + SHA-256 template hash |
| **Thumb Recognition** | Thumb / Fingerprint Scanner | Right/Left Thumb & Index · Sensor pad / Upload | Minutiae score (`%`) + SHA-256 template hash |
| **CNIC Family Members** | NADRA FRC Family Tree | Relational child records (`voter_family_members`) | CNIC/B-Form, relation, age, voter, `معذوری`, abroad, died |
| **Family Members** | Total Family Members | Integer (`1–60`) | Auto-synced when adding/removing FRC members |
| **Voter Members** | Voter Members | Integer (`0–60`) | Must be `<=` Total Family Members; auto-synced |
| **NTN** | NTN (National Tax Number) | e.g. `4189204-7` + `Active ATL Filer` flag | Searchable in Directory & `⌘K` |
| **Age** | Age | Integer (`18–120`) | Auto-computed from DOB; `<18` blocked (`400`) |
| **Date of Birth** | Date of Birth | `YYYY-MM-DD` | Required; updates age live |
| **Street #** | Street # (Permanent & Current) | e.g. `St-22` | Structured separate column |
| **House #** | House # (Permanent & Current) | e.g. `14-B` | Structured separate column |
| **Permanent Address** | Permanent Address (`مستقل پتہ`) | Multi-line text | Required (as per CNIC) |
| **Current Address** | Current Address (`موجودہ پتہ`) | Multi-line text | Includes `Same as Permanent Address` checkbox |
| **Mobile Number** | Mobile Number | e.g. `+92-300-5182940` | Duplicate scanner detects shared mobiles; masked publicly |
| **Vote Transferred** | Move to New Constituency | Form-21 Queue + Direct/Bulk Transfer | Atomic transaction; sets `Vote Transferred` + `Moved from` |
| **Died** | Deceased (`Died / وفات`) | Toggle + Date of Death + Death Cert # | Locks transfers; archival stamp on e-CNIC card |
| **Member From Date** | Member From Date | `YYYY-MM-DD` | Auto-computes tenure (`8 yrs`, `4 yrs 3 mo`) |
| **معذوری (Disability)** | Disability / `معذوری` | 6 bilingual Urdu/English types + Cert # + Notes | See table below |
| **Pakistan or Abroad** | Current Residency | `In Pakistan` \| `Abroad (Overseas)` | Segmented toggle |
| **Abroad Country & City** | Country & City | 15+ countries & city presets (or custom) | Required whenever `Abroad` is selected |
| **Education** | Education Qualification | 10 levels + Degree / Institution Detail | Filterable & charted on `/analytics` |
| **Business Name** | Business Name & Occupation | Text (e.g. `Margalla Builders Pvt Ltd`) | Searchable in Directory & `⌘K` |

### Bilingual `معذوری` (Disability) Classifications

| Code | English Label | Urdu Label (`dir="rtl"`) |
| :--- | :--- | :--- |
| `NONE` | None | کوئی نہیں |
| `PHYSICAL_MOBILITY` | Physical / Mobility | جسمانی معذوری |
| `VISUAL` | Visual Impairment | بصارت کی معذوری |
| `HEARING` | Hearing Impairment | سماعت کی معذوری |
| `SPEECH` | Speech Impairment | گویائی کی معذوری |
| `INTELLECTUAL` | Intellectual / Cognitive | ذہنی معذوری |
| `MULTIPLE` | Multiple Disabilities | متعدد معذوریاں |

---

## 5. All Developed Reports, Charts, Slips & Exports

### 5.1 Thirteen Official A4 Printable Reports (`/reports`)
Every report below supports **A4 Portrait**, **A4 Landscape**, **Screen View**, **Excel (`.xlsx`)**, and **Vector PDF (`.pdf`)** with **`Printed by`**, **`Print time`**, and **`Page X of Y`** printed on the top of **every page** (zero screen print):

| Code | Report Title | Default A4 | Available Filters |
| :---: | :--- | :---: | :--- |
| `ECP-RPT-01` | **Master Voter Roll Report** *(Excel includes all 53 columns)* | Landscape | Constituency, Status, NADRA, Residency, `معذوری`, Search |
| `ECP-RPT-02` | **Constituency Summary & Coverage Report** *(w/ Totals Row)* | Landscape | Province / ICT, Search |
| `ECP-RPT-03` | **Polling Stations & Booth Capacity Report** *(w/ Totals Row)* | Landscape | Constituency, Station Readiness, Search |
| `ECP-RPT-04` | **NADRA Verification & Expired CNIC Report** | Landscape | Constituency, NADRA Status, Search |
| `ECP-RPT-05` | **Face & Thumb Biometric Audit Report** | Landscape | Constituency, Search |
| `ECP-RPT-06` | **Overseas Pakistani Voters Report (Abroad Country & City)** | Landscape | Constituency, Search |
| `ECP-RPT-07` | **Special Persons / Disability (`معذوری`) Report** | Landscape | Constituency, Search |
| `ECP-RPT-08` | **Vote Transfer Petitions Report (ECP Form-21)** | Landscape | Petition Status (`Pending`/`Approved`/`Rejected`), Search |
| `ECP-RPT-09` | **Deceased (Died) Archival Vital Roll** | Portrait | Constituency, Search |
| `ECP-RPT-10` | **CNIC Family Tree (NADRA FRC) Report** | Landscape | Constituency, Search |
| `ECP-RPT-11` | **Roll Hygiene & Duplicate Anomaly Report** | Portrait | Constituency |
| `ECP-RPT-12` | **Immutable SHA-256 Audit Ledger Report** | Landscape | Entity Type, Search |
| `ECP-RPT-13` | **Executive Demographic & Analytics Summary** *(w/ Totals Row)* | Portrait | Constituency |

*Plus Individual **Official Voter e-CNIC Card & Dossier** in **A4 PDF & Excel (`.xlsx`)** (`/api/reports/voter-card/[id]`, Portrait & Landscape, officer copy & privacy-masked 8300 public copy) and **Official Documentation PDFs** (`/api/docs/[slug]?format=pdf`). Pressing `Ctrl+P` / `⌘+P` on `/reports` automatically intercepts browser screen print and opens the true generated A4 Vector PDF.*

### 5.2 Interactive Dashboards, Charts & Legacy CSV Exports

| # | Report / Visualization Name | Where to Access | Format / Action |
| :---: | :--- | :--- | :--- |
| 1 | **Executive National KPI Summary** | `/` (Command Center) | Live interactive cards (Total, Verified, NADRA, Biometrics, Seats, Booths, EVMs, Abroad, `معذوری`, Transferred, Deceased) |
| 2 | **Interactive National Constituency Cartogram** | `/` (Command Center) | SVG Heatmap with 4 switchable lenses (`Verified %`, `Coverage %`, `Turnout %`, `Voters`) & hover/click preview |
| 3 | **Registered vs. Verified Voters by Constituency** | `/` (Command Center) | Clickable Recharts dual-bar chart |
| 4 | **National Roll Status Donut & Gender Balance** | `/` (Command Center) | Donut chart across all 6 statuses + proportional gender strip |
| 5 | **Age Cohort Electorate Chart** | `/` (Command Center) | Horizontal bar chart (`18–25`, `26–40`, `41–60`, `60+`) |
| 6 | **Constituency Comparison Table Report** | `/constituencies` (Table view) | Multi-column comparison sortable/filterable by province, tier & status |
| 7 | **Single-Constituency Demographic & Booth Load Report** | `/constituencies/[id]` → `Demographics` | Age cohort bars, Gender donut, Booth Capacity vs. Assigned bar chart |
| 8 | **Single-Constituency Roll CSV Export** | `/constituencies/[id]` → `Export District CSV` | 53-column UTF-8 BOM `.csv` scoped strictly to that constituency |
| 9 | **Provincial Registration vs. Target Report** | `/analytics` | Grouped bar chart comparing Target vs. Registered vs. Verified across provinces |
| 10 | **Overseas Pakistani Voters by Country Report** | `/analytics` | Horizontal bar chart ranking diaspora elector counts by country |
| 11 | **Education Qualification Attainment Report** | `/analytics` | Progress bar breakdown with headcounts & percentages |
| 12 | **`معذوری` (Disability) Accommodation Report** | `/analytics` | Bilingual English/Urdu headcount breakdown by disability type |
| 13 | **Monthly Enrollment & Verification Velocity** | `/analytics` | Dual-series Recharts Area chart showing registration trends |
| 14 | **Expired CNIC Renewal Queue *(Anomaly Report)*** | `/analytics` | Live list of expired CNICs with expiry dates & 1-click dossier links |
| 15 | **Shared Mobile & Duplicate Anomaly Scanner** | `/analytics` | Groups cross-constituency voters sharing identical mobile numbers + flagged list |
| 16 | **Executive Constituency Brief Vector PDF** | `/analytics` → `Brief PDF` | Server-generated A4 Landscape vector PDF with `Printed by`, `Print time`, `Page X of Y` (zero screen print) |
| 17 | **Master 53-Column Roll (Excel `.xlsx` & CSV)** | `/voters` → `Excel` / `CSV` | Dynamic filtered OR selected-rows styled `.xlsx` workbook + UTF-8 BOM CSV (Urdu `معذوری` ready) |
| 18 | **Polling Station Capacity & Readiness Report** | `/polling-stations` → `Excel` / `A4 Report` | Booth utilization %, ADA accessibility %, EVM inventory & status table + Excel upload |
| 19 | **Official Smart Voter Slip PDF (e-CNIC Card)** | Voter Dossier → `e-CNIC Card` & `/lookup` | Generated A4 Portrait/Landscape vector PDF with embedded portrait, crest seal, vector QR code, FRC family table & Deceased stamp |
| 20 | **Immutable SHA-256 Compliance Audit Report** | `/audit` | Paginated, filterable ledger with expandable full SHA-256 digest & JSON metadata |

---

## 6. Complete 53-Column CSV Export Dictionary

Generated by `GET /api/voters/export` (filename: `civitasroll-pk-voters-YYYY-MM-DD.csv`). Prefixed with **UTF-8 BOM (`\uFEFF`)** so Microsoft Excel displays Urdu headers (`معذوری`) cleanly without mojibake.

| # | Exact CSV Header | Example Value |
| :---: | :--- | :--- |
| 1 | `CNIC Number` | `61101-4829104-1` |
| 2 | `CNIC Issue Date` | `2020-03-14` |
| 3 | `CNIC Expiry Date` | `2030-03-14` or `LIFETIME` |
| 4 | `Lifetime CNIC` | `YES` / `NO` |
| 5 | `NADRA Status` | `VERIFIED` |
| 6 | `NADRA Tracking ID` | `NADRA-VRS-2026-9A84F2C1` |
| 7 | `Face Recognition` | `VERIFIED` |
| 8 | `Face Score %` | `98.70` |
| 9 | `Thumb Recognition` | `VERIFIED` |
| 10 | `Thumb Score %` | `97.90` |
| 11 | `Vote Serial / EPIC ID` | `ECP-048-100001` |
| 12 | `Full Name` | `Muhammad Usman Qureshi` |
| 13 | `Father / Guardian Name` | `Tariq Mahmood Qureshi` |
| 14 | `Date of Birth` | `1989-07-18` |
| 15 | `Age` | `36` |
| 16 | `Gender` | `MALE` |
| 17 | `Mobile Number` | `+92-300-5182940` |
| 18 | `Email` | `usman.qureshi@civitasmail.pk` |
| 19 | `NTN Number` | `4189204-7` |
| 20 | `Tax Filer` | `YES` / `NO` |
| 21 | `Education Level` | `MASTERS` |
| 22 | `Education Detail` | `MBA Finance — NUST Business School` |
| 23 | `Occupation` | `Business Owner` |
| 24 | `Business Name` | `Margalla Builders & Exports Pvt Ltd` |
| 25 | `House #` | `14-B` |
| 26 | `Street #` | `St-22` |
| 27 | `Sector / Block` | `Sector F-7/2` |
| 28 | `Permanent Address` | `House # 14-B, Street # St-22, Sector F-7/2, Islamabad, Islamabad ICT` |
| 29 | `Current Address` | `House # 14-B, Street # St-22, Sector F-7/2, Islamabad, Islamabad ICT` |
| 30 | `Postal Code` | `44000` |
| 31 | `FRC Family #` | `FRC-611-10400` |
| 32 | `Family Members` | `5` |
| 33 | `Voter Members` | `3` |
| 34 | `Member From Date` | `2018-04-12` |
| 35 | `Disability (معذوری)` | `YES` / `NO` |
| 36 | `Disability Type` | `PHYSICAL_MOBILITY` or `NONE` |
| 37 | `Disability Cert #` | `NADRA-PWD-2024-4182` |
| 38 | `Residency (Pakistan/Abroad)` | `IN_PAKISTAN` / `ABROAD` |
| 39 | `Abroad Country` | `United Arab Emirates` |
| 40 | `Abroad City` | `Dubai` |
| 41 | `Deceased (Died)` | `YES` / `NO` |
| 42 | `Date of Death` | `2025-08-14` |
| 43 | `Death Certificate #` | `CRMS-DC-2025-70123` |
| 44 | `Roll Status` | `VERIFIED` / `TRANSFERRED` / `DECEASED` |
| 45 | `Moved From Constituency` | `NA-48` *(populated if transferred)* |
| 46 | `Constituency Code` | `NA-48` |
| 47 | `Constituency Name` | `Islamabad-III Federal Central` |
| 48 | `Province / Region` | `Islamabad ICT` |
| 49 | `Polling Station Code` | `PS-048-A` |
| 50 | `Polling Station Name` | `Islamabad Govt. Model High School — Booth 01` |
| 51 | `Ward / UC` | `UC-01` |
| 52 | `Block / Part` | `Block-01` |
| 53 | `Serial` | `1` |

---

## 7. Excel (`.xlsx`) & CSV Batch Upload Templates & Rules

### 7.1 Upload & Download Excel (`.xlsx`) Workbooks *(Recommended)*
Available directly on **`/voters`**, **`/constituencies`**, **`/polling-stations`**, **`/transfers`**, and inside the central **Excel Lists Hub** on **`/reports`**:
1. Click **`Upload Excel`** (or **`FRC Excel`** on `/voters` for CNIC family trees).
2. Click **`Download Template (.xlsx)`** (`/api/excel/template?entity=voters|constituencies|polling-stations|family-members|transfers`). Each template contains:
   - **`Import_Data` tab**: Green-highlighted required headers, dark-navy optional headers, frozen top row, and pre-filled sample rows.
   - **`Instructions_&_Codes` tab**: Formatting guide + live valid **Constituency Codes** pulled straight from PostgreSQL.
3. Fill up to **200 rows** (max **10 MB** `.xlsx` file). Excel date cells are automatically normalized to `YYYY-MM-DD`. You may also re-upload previously exported CivitasRoll `.xlsx` workbooks (row-6 headers are auto-detected).
4. Click **`Browse .xlsx File`** to inspect the live server-parsed preview table, then click **`Import Rows to DB`**.

### 7.2 Batch CSV Import *(Optional / Legacy)*
Open `/voters` → click **`CSV`** upload in the filter strip (maximum **200 rows per batch**). Click **`Load verified 3-row sample batch`** inside the modal to test immediately.

- **Required Columns**: `fullName`, `dateOfBirth` (`YYYY-MM-DD`), `phone`, `permanentAddress` (or `address`), `constituencyCode` (must match an existing seat code like `NA-48`, `NA-128`, `NA-241`).
- **Optional Columns**: `cnicNumber`, `cnicIssueDate`, `cnicExpiryDate`, `cnicFamilyNumber`, `epicNumber`, `guardianName`, `gender`, `email`, `houseNumber`, `streetNumber`, `currentAddress`, `postalCode`, `ntnNumber`, `educationLevel`, `businessName`, `occupation`, `memberFromDate`, `familyMembersCount`, `voterMembersCount`, `hasDisability` (`YES`/`NO`), `disabilityType`, `residencyStatus` (`IN_PAKISTAN`/`ABROAD`), `abroadCountry`, `abroadCity`, `isDeceased` (`YES`/`NO`), `dateOfDeath`, `status`.
- **Automatic Protections**: Skips minors (`<18`), duplicate CNICs, duplicate EPIC IDs, invalid CNIC syntax, and unknown constituency codes — reporting exact row numbers without aborting valid rows.

---

## 8. Standard Operating Procedures (Step-by-Step SOPs)

### SOP-1: Registering a New Elector & Verifying NADRA
1. Ensure you are signed in as `CHIEF_ADMIN` or `DISTRICT_OFFICER`.
2. Click **Register Voter** on `/` or `/voters`.
3. **Tab 1**: Upload portrait photo (or snap via webcam), enter 13-digit CNIC, Issue & Expiry dates, pick Constituency & Booth, enter Member From Date, then click **`Verify CNIC with NADRA`**.
4. **Tab 2**: Enter Name, Father/Guardian, DOB *(confirm green `✓` 18+ badge)*, Gender, Mobile #, Education, Business Name, and NTN.
5. **Tab 3**: Enter Permanent `House #`, `Street #`, Sector, Postal Code & Address; keep or uncheck `Same as Permanent Address`.
6. **Tab 4**: Enter FRC #, Family & Voter member counts, mark `In Pakistan` or `Abroad` *(with Country & City)*, and toggle **`معذوری`** if applicable.
7. **Tab 5**: Add remarks and click **Register Voter**.

### SOP-2: Completing Face & Thumb Biometric Verification
1. Locate voter in `/voters` (or via `⌘K` search) and click **`Open`**.
2. Switch to the **`Biometrics`** tab.
3. For **Face**: Click `Live Camera` (or `Upload Photo`) → click **`Verify Face Match`**. Confirm green confidence badge and SHA-256 hash.
4. For **Thumb**: Select finger (`Right Thumb / دائیں انگوٹھا`, etc.) → tap the optical pad or click **`Scan & Verify Thumb`** (or `Upload Scan`).

### SOP-3: Transferring a Vote to a New Constituency (Form-21)
1. Open the voter's dossier → click **`Move Vote`** tab (or go to `/transfers` → **`+ File Transfer Petition`**).
2. Choose Destination Constituency, Proposed Polling Station, Form-21 document reference, and reason → Submit.
3. Returning Officer navigates to **`/transfers`** → reviews petition → clicks **`Approve & Relocate`**.
4. Voter is atomically transferred, status updates to **`Vote Transferred`**, and `Moved from [OLD_CODE]` appears on the roll and e-CNIC card.

### SOP-4: Recording a Deceased (Died) Voter
1. Open voter's dossier → click **`Mark Died`** in the quick action bar.
2. Enter **Date of Death** and **NADRA CRMS Death Certificate #** → click **`Confirm Record Death`**.
3. The voter moves under the **`Deceased (Died)`** tab, receives the archival watermark on their e-CNIC card, is blocked from transfers, and remains preserved for statutory audit compliance.

---

## 9. Pre-Seeded Demo Dataset & Verified Sample CNICs

| Table | Seeded Records | Highlights |
| :--- | :---: | :--- |
| **Constituencies** | **12** | `NA-48` Islamabad · `NA-56` Rawalpindi · `NA-128` & `PP-161` Lahore · `NA-71` Sialkot · `NA-104` Faisalabad · `NA-148` Multan (`Delimitation Review`) · `NA-241` & `PS-110` Karachi (`Roll Sealed`) · `NA-31` & `PK-78` Peshawar · `NA-263` Quetta |
| **Polling Stations** | **36** | 3 stations per constituency with ADA ramp & EVM tracking |
| **Voters** | **168** | Complete Pakistani profiles covering NADRA verified, expired CNIC alerts, dual biometrics, overseas Pakistanis, **`معذوری`** special voters, deceased archival entries, and NTN filers |
| **CNIC Family Members (FRC)** | **289** | Relational spouses, parents, sons & daughters linked via FRC # |
| **Transfer Petitions** | **8** | 5 Pending, 2 Approved, 1 Rejected |
| **Audit Log Entries** | **14** | Cryptographically chained SHA-256 governance history |

### Verified Sample CNICs for Testing `/lookup` & `/voters`
- **`61101-4829104-1`** — *Muhammad Usman Qureshi* (`NA-48` Islamabad · Flagship complete profile with portrait, NADRA ✓, Face 98.7%, Thumb 97.9%, NTN, MBA, Business, and 4 linked FRC family members)
- **`35202-4126489-5`** — *Salman Mirza* (`NA-128` Lahore · Verified)
- **`42301-4137766-5`** — *Abdul Rehman Qureshi* (`NA-241` Karachi South · Verified)
- **`17301-4142799-4`** — *Rubina Bajwa* (`NA-31` Peshawar · Verified)

---

*CivitasRoll Pakistan · End-User Operations Manual & Reports Catalog · Revision 2026-R4*
