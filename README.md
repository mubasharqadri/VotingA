# CivitasRoll Pakistan — Electoral Constituency, CNIC & NADRA Voter Registry

Enterprise-grade fullstack electoral roll management platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **PostgreSQL**, **Drizzle ORM**, **Tailwind CSS 4**, **Recharts**, and **Zod**.

## Official Documentation Suite

| Document | File Path | In-App Route | Description |
| :--- | :--- | :--- | :--- |
| **Installation & Deployment Guide** | [`docs/INSTALLATION.md`](./docs/INSTALLATION.md) | `/docs?doc=installation` | Step-by-step installation for **Web / Cloud** (VPS + Nginx + SSL + PM2, Vercel, Docker Compose), **Windows** (10/11 & Server), and **Linux** (Ubuntu/Debian & RHEL/Rocky). |
| **Technical Documentation** | [`docs/TECHNICAL_DOCUMENTATION.md`](./docs/TECHNICAL_DOCUMENTATION.md) | `/docs?doc=technical` | System architecture, exact dependencies (`exceljs`, `jspdf`, `jspdf-autotable`), 7-table PostgreSQL ERD, 28 REST APIs, zero-deprecated-API policy, A4 reporting engine, RBAC, NADRA & biometrics. |
| **User Guide: Options & Reports** | [`docs/USER_GUIDE_OPTIONS_AND_REPORTS.md`](./docs/USER_GUIDE_OPTIONS_AND_REPORTS.md) | `/docs?doc=user-guide` | Complete catalog of all 11 modules, collapsible/scrollable sidebar, **13 official A4 Portrait/Landscape reports** (Screen/Excel/PDF, zero screen print), **5-entity Excel `.xlsx` upload/download**, voter fields (incl. Urdu **معذوری**) & 53-col dictionary. |

## Quick Start

```bash
npm install
npx drizzle-kit push --force
npx tsx src/db/seed.ts
npm run dev
# Open http://localhost:3000
```

See [`docs/INSTALLATION.md`](./docs/INSTALLATION.md) for full Windows, Linux, and Cloud HTTPS deployment instructions.
