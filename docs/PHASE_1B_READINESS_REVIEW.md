# EXTRACTLY PHASE 1B — IMPLEMENTATION READINESS REVIEW

## Executive Summary & Phase 1A Verification

Extractly is a production Next.js 16 (App Router), React 19, and Prisma/MySQL daily outreach SaaS platform whose current data engine is exclusively dedicated to **local business entities** (places, directories, contact phone numbers, websites, and Google/Yelp reviews) stored in the `Business` model.

The Phase 1A audit report accurately identified:
- Existing scaffold directories (`src/app/api/v1/linkedin-scraper/`, `src/components/linkedin-scraper/`, `src/app/linkedin-scraper/`) are completely empty.
- Storing talent or project opportunities inside `Business` would break phone normalization, WhatsApp verification, and lifecycle analytics.

However, Phase 1A left three critical architectural gaps that Phase 1B resolves:
1. **Scope Omission**: Phase 1A only evaluated two categories (*Job postings* and *Public hiring posts*), completely omitting the high-value commercial category: **Website-development and software-project requests (RFPs / client project briefs)**.
2. **Missing Email Qualification & Evidence Architecture**: Phase 1A proposed capturing titles and descriptions without defining an email qualification pipeline. In Extractly, opportunities must have verifiable contact points to be actionable in outreach pipelines. Guessing or generating email addresses (`first.last@domain.com`) must be strictly forbidden.
3. **Data Source Legal Viability**: Phase 1A proposed querying LinkedIn guest endpoints (`/jobs-guest/`), which violates project rules against bot evasion, triggers Kasada/PerimeterX IP blocks, and breaches terms of service. Phase 1B establishes a 100% compliant, free, official API and public feed strategy.

---

## 1. Inventory of Reusable Existing Components

Every subsystem below has been verified against active files in `/Users/apple/Documents/scrape`:

| Subsystem | Existing Repository Component | How It Is Reused in Opportunities System |
| :--- | :--- | :--- |
| **Authentication & RBAC** | `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/middleware.ts` | Evaluates JWT session cookies (`auth_token` via `jose`), enforcing user ownership and tenant isolation. Middleware enforces route protection for `/opportunities` and `/api/v1/opportunities/*`. |
| **Email & Contact Helpers** | `src/services/deduplication.service.ts` (`normalizeEmail`, `isValidEmail`, blocklist maps) | Normalizes emails (`trim().toLowerCase()`), executes standard regex syntax checks, and checks tenant opt-out/blocklists. |
| **Multi-Source Orchestration** | `src/services/automated-discovery.service.ts` | Reuses the multi-adapter orchestration pattern: source registration, priority ordering, per-source timeout wrappers, and graceful partial fallback. |
| **Retry & Backoff Engine** | `src/lib/retry-engine.ts`, `src/lib/error-classifier.ts` | Provides canonical exponential backoff with jitter (`calculateBackoff`) and automated classification of network timeouts vs. rate limits vs. permanent parse failures. |
| **Structured Logging** | `src/lib/logger.ts` | Ring-buffer in-memory logger with correlation context (`traceId`, `jobId`, `userId`) and automatic credential redaction. |
| **Background Queues** | `src/services/analysis-queue.service.ts` (BullMQ 5.71.1 + `ioredis` 5.10.1) | Offloads heavy opportunity extraction, batch enrichment, and DNS/MX validation to Redis background workers. |
| **Background Scheduler** | `src/lib/cron-scheduler.ts` (Next.js `instrumentation.ts` loop) | Self-hosted loop checking schedules every 30s in `Asia/Kolkata` (or configured timezone); triggers automated recurring profile executions without external webhooks. |
| **UI Design System** | `src/components/ui/*` (`button`, `card`, `input`, `tabs`, `modal`, `checkbox`, `dropdown-menu`) | Existing Tailwind CSS v4 design tokens and Radix UI primitives. |
| **Data Matrix & Export** | `src/components/dashboard/business-table.tsx` (`@tanstack/react-table`, `xlsx`) | TanStack table patterns for sorting, multi-select checkboxes, column filtering, and client-side Excel (.xlsx) workbook export. |
| **Test Runner** | `tests/unit/services/*` (`node:test` + `node:assert/strict` with `tsx`) | Native Node.js test harness without Jest/Vitest overhead. |

---

## 2. Separate Opportunity Category Definitions

To ensure high data quality and avoid mixing distinct market signals, the three categories are modeled with specific semantics, attributes, and intent criteria:

```mermaid
flowchart TD
    subgraph Categories["Opportunity Categories"]
        C1["1. Job Postings<br/>(Structured Corporate Headcount)"]
        C2["2. Public Hiring Posts<br/>(Unstructured Direct-to-Leader Intent)"]
        C3["3. Website Dev & Software RFPs<br/>(Commercial Buyer Project Requests)"]
    end

    C1 --> O1["Normalized Opportunity Model"]
    C2 --> O1
    C3 --> O1
```

### A. Category 1: Job Postings
* **Definition**: Formal recruitment requisitions published by structured companies/organizations with an approved budget and official role description.
* **Core Attributes**:
  * Job title, hiring organization/company name, workplace type (`REMOTE`, `HYBRID`, `ONSITE`), employment type (`FULL_TIME`, `CONTRACT`, `PART_TIME`), compensation/salary bracket (if stated), structured role overview/skills, official application link.
* **Intent Signal**: Verified corporate hiring budget and active headcount vacancy.

### B. Category 2: Public Hiring Posts
* **Definition**: Unstructured or semi-structured personal status updates or forum announcements by founders, engineering leads, or hiring managers (e.g. *"We just raised our seed round! Looking for 2 senior Next.js devs, email your portfolio to hiring@..."*).
* **Core Attributes**:
  * Author name, author title/headline, author profile link, raw post text, permalink, extracted role title, extracted hiring keywords (`["we're hiring", "join our team", "looking for"]`), public contact email, extraction confidence score (`0.0`–`1.0`).
* **Intent Signal**: Direct-to-decision-maker urgency that bypasses formal Applicant Tracking Systems (ATS).

### C. Category 3: Website-Development and Software-Project Requests
* **Definition**: Explicit Requests for Proposals (RFPs), freelance client briefs, tender notices, redesign inquiries, and software overhaul solicitations posted by businesses or individuals seeking external agencies, dev shops, or technical contractors.
* **Core Attributes**:
  * Project title, requesting client/entity, project summary / scope of work, requested tech stack / platform (e.g. Next.js, WordPress, Shopify, Flutter, API backend), project type (`NEW_BUILD`, `REDESIGN`, `BUG_FIX`, `MIGRATION`, `MAINTENANCE`), budget range / contract structure (`FIXED_PRICE`, `HOURLY`, `NEGOTIABLE`), project deadline / urgency, verified inquiry submission email or contact link.
* **Intent Signal**: Immediate commercial purchasing intent for software services with allocated project budget.

---

## 3. Free Data-Source Strategy & Compliance Analysis

> [!IMPORTANT]
> **Strict Compliance Policy**: Public accessibility does **not** grant automated scraping rights. Extractly will strictly utilize documented public APIs, official syndication RSS/JSON feeds, and authorized SERP aggregators. Direct headless DOM scraping of bot-protected platforms (LinkedIn, Indeed, Upwork) is prohibited.

| Source & Entity | Opportunity Category | Access Method | Cost Tier | Rate Limits & Constraints | Permitted Status & Legal Review |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hacker News (Y Combinator)**<br>`Who is hiring?` & `Freelance/Contract` monthly threads | • Job Postings<br>• Public Hiring Posts<br>• Project Requests | Official Firebase REST API (`https://hacker-news.firebaseio.com/v0/item/{id}.json`) & Algolia HN API (`https://hn.algolia.com/api/v1/search_by_date`) | 100% Free; no API key needed | Algolia: ~10,000 req/hr. Firebase: High concurrent throughput | **Permitted**. Official public API explicitly provided by Y Combinator for developer consumption. Commercial use permitted with fair usage. |
| **Remotive Public Feed**<br>Remote Tech Opportunities | • Job Postings<br>• Contract Roles | Official Public JSON Feed (`https://remotive.com/api/remote-jobs`) | 100% Free open public feed | Cached hourly; clamped page size | **Permitted**. Official developer feed provided for job boards and aggregators. |
| **GitHub Issues & Discussions**<br>Public Tech Job/RFP Repositories | • Software-Project Requests<br>• Public Hiring Posts | Official GitHub REST API (`https://api.github.com/search/issues?q=...`) | Free (60 req/hr unauth; 5,000 req/hr with free GitHub PAT) | Standard GitHub API rate limits; 100 results per page query | **Permitted**. Programmatic querying of public repositories is explicitly permitted under GitHub API Terms. |
| **Arbeitnow Public API**<br>Tech & European/Global Postings | • Job Postings | Official REST API (`https://arbeitnow.com/api/job-board-api`) | 100% Free open endpoint | 100 jobs/page; rate-friendly | **Permitted**. Open API licensed for syndication and talent search tools. |
| **Search Engine SERP Providers**<br>(Google Jobs / Public Web via SerpApi / DataForSEO free tiers) | • Job Postings<br>• Public RFPs | Structured REST API (`engine: google_jobs` or web search query) | Free tier available (100 free searches/month) | Monthly quota limits on free tiers | **Permitted via Provider**. Licensed aggregators handle indexing compliance and deliver clean JSON. |
| **Reddit Public Feeds**<br>(r/forhire, r/freelance_forhire) | • Software-Project Requests | Developer OAuth API or Public RSS (`/r/forhire/new.rss?q=flair:Hiring`) | Free dev tier | Subject to Reddit's 2023 Developer Terms | **Needs Verification / Restricted**. While RSS feeds are publicly readable, automated commercial harvesting must be verified against Reddit's commercial licensing terms. **Excluded from initial release.** |
| **Unauthenticated DOM Crawling**<br>(LinkedIn, Upwork, Freelancer.com) | • All | Headless Chromium / Cheerio HTML scraping | Free compute cost, but high maintenance | Immediate Cloudflare/Kasada/PerimeterX 429/403 blocks | **Prohibited**. Violates anti-bot policies and Terms of Service. Excluded from architecture. |

---

## 4. Configurable Search Profiles Architecture

Each user or tenant can maintain multiple targeted Search Profiles.

```mermaid
classDiagram
    class OpportunitySearchProfile {
        +String id
        +Int userId
        +String tenantId
        +String name
        +OpportunityCategory category
        +List~String~ keywords
        +List~String~ negativeKeywords
        +String location
        +PublicationWindow publicationWindow
        +ActiveIntentConfig activeIntentRules
        +EmailRequirementConfig emailRequirements
        +Int resultLimit
        +Boolean isEnabled
        +DateTime createdAt
    }
    class ActiveIntentConfig {
        +Float minConfidenceScore
        +List~String~ requiredTriggerKeywords
        +Boolean excludeAgencies
        +Float minBudgetUsd
    }
    class EmailRequirementConfig {
        +Boolean requireEmail
        +EmailTypeAllowed acceptedEmailTypes
        +VerificationLevel minVerificationLevel
    }
```

### Profile Configuration Schema

* **`name`**: Descriptive label (e.g. *"US Next.js Contract Projects"*, *"EU Remote Frontend Hiring"*).
* **`category`**: `JOB_POSTING` | `PUBLIC_HIRING_POST` | `PROJECT_REQUEST`.
* **`keywords`**: Include terms (e.g. `["Next.js", "TypeScript", "Website Redesign", "Fullstack"]`).
* **`negativeKeywords`**: Exclusion terms to suppress irrelevant noise (e.g. `["unpaid", "tutor", "equity only", "intern"]`).
* **`location`**: Geographical filter or `"REMOTE"`.
* **`publicationWindow`**: `PAST_24_HOURS` | `PAST_3_DAYS` | `PAST_7_DAYS` | `PAST_30_DAYS` | `ANY`.
* **`activeIntentRules`**:
  * `minConfidenceScore`: Float (e.g. `0.70`).
  * `requiredTriggerKeywords`: Specific intent verbs that must appear (e.g. `["hiring", "looking for developer", "build our website", "budget", "RFP"]`).
  * `excludeAgencies`: Boolean flag to reject third-party staffing broker reposts.
  * `minBudgetUsd`: Optional floor for commercial software project briefs.
* **`emailRequirements`**:
  * `requireEmail`: Boolean. If `true`, opportunities lacking a qualifying verified email are rejected or categorized as non-actionable.
  * `acceptedEmailTypes`: `ANY_VALID` | `CORPORATE_DOMAIN_ONLY` (rejects `@gmail.com`, `@yahoo.com`, `@hotmail.com` for B2B profiles).
  * `minVerificationLevel`: `SYNTAX_ONLY` | `MX_CONFIRMED`.
* **`resultLimit`**: Clamped between 10 and 100 per execution.
* **`isEnabled`**: Boolean active toggle.

---

## 5. Strict Email Qualification Rules

> [!CAUTION]
> **Strict Anti-Hallucination Mandate**: Generating, synthesizing, or guessing email addresses (e.g. constructing `first.last@company.com`) is strictly prohibited. Emails must exist in the original verified source payload.

```mermaid
flowchart TD
    RawData["Raw Source Payload (Feed / API / Post Text)"] --> RegexMatch["1. Strict Regex Pattern Extraction"]
    RegexMatch -->|No email found| CheckReq{"Profile requires email?"}
    CheckReq -->|Yes| ExcludeNoEmail["Status: EXCLUDED_NO_QUALIFYING_EMAIL<br/>(Recorded with Zero-Guessing Audit)"]
    CheckReq -->|No| SaveNoEmail["Save Opportunity (hasQualifyingEmail: false)"]

    RegexMatch -->|Email pattern found| SyntaxCheck["2. Syntax & Character Validation"]
    SyntaxCheck -->|Malformed| ExcludeInvalid["Status: REJECTED_INVALID_SYNTAX"]
    SyntaxCheck -->|Valid| DomainCheck["3. Disposable & Blocklist Check"]
    DomainCheck -->|In Disposable List| ExcludeDisposable["Status: REJECTED_DISPOSABLE_DOMAIN"]
    DomainCheck -->|In Tenant Blocklist| ExcludeBlocklist["Status: REJECTED_OPTED_OUT"]
    DomainCheck -->|Clean| CorpCheck{"Require corporate domain?"}
    CorpCheck -->|Yes & Free Provider| ExcludeFree["Status: REJECTED_GENERIC_PROVIDER"]
    CorpCheck -->|Passed| DNSCheck["4. DNS MX Record Verification"]
    DNSCheck -->|No MX Records| ExcludeNoMX["Status: REJECTED_NO_MX_ROUTE"]
    DNSCheck -->|Valid MX| Qualify["5. Record Evidence & Qualify Email<br/>hasQualifyingEmail: true"]
```

### Qualification Pipeline Rules

1. **Extraction**:
   - Extract verbatim from source text using RFC 5322 compliant regular expressions.
   - Capture contextual snippet (up to 60 characters surrounding the email) as immutable audit evidence.
2. **Syntax Validation**:
   - Reuses `DeduplicationService.isValidEmail()` (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) plus checks against illegal trailing dots, double dots, or invalid TLD lengths.
3. **Disposable Domain & Blacklist Rejection**:
   - Check domain against known disposable email providers (`mailinator.com`, `tempmail.com`, `guerrillamail.com`, etc.).
   - Check against tenant blocklist (`deduplication.service.ts`).
4. **Corporate vs Generic Provider Classification**:
   - Classify domain type: `CORPORATE` vs `FREE_CONSUMER` (`gmail.com`, `outlook.com`, `icloud.com`).
   - If profile specifies `CORPORATE_DOMAIN_ONLY`, generic providers are rejected.
5. **DNS MX Record Verification**:
   - Perform asynchronous DNS `resolveMx` check using Node.js `dns.promises.resolveMx`. If the domain lacks active mail servers, it cannot receive email and is disqualified.
6. **Immutable Evidence Record**:
   - The opportunity record stores full verification metadata:
     ```json
     {
       "email": "hiring@acme-software.com",
       "rawTextMatch": "send portfolio to hiring@acme-software.com",
       "sourceLocation": "POST_BODY",
       "extractedAt": "2026-10-21T22:36:20.000Z",
       "domain": "acme-software.com",
       "domainType": "CORPORATE",
       "mxValid": true,
       "mxHosts": ["aspmx.l.google.com", "alt1.aspmx.l.google.com"],
       "disposable": false
     }
     ```
7. **Exclusion Enforcement**:
   - If `profile.requireEmail === true` and qualification fails or no email is found, the opportunity is saved with status `EXCLUDED_NO_QUALIFYING_EMAIL` and excluded from outreach lists.

---

## 6. Dedicated Opportunity Data Model

The existing `Business` table has 50+ columns dedicated to local offline businesses, reviews, phone normalization, and WhatsApp automation. Storing talent opportunities and software project RFPs in `Business` would corrupt the analytics and lifecycle pipelines.

We propose two dedicated models in `prisma/schema.prisma`: `OpportunitySearchProfile`, `OpportunityRecord`, and `OpportunitySearchRun`.

```prisma
enum OpportunityCategory {
  JOB_POSTING
  PUBLIC_HIRING_POST
  PROJECT_REQUEST
}

enum OpportunityStatus {
  DISCOVERED
  QUALIFIED
  EXCLUDED_NO_QUALIFYING_EMAIL
  EXCLUDED_LOW_INTENT
  EXCLUDED_DUPLICATE
  CONTACTED
  ARCHIVED
}

enum RemoteType {
  REMOTE
  HYBRID
  ONSITE
  UNKNOWN
}

enum EmailRequirementPolicy {
  REQUIRE_ANY_VALID
  REQUIRE_CORPORATE_ONLY
  OPTIONAL
}

model OpportunitySearchProfile {
  id                  String                  @id @default(uuid())
  userId              Int
  tenantId            String                  @default("default")
  name                String
  category            OpportunityCategory     @default(JOB_POSTING)
  keywords            Json                    // Array of string search terms
  negativeKeywords    Json?                   // Array of exclusion tokens
  location            String?
  publicationWindow   String                  @default("PAST_7_DAYS") // PAST_24_HOURS, PAST_3_DAYS, PAST_7_DAYS, PAST_30_DAYS, ANY
  activeIntentRules   Json?                   // { minConfidenceScore: 0.7, triggerKeywords: [], excludeAgencies: true, minBudget: 1000 }
  emailPolicy         EmailRequirementPolicy  @default(REQUIRE_ANY_VALID)
  resultLimit         Int                     @default(25)
  isEnabled           Boolean                 @default(true)
  sources             Json?                   // ["HN_API", "REMOTIVE_FEED", "GITHUB_ISSUES"]
  createdAt           DateTime                @default(now())
  updatedAt           DateTime                @updatedAt

  user                User                    @relation(fields: [userId], references: [id], onDelete: Cascade)
  records             OpportunityRecord[]
  runs                OpportunitySearchRun[]

  @@index([userId])
  @@index([tenantId])
  @@index([category])
  @@index([isEnabled])
}

model OpportunityRecord {
  id                    String              @id @default(uuid())
  userId                Int
  tenantId              String              @default("default")
  profileId             String?
  runId                 String?
  category              OpportunityCategory
  source                String              // e.g. "HN_WHO_IS_HIRING", "REMOTIVE_FEED", "GITHUB_ISSUES", "SERP_GOOGLE_JOBS"
  externalId            String
  sourceUrl             String              @db.Text
  canonicalUrl          String              @db.Text
  title                 String
  organizationName      String
  location              String?
  remoteType            RemoteType          @default(UNKNOWN)
  description           String              @db.Text
  budgetOrSalary        String?
  projectScope          String?             // e.g. "Fullstack Web App", "Shopify Storefront", "Mobile App"
  
  // Author / Poster Profile (for hiring posts & freelance RFPs)
  authorName            String?
  authorProfileUrl      String?             @db.Text
  authorHeadline        String?
  
  // Verified Email & Audit Evidence (Zero Guessing)
  primaryEmail          String?
  hasQualifyingEmail    Boolean             @default(false)
  emailSource           String?             // POST_BODY, OFFICIAL_FEED, JSON_LD
  emailEvidence         Json?               // { rawMatch, domain, mxValid, mxHosts, isCorporate }
  
  // Intent & Confidence Scoring
  intentScore           Float               @default(1.0) // 0.0 to 1.0
  matchedIntentKeywords Json?               // Array of matched intent tokens
  
  // Deduplication & Lifecycle
  fingerprint           String
  status                OpportunityStatus   @default(DISCOVERED)
  publishedAt           DateTime?
  firstSeenAt           DateTime            @default(now())
  lastObservedAt        DateTime            @default(now())
  createdAt             DateTime            @default(now())
  updatedAt             DateTime            @updatedAt

  user                  User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  profile               OpportunitySearchProfile? @relation(fields: [profileId], references: [id], onDelete: SetNull)
  run                   OpportunitySearchRun?     @relation(fields: [runId], references: [id], onDelete: SetNull)

  @@unique([userId, fingerprint])
  @@index([userId])
  @@index([tenantId])
  @@index([category])
  @@index([status])
  @@index([hasQualifyingEmail])
  @@index([publishedAt])
  @@index([profileId])
  @@index([runId])
  @@index([fingerprint])
}

model OpportunitySearchRun {
  id                  String              @id @default(uuid())
  userId              Int
  tenantId            String              @default("default")
  profileId           String
  status              String              @default("RUNNING") // RUNNING, COMPLETED, PARTIAL, FAILED, CANCELLED
  totalDiscovered     Int                 @default(0)
  totalQualified      Int                 @default(0)
  totalExcludedEmail  Int                 @default(0)
  totalDuplicates     Int                 @default(0)
  currentStep         String?
  errorMessage        String?             @db.Text
  startedAt           DateTime            @default(now())
  completedAt         DateTime?
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt

  user                User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  profile             OpportunitySearchProfile @relation(fields: [profileId], references: [id], onDelete: Cascade)
  records             OpportunityRecord[]

  @@index([userId])
  @@index([tenantId])
  @@index([profileId])
  @@index([status])
}
```

---

## 7. Operational Specifications: APIs, UI, Validation, Deduplication, and Error Handling

### A. API Endpoints

| Route | Method | Purpose & Payload |
| :--- | :---: | :--- |
| `/api/v1/opportunities/profiles` | `GET` | Lists all search profiles for the authenticated user. |
| `/api/v1/opportunities/profiles` | `POST` | Creates a new search profile (validated via Zod). |
| `/api/v1/opportunities/profiles/[id]` | `PUT` | Updates profile configuration, keywords, or email rules. |
| `/api/v1/opportunities/profiles/[id]` | `DELETE` | Deactivates or removes profile. |
| `/api/v1/opportunities/runs/start` | `POST` | Triggers a search run for `profileId`. Returns `{ success: true, runId: "..." }`. |
| `/api/v1/opportunities/runs/[id]` | `GET` | Live telemetry polling endpoint (discovered, qualified, excluded, duplicates). |
| `/api/v1/opportunities/runs/[id]/cancel`| `POST` | Aborts an active search execution. |
| `/api/v1/opportunities/records` | `GET` | Filtered, paginated list of records (`category`, `hasEmail`, `search`, `page`, `limit`). |
| `/api/v1/opportunities/records/[id]` | `GET` | Detailed record view with full text and email verification evidence. |
| `/api/v1/opportunities/records/export` | `GET` | Streams Excel `.xlsx` workbook matching the user's active filter criteria. |

### B. UI Screens & Components

The interface integrates cleanly under route `/opportunities`:
1. **Search Profiles Control Hub**:
   - Tabbed / Card layout to create, edit, and toggle profiles on/off.
   - Keyword tag inputs, negative keyword chips, publication window dropdown, and email requirement toggle.
   - "Run Now" button triggering instant background search.
2. **Live Execution Banner**:
   - Appears while `runId` is active, polling `/api/v1/opportunities/runs/[id]` every 2 seconds.
   - Shows real-time counters: *Discovered*, *Qualified*, *Excluded (No Email)*, *Duplicates*, with a "Cancel Search" action.
3. **Enterprise Opportunity Matrix Table**:
   - Reuses `@tanstack/react-table` with multi-select checkboxes, category badges, remote badges, date sorting, and verified email indicators.
   - Bulk action bar: "Export to Excel (.xlsx)", "Mark as Contacted", "Archive".
4. **Opportunity Detail & Email Evidence Modal**:
   - Reuses `src/components/ui/modal.tsx`.
   - Displays full un-truncated post text or job description.
   - Dedicated "Verified Email Evidence" card highlighting the exact extracted text snippet, domain classification, and MX confirmation check.

### C. Deduplication Algorithm
* **Fingerprint Formula**: SHA-256 hash of `[category, normalizedCanonicalUrl || externalId]`.
* **Database Constraint**: `@@unique([userId, fingerprint])`.
* **Idempotent Upsert**:
  * If a record is re-discovered in a later run, update `lastObservedAt`.
  * If a previously seen record had no email, but the updated source post now includes a verified email, update the record and re-qualify its status without generating duplicate rows.

### D. Date Handling
* All database timestamps stored in UTC (`DateTime`).
* Filter evaluation evaluates publication timestamp against `new Date(Date.now() - windowMs)`.
* UI presents formatted relative and localized dates (e.g. `2 hours ago`, `Oct 21, 2026, 10:30 AM`) in the user's configured timezone (`Asia/Kolkata` by default via `date-fns`).

### E. Error Handling & Partial Success
* Handled using `src/lib/retry-engine.ts`.
* If one data adapter (e.g., Hacker News API) encounters a network timeout, it retries with exponential backoff (2 attempts). If it exhausts retries, the error is recorded, and the orchestrator continues with remaining sources (e.g. Remotive Feed), marking the final run status as `PARTIAL` rather than crashing the execution.

---

## 8. Ordered Implementation Plan & Acceptance Criteria

```mermaid
flowchart TD
    Phase1["Stage 1: Contracts, Prisma Schema & Zod Schemas"] --> Phase2["Stage 2: Email Qualification & Deduplication Services"]
    Phase2 --> Phase3["Stage 3: Compliant Source Adapters (HN API + Remotive Feed)"]
    Phase3 --> Phase4["Stage 4: Search Orchestrator & Execution Service"]
    Phase4 --> Phase5["Stage 5: REST API Endpoints & RBAC Middleware"]
    Phase5 --> Phase6["Stage 6: UI Profiles, Live Telemetry & Opportunity Matrix"]
    Phase6 --> Phase7["Stage 7: Native Automated Unit Tests & Verification"]
```

### Stage 1: Contracts, Prisma Schema, and Validation
* **Actions**: Define TypeScript interfaces in `src/contracts/opportunity-contract.ts`; add `OpportunitySearchProfile`, `OpportunityRecord`, and `OpportunitySearchRun` models to `prisma/schema.prisma`.
* **Acceptance Criteria**: `npx prisma db push` and `npx prisma generate` succeed without touching the `Business` table or any legacy Extractly data.

### Stage 2: Email Qualification & Deduplication Engine
* **Actions**: Implement `OpportunityEmailQualifierService` and `OpportunityDeduplicationService`.
* **Acceptance Criteria**: Unit tests pass confirming that guessed emails are rejected, verbatim text emails with valid MX records are qualified with evidence, and identical URLs yield identical fingerprints.

### Stage 3: Source Adapters (Hacker News API & Remotive Feed)
* **Actions**: Implement `HackerNewsSourceAdapter` (querying Firebase/Algolia) and `RemotiveSourceAdapter`.
* **Acceptance Criteria**: Adapters return normalized opportunity objects matching the shared contract without scraping HTML or bypassing anti-bot controls.

### Stage 4: Search Orchestrator Service
* **Actions**: Implement `OpportunityOrchestratorService` to coordinate profile execution, adapter polling, intent filtering, email qualification, and persistence.
* **Acceptance Criteria**: Orchestrator successfully runs a test profile, persists records, respects the `resultLimit`, updates run telemetry, and supports cancellation.

### Stage 5: REST APIs & Routing
* **Actions**: Build endpoints under `src/app/api/v1/opportunities/`; add route protection in `src/middleware.ts`.
* **Acceptance Criteria**: Unauthenticated requests return 401; authenticated requests can CRUD profiles, trigger runs, poll telemetry, and list records.

### Stage 6: UI Integration
* **Actions**: Implement `OpportunityProfilesCard`, `OpportunityProgressBanner`, `OpportunityMatrixTable`, and `OpportunityDetailModal` at `/opportunities/page.tsx`; add "Opportunities" item to `src/components/layout/sidebar.tsx`.
* **Acceptance Criteria**: User can configure a search profile, trigger a run, see real-time counters, inspect records in the TanStack table, view email verification evidence in the modal, and export to Excel.

### Stage 7: Automated Unit & Integration Tests
* **Actions**: Write comprehensive tests in `tests/unit/services/opportunities.test.ts` executed via `tsx --test`.
* **Acceptance Criteria**: 100% test pass rate across validation, email qualification, deduplication, and adapter normalization.

---

## 9. Smallest Useful First Implementation (Slice 1)

To deliver immediate, verifiable value without risking scope creep, the smallest useful first slice consists of:
1. **Database Models**: `OpportunitySearchProfile`, `OpportunityRecord`, `OpportunitySearchRun`.
2. **One Proven Free Adapter**: **Hacker News Firebase/Algolia Adapter**, targeting both **Job Postings** and **Software-Project Requests** from monthly threads.
3. **Strict Email Qualification**: Verbatim regex extraction with MX confirmation and zero-guessing enforcement.
4. **Core UI**: Single `/opportunities` page with a simple Profile Creator, Live Progress Banner, and the TanStack Matrix Table with XLSX Export.

---

## 10. Required Configuration & Environment Variables

No external paid API subscriptions or proxy networks are required for the initial implementation:

| Variable | Type | Default | Description |
| :--- | :---: | :---: | :--- |
| `OPPORTUNITIES_ENABLED` | Boolean | `true` | Feature flag toggling the opportunity discovery module. |
| `OPPORTUNITY_DEFAULT_TIMEOUT_MS` | Number | `60000` | Per-adapter fetch timeout in milliseconds (60s). |
| `OPPORTUNITY_VERIFY_DNS_MX` | Boolean | `true` | Enables active DNS MX lookups for extracted email validation. |
| `GITHUB_API_TOKEN` | String | `""` | Optional standard free GitHub PAT to lift rate limits for GitHub Issues search. |

---

## 11. Exact Files Expected to Change

### Existing Files to Modify (Non-Breaking Additions Only)
1. `prisma/schema.prisma` — Append the 3 new models and 3 enums; add relation arrays to `User`.
2. `src/components/layout/sidebar.tsx` — Add navigation entry `"Opportunities"` pointing to `/opportunities`.
3. `src/middleware.ts` — Add `/opportunities` and `/api/v1/opportunities` to protected route arrays.

### New Files to Create
1. `src/contracts/opportunity-contract.ts` — TypeScript types and Zod schemas for profiles, records, and runs.
2. `src/services/opportunities/email-qualifier.service.ts` — Email extraction, MX verification, and evidence recording.
3. `src/services/opportunities/opportunity-deduplication.service.ts` — SHA-256 fingerprinting and upsert logic.
4. `src/services/opportunities/adapters/opportunity-adapter.interface.ts` — Adapter interface definition.
5. `src/services/opportunities/adapters/hacker-news.adapter.ts` — Hacker News Firebase & Algolia API adapter.
6. `src/services/opportunities/adapters/remotive.adapter.ts` — Remotive public feed adapter.
7. `src/services/opportunities/opportunity-orchestrator.service.ts` — Execution coordinator and run state manager.
8. `src/app/api/v1/opportunities/profiles/route.ts` — Profile CRUD endpoint.
9. `src/app/api/v1/opportunities/profiles/[id]/route.ts` — Single profile update/delete endpoint.
10. `src/app/api/v1/opportunities/runs/start/route.ts` — Run trigger endpoint.
11. `src/app/api/v1/opportunities/runs/[id]/route.ts` — Run polling endpoint.
12. `src/app/api/v1/opportunities/runs/[id]/cancel/route.ts` — Run cancel endpoint.
13. `src/app/api/v1/opportunities/records/route.ts` — Records query & filter endpoint.
14. `src/app/api/v1/opportunities/records/[id]/route.ts` — Single record detail endpoint.
15. `src/app/api/v1/opportunities/records/export/route.ts` — Excel export endpoint.
16. `src/components/opportunities/opportunity-profiles-card.tsx` — Profile creation & management card.
17. `src/components/opportunities/opportunity-progress-banner.tsx` — Real-time progress banner with polling.
18. `src/components/opportunities/opportunity-matrix-table.tsx` — TanStack table for records with filters.
19. `src/components/opportunities/opportunity-detail-modal.tsx` — Record detail & email evidence modal.
20. `src/app/opportunities/page.tsx` — Primary opportunities page.
21. `tests/unit/services/opportunities.test.ts` — Comprehensive unit test suite.

---

## 12. Risks and Unresolved Decisions

1. **Email Availability Rate in Structured Job Feeds**:
   * *Risk*: Corporate job feeds (like Remotive or Arbeitnow) often link to external ATS application URLs (Workday, Greenhouse, Lever) rather than publishing direct email addresses.
   * *Mitigation*: For `JOB_POSTING` categories where `requireEmail = true`, the system will exclude postings lacking direct email, directing outreach toward public hiring posts and project requests where direct contact emails are abundant.
2. **DNS MX Lookup Latency**:
   * *Risk*: Performing concurrent DNS MX queries for batches of 50–100 records could cause minor latency spikes if DNS servers throttle requests.
   * *Mitigation*: Built-in in-memory LRU cache for domain MX verification results (domain MX records rarely change within 24 hours).
3. **Naming Convention Alignment**:
   * *Decision Point*: The empty scaffold directories in the repository are named `linkedin-scraper`. However, because compliant multi-channel collection spans Hacker News, Remotive, GitHub, and search engines rather than LinkedIn DOM scraping, we recommend naming the feature **"Opportunities"** (or **"Opportunity Intelligence"**) with routes at `/opportunities` and `/api/v1/opportunities`, rather than mislabeling non-LinkedIn sources under `linkedin-scraper`.
