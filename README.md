# Extractly — Enterprise Business Intelligence & Autonomous Outreach Platform

Extractly is a full-stack, enterprise-grade data harvesting, business intelligence, SEO auditing, and AI-driven automated WhatsApp outreach platform. It combines high-throughput multi-source scrapers, headless browser rendering engines, automated technical website audits, CRM pipeline management, and autonomous WhatsApp sales campaigns powered by generative AI.

---

## 🌟 Executive Summary & Feature Matrix

The platform includes **11 core modules** spanning **45+ enterprise features**:

| Module | Core Purpose | Key Technologies |
| :--- | :--- | :--- |
| **1. Multi-Source Scraper Engine** | Extracts verified business leads, phones, addresses, photos, and reviews | Playwright, Chromium, Stealth Plugins, Cheerio |
| **2. Technical & SEO Audit Engine** | Generates 0–100 SEO scores, performance metrics, and responsive device previews | Headless Playwright, Cheerio, Screenshot pipeline |
| **3. Tech Stack Detector** | Analyzes scripts, meta tags, and CMS fingerprints to identify lead opportunities | Custom pattern-matching heuristics |
| **4. AI Message Synthesis** | Crafts hyper-personalized B2B WhatsApp pitches based on business audits | OpenRouter API, Gemma 31B IT / LLMs |
| **5. WhatsApp Outreach Engine** | Dispatches rate-limited campaigns and logs delivery status | Sandesh Public API, REST engine |
| **6. Phone Normalizer (E.164)** | Automatically detects country calling codes and sanitizes international numbers | `libphonenumber-js` + AI Geolocation Engine |
| **7. Live WhatsApp Message Room** | Responsive unified inbox for chats, conversation threads, and direct replies | Next.js Server Components + REST sync |
| **8. Autonomous Background Crons** | Automatically refreshes business data and fires daily marketing campaigns | Next.js `instrumentation.ts` + Vercel Cron |
| **9. CRM Pipeline & Kanban Board** | Drag-and-drop lead stage progression from Potential to Converted | Full-stack state sync, Prisma ORM |
| **10. Analytics & Business Reporting** | Interactive charts for conversion rates, SEO scores, and campaign metrics | Recharts, Tailwind CSS, Lucide Icons |
| **11. Multi-Tenant Auth & Security** | User authentication, session tokens, and strict tenant data isolation | JWT (Jose), Bcrypt, HTTP-only Cookies |
| **12. Autonomous Daily Pipeline** | Deterministic target fulfillment, WhatsApp availability verification, zero-waste scraping | [Full Documentation (DAILY_PIPELINE.md)](./docs/DAILY_PIPELINE.md) |

---

## 🏗️ High-Level Architecture

```mermaid
graph TD
    UI[Next.js 16 Web Dashboard] --> Auth[JWT & Middleware Security]
    UI --> Scraper[Playwright Harvesting Engine]
    UI --> Analyzer[Automated Audit & Tech Detector]
    UI --> AutoSender[AutoSender & WhatsApp Hub]
    UI --> CRM[Pipeline & Business Matrix]
    UI --> ChatRoom[Sandesh WhatsApp Message Room]

    Scraper --> |Google Maps / Yelp / YellowPages| RawData[Business Records]
    RawData --> MySQL[(MySQL 8 Database via Prisma)]
    Analyzer --> |SEO / SSL / Load Time / Screenshots| MySQL
    
    AutoSender --> |OpenRouter LLM| AIMessage[Personalized Sales Pitch]
    AIMessage --> Normalizer[E.164 Phone Normalizer]
    Normalizer --> SandeshAPI[Sandesh WhatsApp Public API]
    SandeshAPI --> WhatsAppNetwork[Live WhatsApp Network]

    CronScheduler[Local Scheduler / Vercel Cron] --> |10:00 AM IST| DailyRefresh[Daily Business Refresh]
    CronScheduler --> |10:30 AM IST| DailyOutreach[AI WhatsApp Campaign Fire]
```

---

## 📦 Directory Structure & Component Breakdown

```
scrape/
├── prisma/
│   └── schema.prisma             # Comprehensive database schema (MySQL 8)
├── public/
│   ├── analysis-screenshots/     # Generated responsive website audit captures
│   └── diagnostics/              # Scraper diagnostic captures and logs
├── src/
│   ├── app/                      # Next.js App Router (Pages & API Endpoints)
│   │   ├── (auth)/               # Login & Registration flows
│   │   ├── admin/                # Administrator user management
│   │   ├── autosender/           # AutoSender control room & campaign settings
│   │   ├── business/[slug]/      # In-depth single business intelligence dossier
│   │   ├── data-center/          # Bulk export and tenant data center
│   │   ├── extractors/           # Interactive scraper launchpad
│   │   ├── lead-targeting/       # Filtered lead prioritization view
│   │   ├── messages/             # Live WhatsApp unified messaging room
│   │   ├── pipeline/             # Visual CRM sales pipeline (Kanban)
│   │   ├── settings/             # System and API credential configuration
│   │   ├── tech-scanner/         # On-demand URL technology auditor
│   │   └── api/                  # 30+ RESTful API endpoints
│   ├── components/
│   │   ├── dashboard/            # Core dashboard tables, boards, and modals
│   │   ├── forms/                # Form validation and input handlers
│   │   ├── layout/               # Navbar, Sidebar, Breadcrumbs, Theme Toggle
│   │   ├── providers/            # AuthProvider & ThemeProvider
│   │   └── ui/                   # Reusable UI primitives (Buttons, Cards, Modals)
│   ├── lib/
│   │   ├── auth.ts               # JWT signing, cookie verification, password hashing
│   │   ├── cron-scheduler.ts     # In-app background cron scheduler
│   │   ├── phone-normalizer.ts   # E.164 international phone number engine
│   │   ├── prisma.ts             # Prisma client with pooled MariaDB driver
│   │   ├── sandesh.ts            # Sandesh WhatsApp API client wrapper
│   │   └── scraper-core.ts       # Playwright scraping engine (Maps, Yelp, YP)
│   ├── services/
│   │   ├── autosender.service.ts # AI message generation & WhatsApp dispatch
│   │   ├── business-analyzer.ts  # Full technical audit orchestration
│   │   ├── playwright-analyzer.ts# Headless browser performance & screenshot audit
│   │   ├── scoring-engine.ts     # Algorithmic business opportunity scoring
│   │   └── tech-detector.ts      # CMS, library, and framework pattern detector
│   └── instrumentation.ts        # Next.js server startup hooks
```

---

## 🔍 Detailed Component & Subsystem Overview

### 1. Web Scraping Engine (`src/lib/scraper-core.ts`)
* **Google Maps Scraper:**
  * Uses stealth Playwright to query Google Maps search endpoints.
  * Employs isolated worker tabs (`detailPage = await context.newPage()`) to visit detail views without navigating or reloading the main search page, preserving the DOM and scroll position.
  * Injects universal `__name` shims into page scripts to prevent transpiler hoisting reference errors.
  * Automatically extracts name, formatted address, clean phone numbers (stripping private-use Unicode icons like `\ue0b0`), website URLs, star ratings, review counts, and up to 15 high-resolution gallery images.
* **Yelp Scraper (`yelp.com`):**
  * Parses search listings via SERP card selectors.
  * Uses browser automation for public pages only where access is permitted. Respect each source's terms, robots directives, rate limits, privacy requirements, and applicable law; prefer official APIs or licensed data providers where available.
  * Gathers address, direct contact number, external website redirects, and image galleries.
* **YellowPages Scraper (`yellowpages.com` / `yellowpages.in`):**
  * Supports category ID expansions (e.g., restaurants, hotels, hospitals, dentists, beauty salons).
  * Traverses paginated listing catalogs to harvest verified local directories.
* **Real-Time Job Tracking:**
  * Updates `ScrapeJob` state continuously in the database (`running`, `done`, `cancelled`, `error`) with itemized protocol timestamps for live UI streaming.

### 2. Autonomous Background Crons (`src/lib/cron-scheduler.ts` & `src/instrumentation.ts`)
* **Local / Self-Hosted Support:** Automatically boots an in-process scheduler on Next.js startup using `instrumentation.ts` when running in Docker or local dev.
* **Vercel Cron Support:** Configured via `vercel.json` for cloud serverless deployments.
* **Schedule:**
  * **10:00 AM IST — Daily Business Refresh (`/api/cron/daily-refresh`):** Aggregates newly imported records, audits pending lead counts, and resets daily interaction markers.
  * **10:30 AM IST — WhatsApp Campaign Fire (`/api/cron/autosender`):** Automatically scrapes target criteria (e.g., "dental clinic in Pune"), analyzes each business, synthesizes AI copy, normalizes phone numbers, and sends WhatsApp messages with rate limiting.
  * **Smart Fallback:** If newly scraped leads were messaged previously, the engine pulls pending unsent leads from the database matching the configured criteria so the queue never halts.

### 3. AutoSender & WhatsApp Engine (`src/services/autosender.service.ts` & `src/lib/sandesh.ts`)
* **Sandesh Public API Integration:**
  * Connects to the multi-tenant Sandesh WhatsApp engine (`https://whatsapp-backend.supremelinx.in/api/v1`).
  * Manages contact creation (`findOrCreateSandeshContact`) and connection verification (`getSandeshConnections`).
  * Employs unique idempotency keys per message to prevent accidental duplicate dispatches.
* **AI Message Generation (OpenRouter):**
  * Leverages OpenRouter (`google/gemma-4-31b-it:free` or configured models) to generate personalized, non-robotic B2B sales pitches.
  * Automatically highlights specific technical weaknesses found during the site audit (e.g., "We noticed your site lacks mobile optimization and has an SEO score of 34/100...").
* **Phone Number Normalization (`src/lib/phone-normalizer.ts`):**
  * Cleans raw inputs, removing icons, extensions, and non-numeric artifacts.
  * Validates numbers with `libphonenumber-js`.
  * Automatically applies ISO country calling codes based on detected city, state, or address.
  * Features an AI fallback that infers geographic dialing codes for complex international formats.

### 4. Technical Audit & Opportunity Scoring (`src/services/`)
* **`playwright-analyzer.service.ts`:**
  * Launches headless Chromium to load the business website.
  * Captures full responsive screenshots across Desktop (1920x1080), Tablet (768x1024), and Mobile (375x667).
  * Evaluates SSL certificate validity, page load duration, title tags, meta descriptions, and heading hierarchy.
* **`tech-detector.service.ts`:**
  * Inspects DOM signatures, inline scripts, and global variables.
  * Identifies frameworks (WordPress, Shopify, Wix, React, Next.js, Webflow), analytics trackers (Google Tag Manager, Meta Pixel), and payment gateways.
* **`scoring-engine.service.ts`:**
  * Produces a weighted SEO score (0–100) and Opportunity Classification (`High Priority SEO Lead`, `Missing SSL Vulnerability`, `No Website Detected`).

### 5. Sales Pipeline & Kanban Board (`src/components/dashboard/pipeline-board.tsx`)
* **Interactive CRM Stages:**
  * `POTENTIAL` ➔ `INTERESTED` ➔ `FOLLOW_UP` ➔ `CONVERTED` ➔ `LOST`.
* **Drag-and-Drop & Quick Actions:**
  * Update lead priority (`LOW`, `MEDIUM`, `HIGH`).
  * Record estimated deal values.
  * Convert businesses into targeted leads with a single click.
* **Activity Timelines:**
  * Automatic timeline records for system events: scraping, technical analysis, WhatsApp dispatch, user notes, and status transitions.

### 6. Live WhatsApp Message Room (`src/app/messages/page.tsx`)
* **Real-Time Multi-Thread Chat:**
  * Displays active WhatsApp contacts and recent conversation threads.
  * Chat panel showing incoming and outgoing WhatsApp messages.
  * Live status indicator reflecting Sandesh connection state (`CONNECTED` / `DISCONNECTED`).
  * Built-in direct reply composer with AI message rewrite assistance.

### 7. Matrix Lead Data Center (`src/components/dashboard/business-table.tsx`)
* **TanStack Data Table:**
  * Multi-column sorting, pagination, and global fuzzy filtering.
  * Filter by category, city, minimum rating, website presence, and outreach status.
  * Bulk operations: Bulk Analysis, Bulk WhatsApp Outreach, and Bulk Deletion.
  * Export options: Download formatted spreadsheets (.xlsx) or CSV files for external sales teams.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Server Actions, Standalone Build) |
| **Language** | TypeScript 5 (Strict Mode) |
| **Database** | MySQL 8.0 / MariaDB |
| **ORM** | Prisma ORM 7 with `@prisma/adapter-mariadb` connection pooling |
| **Browser Automation** | Playwright, `playwright-extra`, `puppeteer-extra-plugin-stealth` |
| **AI Copywriting** | OpenRouter REST API (`google/gemma-4-31b-it:free`) |
| **WhatsApp Gateway** | Sandesh Multi-Tenant WhatsApp Business API |
| **UI & Styling** | Vanilla CSS, Tailwind CSS 4, Radix UI Primitives, Lucide Icons |
| **Data Visualization** | Recharts (Responsive Line, Bar, and Pie Charts) |
| **Sheet Processing** | SheetJS (`xlsx`) |

---

## ⚙️ Environment Configuration (`.env`)

```env
# -------------------------------------------------------------
# DATABASE CONFIGURATION
# -------------------------------------------------------------
DATABASE_URL="mysql://root:password@127.0.0.1:3306/scrape"
DATABASE_DIRECT_URL="mysql://root:password@127.0.0.1:3306/scrape"

# -------------------------------------------------------------
# AUTHENTICATION
# -------------------------------------------------------------
AUTH_SECRET="your-ultra-secure-jwt-secret-key-32-chars-min"
NODE_ENV="development"

# -------------------------------------------------------------
# SANDESH WHATSAPP PUBLIC API
# -------------------------------------------------------------
SANDESH_API_URL="https://whatsapp-backend.supremelinx.in/api/v1"
SANDESH_API_KEY="snd_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"

# -------------------------------------------------------------
# OPENROUTER AI
# -------------------------------------------------------------
OPENROUTER_API_KEY="sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
OPENROUTER_MODEL="google/gemma-4-31b-it:free"

# -------------------------------------------------------------
# CRON AUTOMATION
# -------------------------------------------------------------
CRON_SECRET="<generate-a-long-random-server-only-secret>"

# -------------------------------------------------------------
# SUPABASE S3 STORAGE (OPTIONAL SCREENSHOT CLOUD BACKUP)
# -------------------------------------------------------------
S3_ACCESS_KEY_ID="xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
S3_SECRET_ACCESS_KEY="xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
S3_REGION="ap-south-1"
S3_ENDPOINT="https://<project-ref>.storage.supabase.co/storage/v1/s3"
S3_BUCKET_NAME="data-scrape"
DISABLE_SCREENSHOTS=false
```

---

## 🚀 Installation & Local Development Setup

### 1. Clone & Install Dependencies
```bash
git clone https://gitlab.com/saijalanila7070/scrape.git
cd scrape
npm install
```

### 2. Start MySQL Container
```bash
docker run -d \
  --name whatsapp_auto_sender_db \
  -e MYSQL_ROOT_PASSWORD=password \
  -e MYSQL_DATABASE=scrape \
  -p 3306:3306 \
  mysql:8.0
```

### 3. Deploy Database Schema & Seed Data
```bash
npx prisma generate
npm run prisma:deploy
npm run seed
```

### 4. Install Playwright Headless Browsers
```bash
npx playwright install chromium
```

### 5. Start Next.js Development Server
```bash
npm run dev
```
Open **[http://localhost:3001](http://localhost:3001)** (or configured port) in your browser.

---

## 🔑 Authentication & Demo Accounts

No shared default credentials are published. Create the first administrator using the deployment-specific secure setup process. Never reuse demo passwords in production; configure unique credentials and rotate any credentials that may have been exposed in previous versions.

---

## 📡 API Reference Summary

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Authenticates user and issues HTTP-only JWT cookie |
| `/api/scrape/start` | `POST` | Dispatches Playwright scraping job (Google Maps, Yelp, YP) |
| `/api/scrape/status` | `GET` | Polling endpoint for real-time progress and extraction counters |
| `/api/business/analyze` | `POST` | Triggers technical SEO audit, tech detection, and screenshots |
| `/api/autosender/cron-trigger` | `POST` | Manually triggers the end-to-end background campaign |
| `/api/autosender/send-now` | `POST` | Immediately sends WhatsApp messages to selected/filtered leads |
| `/api/sandesh/connections` | `GET` | Queries connected WhatsApp instances and connection statuses |
| `/api/sandesh/messages` | `GET/POST` | Fetches conversation history and dispatches direct WhatsApp messages |
| `/api/cron/daily-refresh` | `GET` | Scheduled daily marker refresh (protected by Bearer `CRON_SECRET`) |
| `/api/cron/autosender` | `GET` | Scheduled campaign scraper and WhatsApp dispatch job |

---

## 🚀 Daily Pipeline Orchestration (P6.6)

The Daily Pipeline operates as a strict **Stage-by-Stage Orchestrator** across existing platform modules, ensuring discovery always happens first before evaluating outreach criteria:

```text
START
  ↓
CONFIGURATION
  ↓
SCRAPE / DISCOVER (Phase A: Acquisition)
  ↓
PERSIST SCRAPED BUSINESSES
  ↓
ANALYZE (Technical Audit & Intelligence)
  ↓
QUALIFY (Opportunity Scoring)
  ↓
SAVE QUALIFIED LEADS
  ↓
CHECK QUALIFIED TARGET (Qualified Leads >= Target)
  ↓
WHATSAPP AVAILABILITY (Phase B: Outreach)
  ↓
MESSAGE GENERATION (AI Pitch Synthesis)
  ↓
OUTREACH QUEUE
  ↓
SEND (Sandesh WhatsApp Dispatch)
  ↓
TRACK (Revenue & Response Analytics)
  ↓
COMPLETE
```

### Key Orchestrator Guarantees:
1. **Acquisition First:** Scraping always executes before WhatsApp connection checks or message generation. Existing inventory is cataloged but does not block or bypass fresh discovery.
2. **Phase Decoupling:** Phase A (Acquisition) and Phase B (Outreach) are isolated. A disconnected WhatsApp gateway halts outreach in `WAITING_FOR_WHATSAPP` (`BLOCKED`) without invalidating or deleting qualified leads.
3. **Qualified Target Evaluation:** Pipeline loops on `qualified >= target` (not sendable or WhatsApp available leads) with safety caps on runtime, pages, and businesses.
4. **Stage Checkpoints & Failure Granularity:** Granular stage tracking (`SCRAPING_FAILED`, `ANALYSIS_FAILED`, `QUALIFICATION_FAILED`, `WHATSAPP_FAILED`, `OUTREACH_FAILED`) with UI progress visualization.

---

## 🛡️ License & Operational Compliance

This project is licensed under the [Apache License 2.0](./LICENSE). See the LICENSE file for the full terms.

* Built for authorized B2B prospecting, digital agency outreach, and technical site auditing.
* Ensure all WhatsApp outreach strictly complies with Meta Business policies and local privacy regulations.
