# Extractly — Autonomous Daily Outreach Pipeline & Target Control System

The **Extractly Daily Pipeline** is an enterprise-grade autonomous data acquisition, technical lead qualification, and WhatsApp outreach orchestration engine. It deterministically fulfills daily sales targets by combining multi-source web scrapers, automated SEO and tech-stack detectors, real-time WhatsApp presence verification, and generative AI message personalization.

---

## 📑 Table of Contents
1. [Core Architectural Philosophy](#-core-architectural-philosophy)
2. [Tri-Project Ecosystem](#-tri-project-ecosystem)
3. [The 12-Stage Pipeline Execution Lifecycle](#-the-12-stage-pipeline-execution-lifecycle)
4. [The Strict "QUALIFIED ≠ SENDABLE" Law (P6.3)](#-the-strict-qualified--sendable-law-p63)
5. [Adaptive Scraping & Zero Wasteful Scraping Policy](#-adaptive-scraping--zero-wasteful-scraping-policy)
6. [API Specification & Data Contracts](#-api-specification--data-contracts)
7. [Distributed Locking & Idempotency](#-distributed-locking--idempotency)
8. [Safety Limits & Anti-Ban Protections](#-safety-limits--anti-ban-protections)
9. [Daily Pipeline Control Center (UI)](#-daily-pipeline-control-center-ui)
10. [Step-by-Step Operations Guide](#-step-by-step-operations-guide)

---

## 🧠 Core Architectural Philosophy

Traditional lead generation pipelines blindly scrape websites and dispatch messages without verifying recipient status or respecting daily quota caps. The Extractly Daily Pipeline operates on four foundational tenets:

1. **Database-First Optimization (Zero Unnecessary Scraping)**: Before firing high-cost scraping jobs, the pipeline inspects existing high-scoring qualified leads already in the database. If existing leads fulfill the daily target, external scraping is completely skipped.
2. **Strict WhatsApp Availability Verification**: Being qualified does not mean a lead can receive messages. Only leads whose phone numbers are actively verified on the WhatsApp network via Baileys sockets are marked `SENDABLE`.
3. **Deterministic Lead Selection & Target Caps**: The pipeline guarantees that exactly up to the configured target (e.g. 10 leads/day) are chosen, preventing quota overdrafts, account bans, or accidental spamming.
4. **Resilient Non-Blocking Asynchronous Execution**: Web proxy timeouts (e.g. Cloudflare / Nginx 504 Gateway Timeouts) are eliminated by executing the pipeline in detached background jobs while providing real-time stage checkpoints via SSE / polling.

---

## 🌐 Tri-Project Ecosystem

The pipeline spans **three coordinated microservices/projects**:

```mermaid
flowchart TD
    subgraph ExtractlyApp ["1. Extractly (Scrape / Next.js Fullstack)"]
        UI["Control Center UI (/daily-pipeline)"]
        API["Daily Pipeline REST API Routes"]
        Orchestrator["DailyPipelineService (12 Stages)"]
        DBLeads[("MySQL Business Records & Audit Logs")]
        Scrapers["Automated Discovery (Google Maps / YellowPages)"]
        Analyzer["Tech Detector & Business Scorer"]
        Selector["LeadSelectionService (P5.6)"]
        MsgGen["Message Generation & Validation (P5.7/8)"]
    end

    subgraph SandeshBackend ["2. Sandesh Backend (WhatsApp Gateway / NestJS :5001)"]
        SessionMgr["WhatsappSessionManager"]
        BaileysProvider["BaileysWhatsAppProvider (WASocket)"]
        VerifyAPI["POST /api/v1/contacts/verify"]
        QueueAPI["POST /api/v1/integrations/extractly/leads"]
        MsgWorker["MessageWorkerService (Anti-Ban Throttler)"]
    end

    subgraph SandeshFrontend ["3. Sandesh Frontend (Next.js :3000)"]
        QRUI["/dashboard/connections (QR Pairing UI)"]
    end

    UI -->|"Trigger / Poll Status"| API
    API --> Orchestrator
    Orchestrator --> DBLeads
    Orchestrator -->|"1. Verify Number Presence"| VerifyAPI
    VerifyAPI --> BaileysProvider
    QRUI -->|"Pair Phone via Baileys QR"| SessionMgr
    SessionMgr --> BaileysProvider
    Orchestrator -->|"2. If Shortage > 0: Scrape"| Scrapers
    Scrapers --> Analyzer
    Analyzer --> DBLeads
    Orchestrator --> Selector
    Selector --> MsgGen
    MsgGen -->|"3. Dispatch OUTREACH_READY Leads"| QueueAPI
    QueueAPI --> MsgWorker
```

| Project | Path / Port | Primary Role in Daily Pipeline |
| :--- | :--- | :--- |
| **Extractly (Scrape)** | `/Users/apple/Documents/scrape` (`:3000`) | Orchestration, scraping, website analysis, qualification, scoring, and UI monitoring. |
| **Sandesh Backend** | `/Users/apple/Documents/whatsapp/backend` (`:5001`) | WhatsApp session management, real-time number verification (`sock.onWhatsApp`), message queuing. |
| **Sandesh Frontend** | `/Users/apple/Documents/whatsapp/frontend` | WhatsApp QR code pairing, active connection state visibility, and multi-tenant management. |

---

## 🔄 The 12-Stage Pipeline Execution Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Admin as User / Cron Scheduler
    participant Ctr as Extractly Control Center
    participant Svc as DailyPipelineService
    participant DB as MySQL Database
    participant Scraper as Discovery Scrapers
    participant WA as Sandesh WhatsApp Gateway

    Admin->>Ctr: Click "Run Pipeline" / 10:00 AM Cron
    Ctr->>Svc: POST /api/pipeline/daily/trigger
    Svc->>Svc: 1. Acquire Distributed Lock (Redis/MySQL)
    Svc->>DB: 2. Read AutosenderConfig & Target (e.g. 10)
    Svc->>DB: 3. Query existing qualified leads (Score >= 70)
    Svc->>WA: 4. Check WhatsApp availability (sock.onWhatsApp)
    WA-->>Svc: Returns AVAILABLE / NOT_AVAILABLE per lead
    alt Target Already Fulfilled (Sendable >= Target)
        Svc->>Svc: Skip scraping completely (Target Reached)
    else Shortage Exists (Sendable < Target)
        loop While Sendable < Target & Limits not reached
            Svc->>Scraper: 5. Scrape batch (Google Maps, YellowPages)
            Scraper->>DB: Persist raw business records
            Svc->>DB: 6. Analyze Tech Stack, SEO & Calculate Score
            Svc->>WA: Check WhatsApp availability for new leads
        end
    end
    Svc->>DB: 7. Select deterministic batch (Strict Cap: 10)
    Svc->>Svc: 8. Synthesize personalized WhatsApp pitches
    Svc->>Svc: 9. Validate message safety, opt-out, E.164 phone
    Svc->>WA: 10. Handoff OUTREACH_READY leads to queue
    Svc->>DB: 11. Refresh revenue attribution & conversion funnel
    Svc->>Ctr: 12. Complete run, emit checkpoints & summary
```

### Detailed Breakdown of Every Stage:

1. **Stage 1: START (Atomic Concurrency Locking)**
   - Generates deterministic daily run ID: `RUN-YYYYMMDD-###`.
   - Acquires distributed lock: `extractly:pipeline:tenant:{tenantId}:daily:{runDate}`.
   - Starts periodic heartbeat worker (default: 30s) to detect crashed workers.

2. **Stage 2: CONFIG_CHECK (Target & Parameter Resolution)**
   - Resolves daily target (`dailyQualifiedLeadTarget`, default: 10).
   - Loads search criteria: `category` (e.g., Dental Clinic) and `location` (e.g., Pune).
   - Enforces safety limits: max businesses (500), max pages (20), max runtime (60m).

3. **Stage 3: TARGET_CHECK_STARTED (Existing Database Check)**
   - Queries `prisma.business` for businesses owned by `userId` in `QUALIFIED` stage with `businessScore >= minimumScore` (default: 70).
   - Filters out duplicates, converted customers (`CUSTOMER`, `WON`), and blocklisted contacts.

4. **Stage 4: WHATSAPP_AVAILABILITY_CHECK (Real-time Number Presence)**
   - Queries Sandesh WhatsApp Gateway for each candidate.
   - Categorizes leads into:
     - 🟢 `AVAILABLE`: Validated on WhatsApp servers. Increments `sendable`.
     - 🔴 `NOT_AVAILABLE`: Valid phone, but not registered on WhatsApp.
     - 🟡 `UNKNOWN`: Unchecked.
     - ⚠️ `CHECK_FAILED`: Provider timeout or offline session.

5. **Stage 5: FULFILLING_TARGET (Adaptive Scraping Loop)**
   - Triggered **only** if `sendable < target`.
   - Iterates configured sources: `google-maps`, `yellowpages.in`, `justdial`.
   - Computes dynamic batch sizes based on historical qualification conversion rate.
   - Deduplicates incoming phone numbers and addresses immediately against database fingerprints.

6. **Stage 6: ANALYSIS & AI QUALIFICATION (P5.5)**
   - Performs website technical audit (SSL check, load time, meta tags, H1 structure).
   - Runs technology heuristics (detects WordPress, Shopify, Next.js, Google Sites, etc.).
   - Computes 0–100 business qualification score.

7. **Stage 7: SELECTION_COMPLETED (Lead Selection & Target Caps - P5.6)**
   - Sorts verified sendable leads by priority (`HIGH` > `MEDIUM` > `LOW`) and score.
   - Enforces deterministic daily limit: `selectedCount <= dailyQualifiedLeadTarget`.

8. **Stage 8: MESSAGE_GENERATION_COMPLETED (P5.7 Personalized Pitch Synthesis)**
   - Uses generative LLM (OpenRouter / Gemma 31B IT) with zero-shot template fallback.
   - Injects business name, category, detected tech stack, rating, and identified growth opportunities.

9. **Stage 9: MESSAGE_VALIDATION_COMPLETED (P5.8 Compliance Checks)**
   - Validates recipient phone matches E.164 standard (+91...).
   - Scans message against spam trigger keywords.
   - Verifies opt-out compliance statement is present.

10. **Stage 10: SEND_COMPLETED (Handoff to Sandesh Queue - P5.9 / P4.2)**
    - Delivers payload to Sandesh Gateway (`/api/v1/integrations/extractly/leads`).
    - Sandesh worker handles anti-ban typing delays (200–500ms) and rate-limited dispatch.

11. **Stage 11: ANALYTICS_COMPLETED (Real-time Metric Attribution)**
    - Updates daily pipeline KPI cards: Sent, Delivered, Read, Replied, Opportunities, Customers.

12. **Stage 12: COMPLETE (Checkpoint Persistence & Final Summary)**
    - Records final checkpoint, releases distributed lock, and marks status as `COMPLETED` or `PARTIAL`.

---

## ⚖️ The Strict "QUALIFIED ≠ SENDABLE" Law (P6.3)

In Extractly, lead status and outreach eligibility are strictly decoupled:

$$\text{Eligible Pool} \neq \text{Sendable Pool}$$

* **Qualified Lead**: A business that matches your target niche, location, and passes minimum score criteria ($\ge 70$).
* **Sendable Lead**: A qualified lead whose mobile phone has been **actively confirmed on WhatsApp** by the Baileys gateway (`status: AVAILABLE`).

### Status Handling Matrix:

| Availability Status | Can Send Message? | Action Taken |
| :--- | :---: | :--- |
| 🟢 **`AVAILABLE`** | ✅ **YES** | Promoted to `sendablePool`. Selected up to daily target cap. |
| 🔴 **`NOT_AVAILABLE`** | ❌ **NO** | Excluded from outreach. Stored in DB for email/voice followup. |
| 🟡 **`UNKNOWN`** | ❌ **NO** | Queued for background availability check. |
| ⚠️ **`CHECK_FAILED`** | ❌ **NO** | Kept in reserve. Treated as unsendable to protect provider health. |

---

## 🛡️ Adaptive Scraping & Zero Wasteful Scraping Policy

The scraping loop dynamically adjusts its behavior to avoid wasted resources:

```
Shortage = Target - Available Sendable Leads
```

1. **Shortage = 0**: The pipeline logs `TARGET_ALREADY_REACHED` and **skips all scraping**, preserving browser compute and proxies.
2. **Shortage > 0**: The scraper requests an estimated batch:
   $$\text{Batch Request} = \min\left(50, \left\lceil \frac{\text{Shortage}}{\text{Qualification Rate}} \times 1.25 \right\rceil\right)$$
3. **Safety Limit Guards**:
   - `MAX_BUSINESSES_REACHED`: Stops if total scraped $\ge 500$.
   - `MAX_PAGES_REACHED`: Stops if page count $\ge 20$.
   - `MAX_RUNTIME_REACHED`: Stops if runtime $\ge 60$ minutes.
   - `NO_MORE_CONFIGURED_SOURCES`: Stops if all sources exhausted.

---

## 📡 API Specification & Data Contracts

### 1. Trigger Daily Pipeline
```http
POST /api/pipeline/daily/trigger
Content-Type: application/json
```
```json
{
  "force": true,
  "dailyQualifiedLeadTarget": 10,
  "category": "Dental Clinic",
  "location": "Pune",
  "minimumQualificationScore": 70,
  "allowPartialOutreach": true
}
```
**Response (200 OK — Asynchronous)**:
```json
{
  "success": true,
  "message": "Daily Pipeline successfully started in the background.",
  "data": {
    "status": "RUNNING",
    "tenantId": "c493c7df-3a48-4f49-943a-08788e26dd39",
    "target": 10
  }
}
```

---

### 2. Get Real-Time Target Status
```http
GET /api/pipeline/daily/target-status
```
**Response (200 OK)**:
```json
{
  "success": true,
  "data": {
    "target": 10,
    "qualified": 26,
    "sendable": 11,
    "whatsappChecked": 26,
    "whatsappAvailable": 11,
    "whatsappUnavailable": 15,
    "remaining": 0,
    "progress": 100,
    "status": "TARGET_REACHED",
    "pipelineRunning": false,
    "activeRunId": "RUN-20261006-004",
    "currentStage": "COMPLETE",
    "stopReason": "TARGET_REACHED"
  }
}
```

---

### 3. Stop Active Pipeline
```http
POST /api/pipeline/daily/stop
Content-Type: application/json
```
```json
{
  "runId": "RUN-20261006-004",
  "reason": "USER_CANCELLED"
}
```

---

### 4. Sandesh WhatsApp Presence Verification (Backend API)
```http
POST /api/v1/contacts/verify
Authorization: Bearer <SANDESH_API_KEY>
Content-Type: application/json
```
```json
{
  "phoneNumber": "+917057393983"
}
```
**Response (201 Created)**:
```json
{
  "statusCode": 201,
  "success": true,
  "message": "WhatsApp number verified successfully",
  "data": {
    "exists": true,
    "jid": "917057393983@s.whatsapp.net"
  }
}
```

---

## 🔒 Distributed Locking & Idempotency

* **Storage Engine**: Primary: Redis (`SET key token NX PX ttl`). Fallback: MySQL `GET_LOCK(?, 0)` / Database row lock.
* **Lock TTL**: Default 60 minutes (`3600000ms`).
* **Heartbeat Mechanism**: Emits timestamp every 30 seconds to prevent stale lock abandonment.
* **Auto-Recovery**: If a process crashes without releasing its lock, locks expire after TTL, or can be force-released via the Control Center.

---

## 🎛️ Daily Pipeline Control Center (UI)

Accessible at `/daily-pipeline`:

* **Live Status Pill**: Displays real-time state (`IDLE`, `RUNNING`, `TARGET_REACHED`, `PARTIAL`).
* **Target Progress Ring**: Circular visualizer tracking Sendable vs Daily Target.
* **Funnel Breakdown**:
  - Total Scraped & Discovered
  - AI Analyzed & Qualified
  - WhatsApp Checked $\rightarrow$ Available vs Unavailable
  - Selected $\rightarrow$ Dispatched $\rightarrow$ Delivered $\rightarrow$ Replied
* **Stage Progress Tracker**: Step-by-step progress bar showing which of the 12 stages is active.
* **Control Buttons**:
  - `Run Pipeline`: Triggers background job with custom modal options.
  - `Stop Pipeline`: Emergency killswitch that cancels jobs and releases locks instantly.
  - `Configure Pipeline`: Adjusts targets, sources, categories, and schedule times.

---

## 🚀 Step-by-Step Operations Guide

### 1. Verify WhatsApp Connection
Ensure your Sandesh WhatsApp session is connected:

```bash
: "${SANDESH_API_KEY:?Set SANDESH_API_KEY before running these examples}"
```
```bash
curl -s 'http://localhost:5001/api/v1/connections' \
  -H "Authorization: Bearer ${SANDESH_API_KEY}"
```
*If disconnected, visit `http://localhost:3000/dashboard/connections` and scan the QR code.*

### 2. Verify Phone Number Presence
```bash
curl -X POST 'http://localhost:5001/api/v1/contacts/verify' \
  -H "Authorization: Bearer ${SANDESH_API_KEY}" \
  -H 'Content-Type: application/json' \
  -d '{"phoneNumber": "+917057393983"}'
```

### 3. Run Pipeline via Control Center or CLI
Trigger an autonomous run directly:
```bash
curl -X POST 'https://scarpe.rushikeshtirmare.com/api/pipeline/daily/trigger' \
  -H 'Content-Type: application/json' \
  -b 'authToken=<YOUR_SESSION_JWT>' \
  -d '{"force": true, "category": "Dental Clinic", "location": "Pune"}'
```
Monitor progress live at `https://scarpe.rushikeshtirmare.com/daily-pipeline`.
