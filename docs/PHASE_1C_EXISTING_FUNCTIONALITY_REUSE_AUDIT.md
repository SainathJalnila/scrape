# EXTRACTLY PHASE 1C — EXISTING FUNCTIONALITY REUSE AUDIT
**Document Version:** 1.0.0  
**Audit Date:** 2026-10-21  
**Project:** Extractly Opportunities Module Architecture & Implementation  
**Status:** Complete — Awaiting Phase 2 Approval

---

## Executive Summary

This Phase 1C Existing Functionality Reuse Audit evaluates the entire Extractly codebase (`/Users/apple/Documents/scrape`) to ensure that the new **Opportunities Engine** (supporting software project requests, public hiring posts, and job postings) maximizes the reuse of proven production components, avoids duplicating existing infrastructure, and guarantees zero data pollution of the existing local-business CRM (`Business` model).

The audit verified that Extractly possesses mature subsystems for **authentication, RBAC, retry with exponential backoff, structured correlation logging, TanStack table CRM views, and Excel export**. However, the pre-existing data models and pipeline services are strictly hardcoded around **local businesses, physical street addresses, E.164 phone numbers, and Sandesh WhatsApp message delivery**. 

Crucially, project requests, freelance briefs, and RFPs from developer communities cannot safely exist in the `Business` table without corrupting phone normalization, WhatsApp verification, and lifecycle analytics. Therefore, the smallest and cleanest path forward is an **additive, decoupled pipeline** that reuses all shared foundation services, UI design tokens, and table patterns while operating on dedicated `OpportunitySearchProfile`, `OpportunitySearchRun`, and `OpportunityRecord` entities.

---

## 1. Existing-versus-Missing Functionality Matrix

The following matrix maps required Opportunity Engine capabilities against the active Extractly codebase:

| Capability / Subsystem | Existing Repository Component | State / Limitations | Missing Capabilities & Required Adjustments |
| :--- | :--- | :--- | :--- |
| **Authentication & Tenant Isolation** | `src/lib/auth.ts`, `src/lib/auth-utils.ts`, `src/middleware.ts` | **Production Ready**; JWT via `jose`, `getSession()` reads `authToken`. | Route protection in `src/middleware.ts` needs `/opportunities` and `/api/v1/opportunities` added to protected prefixes. |
| **UI Design System & Primitives** | `src/components/ui/*` (`button`, `card`, `input`, `modal`, `checkbox`, `dropdown-menu`, `tabs`) | **Production Ready**; Tailwind CSS v4, dark mode tokens, Radix UI. | No changes needed. Direct reuse for opportunity views. |
| **Explainable Badges & Headers** | `src/components/explainable/*` (`screen-header`, `metric-card`, `empty-state`, `status-badge`) | **Production Ready**; standard UX for status dictionaries and metric cards. | Reuse `ScreenHeader`, `MetricCard`, `EmptyState`. Expand `StatusBadge` or create dedicated opportunity status badge dictionary. |
| **CRM Table & Export Engine** | `src/components/dashboard/business-table.tsx` (`@tanstack/react-table`, `xlsx`) | **Production Ready**; sorting, multi-select, client-side `.xlsx` export. | Extractly currently only exports `Business[]`. Reusable table pattern needed for `OpportunityRecord[]` displaying intent score, verbatim email, and source URL. |
| **Retry & Error Classification** | `src/lib/retry-engine.ts`, `src/lib/error-classifier.ts` | **Production Ready**; exponential backoff with jitter (`calculateBackoff`). | Fully reused in `OpportunityOrchestratorService`. No changes needed. |
| **Structured Logging** | `src/lib/logger.ts` | **Production Ready**; ring-buffer in-memory logger with correlation context (`jobId`, `userId`). | Fully reused in `OpportunityOrchestratorService`. No changes needed. |
| **Background Queues** | `src/services/analysis-queue.service.ts` (BullMQ 5.71.1 + `ioredis` 5.10.1) | **Production Ready**; Redis connection factory with TLS support. | Available for future asynchronous scraping, but not strictly needed for initial synchronous mock orchestration runs. |
| **Scheduler Engine** | `src/lib/cron-scheduler.ts`, `src/instrumentation.ts` | **Production Ready**; 30s check loop in Next.js instrumentation (`Asia/Kolkata`). | Currently hardcoded for `dailyPipelineService.executeDailyPipeline`. Can be extended to trigger active opportunity profiles. |
| **Email Syntax & Domain Verification** | `src/services/deduplication.service.ts` (`isValidEmail`, `normalizeEmail`) | **Basic Only**; simple regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. No MX checks, no evidence tracking, email optional. | **Built in Phase 1C**: `OpportunityEmailQualificationService` provides verbatim regex extraction, zero-guessing enforcement, disposable domain blocking, DNS MX route checking, and mandatory policy enforcement. |
| **Intent Scoring & Filtering** | `src/services/lead-qualification.service.ts`, `src/services/business-analyzer.service.ts` | **Incompatible**; tailored exclusively to local websites (SSL, H1 tags, reviews, clinics/restaurants). | **Built in Phase 1C**: `OpportunityIntentQualificationService` scores buyer keywords, negative exclusion tokens, and captures explicit budgets without synthesis. |
| **Deduplication & Cross-Run Enrichment** | `src/services/deduplication.service.ts` | **Incompatible**; dedupes `Business` table on Phone (E.164) and address fingerprint. In-run merge only; does not enrich DB records across runs. | **Built in Phase 1C**: `OpportunityDeduplicationService` provides canonical URL normalization, SHA-256 fingerprinting, observation timestamp tracking, and safe email/publication enrichment. |
| **Opportunity Source Adapters** | `src/services/opportunities/adapters/mock-opportunity.adapter.ts` | **Tested & Verified**; deterministic fixtures exercising valid projects, missing emails, malformed emails, duplicates, and freshness boundaries. | Live public adapters (Hacker News Algolia/Firebase, Remotive) planned for Phase 2. Scraping bot-protected sites (LinkedIn) is strictly avoided. |
| **Database Persistence & Migrations** | `prisma/schema.prisma`, `prisma/migrations/manual_additive_opportunities.sql` | **Designed & Additive**; dedicated `OpportunitySearchProfile`, `OpportunitySearchRun`, `OpportunityRecord` tables. | Migrations have not yet been executed against the active MySQL database per read-only constraints. |
| **Opportunity REST APIs** | None in `src/app/api/v1/opportunities/` | **Missing**; `src/app/api/v1/linkedin-scraper` directories are completely empty. | Missing endpoints: `/api/v1/opportunities/profiles`, `/api/v1/opportunities/runs`, `/api/v1/opportunities/records`. |
| **Opportunity UI Dashboard** | None (`src/app/opportunities` does not exist) | **Missing**; sidebar does not link to opportunities. | Missing `/opportunities` page and `OpportunityTable` component. |

---

## 2. Precise Existing Files and Models to Reuse

### Foundation & Infrastructure Files
1. **`src/lib/auth.ts` & `src/lib/auth-utils.ts`**: Provides `getSession()` and `decrypt()` to identify `userId` and role from the `authToken` cookie.
2. **`src/middleware.ts`**: Enforces edge-level authentication, redirects unauthenticated requests to `/login`, and returns 401 for protected API paths.
3. **`src/lib/prisma.ts`**: Global Prisma client singleton.
4. **`src/lib/logger.ts`**: Correlation-aware structured logger (`OPPORTUNITY_SEARCH_STARTED`, `OPPORTUNITY_SEARCH_COMPLETED`, etc.).
5. **`src/lib/retry-engine.ts`**: Standardized retry executor with exponential backoff and jitter (`executeWithRetry`).
6. **`src/lib/error-classifier.ts`**: Classifies retryable network timeouts (`ETIMEDOUT`, `ECONNRESET`) versus permanent client failures (`400`, `404`, schema rejections).

### UI Design System & Component Files
7. **`src/components/ui/button.tsx`**: Consistent action buttons with variants (`default`, `outline`, `ghost`, `destructive`).
8. **`src/components/ui/card.tsx`**: Card shells with header, content, and footer styling.
9. **`src/components/ui/modal.tsx`**: Accessible modal dialogs for intent details and email evidence audit view.
10. **`src/components/ui/tabs.tsx`**: Navigation between Profiles, Discovery Runs, and Opportunities Table.
11. **`src/components/ui/checkbox.tsx` & `src/components/ui/dropdown-menu.tsx`**: Multi-select actions and status filters.
12. **`src/components/explainable/screen-header.tsx`**: Standardized page headers with title, description, and primary CTA.
13. **`src/components/explainable/metric-card.tsx`**: Summary counters for discovered, qualified, excluded, and duplicate items.
14. **`src/components/explainable/empty-state.tsx`**: Illustrated empty state when no search runs have been executed.
15. **`src/components/dashboard/business-table.tsx`**: Reuses TanStack React Table v8 patterns, column definitions, pagination, and `xlsx` workbook export logic.

### Database Models to Reuse
16. **`User` (in `prisma/schema.prisma`)**: Tenant/User root model (`userId: Int`). Existing foreign key relations link `OpportunitySearchProfile`, `OpportunitySearchRun`, and `OpportunityRecord` to `User.id` with `onDelete: Cascade`.

---

## 3. Detailed Data Flow Trace: Current vs. Proposed

### A. Current Local Business Pipeline Flow
```mermaid
flowchart LR
    A["Search Query<br/>(Category + City)"] --> B["AutomatedDiscoveryService<br/>(Google Maps / YellowPages)"]
    B --> C["Raw Business Persisted<br/>(Business table, status=POTENTIAL)"]
    C --> D["DeduplicationService<br/>(E.164 Phone & Name)"]
    D --> E["LeadQualificationService<br/>(SEO, SSL, Tech Scan)"]
    E --> F["LeadSelectionService<br/>(Target limit)"]
    F --> G["MessageGenerationService<br/>(WhatsApp Pitch)"]
    G --> H["WhatsAppDeliveryService<br/>(Sandesh / Baileys)"]
    H --> I["BusinessTable CRM Display<br/>& XLSX Export"]
```
*Key Characteristic:* Deeply coupled to phone numbers, local physical presence, website SEO audits, and WhatsApp messaging.

### B. Proposed Opportunity Discovery & Qualification Flow
```mermaid
flowchart TD
    P1["OpportunitySearchProfile<br/>(Category, Keywords, Window, Policy)"] --> O1["OpportunityOrchestratorService"]
    O1 --> AD["IOpportunityAdapter<br/>(Mock Adapter / Public Feeds)"]
    AD --> RETRY["executeWithRetry()<br/>(Exponential backoff)"]
    RETRY --> NORM["Source Normalization<br/>(SourceOpportunityItem -> Canonical Record)"]
    
    NORM --> PW["opportunityPublicationWindow<br/>(Freshness Check: PAST_24H, 7D, ANY)"]
    PW -- "Expired" --> EX1["EXCLUDED_OUTSIDE_WINDOW"]
    
    PW -- "Within Window" --> IQ["opportunityIntentQualificationService<br/>(Intent Score, Budget, Negative Tokens)"]
    IQ -- "Score < 0.6 or Disqualified" --> EX2["EXCLUDED_LOW_INTENT"]
    
    IQ -- "Intent Valid" --> EQ["opportunityEmailQualificationService<br/>(Verbatim Extraction, Syntax, MX Route)"]
    EQ -- "No Email & Policy != OPTIONAL" --> EX3["EXCLUDED_NO_QUALIFYING_EMAIL"]
    
    EQ -- "Email Valid or Optional" --> DEDUP["opportunityDeduplicationService<br/>(Fingerprint, Canonical URL)"]
    DEDUP -- "Match Existing" --> ENRICH["Safe Cross-Run Enrichment<br/>(Update lastObservedAt, merge email/dates)"]
    DEDUP -- "New Record" --> QUAL["QUALIFIED Opportunity"]
    
    EX1 --> PERSIST["OpportunityRecord Table<br/>(status, evidence, runId)"]
    EX2 --> PERSIST
    EX3 --> PERSIST
    ENRICH --> PERSIST
    QUAL --> PERSIST
    
    PERSIST --> UI["Opportunities CRM Table<br/>(/opportunities, TanStack Table, XLSX Export)"]
```

---

## 4. Models and Services Safety Analysis (Project Requests)

### Existing Models That CANNOT Safely Represent Project Requests
| Model / Service | Reason for Incompatibility | Risk If Reused Directly |
| :--- | :--- | :--- |
| **`Business` Model** | Requires physical/entity attributes (`name`, `phone`, `city`, `address`). Project requests originate from individuals or posts without structured business names or local phone numbers. | Generates fingerprint collisions (`generateFingerprint` uses address + phone); phone normalization crashes or rejects records; corrupts existing local business metrics. |
| **`DeduplicationService`** | Identity resolution relies on strict E.164 international phone formatting (`isValidPhone`) and physical address matching. | Rejects 100% of project requests that lack phone numbers with `MISSING_BUSINESS_NAME` or `INVALID_PHONE` errors. |
| **`LeadQualificationService`** | Tailored to local business website auditing (SSL certificates, H1 tags, meta descriptions, Yelp ratings, clinic/restaurant classification). | Completely irrevelant to evaluating commercial software proposals, budget adequacy, or developer tech requirements. |
| **`DailyPipelineService`** | Orchestrates 14 stages strictly targeting Sandesh WhatsApp outreach campaigns. | Would attempt to send WhatsApp cold messages to project briefs that only support email inquiries or proposal bids. |
| **`Timeline` / `SalesTask`** | Have mandatory foreign keys `businessId -> Business(id)`. | Cannot link to opportunities without creating dummy `Business` records. |

### Dedicated Models That Safely Represent Project Requests
| Model | Safe Representation & Fields |
| :--- | :--- |
| **`OpportunityRecord`** | `category` (`PROJECT_REQUEST`, `JOB_POSTING`, `PUBLIC_HIRING_POST`), `title`, `description`, `projectScope`, `budgetOrSalary`, `remoteType` (`REMOTE`, `HYBRID`, `ONSITE`), `organizationName`, `authorName`, `authorProfileUrl`, `primaryEmail`, `hasQualifyingEmail`, `emailEvidence` (JSON audit), `intentScore`, `intentEvidence` (JSON audit), `status`, `publishedAt`, `dateConfidence`. |
| **`OpportunitySearchProfile`** | User-configured criteria: `keywords`, `negativeKeywords`, `publicationWindow`, `activeIntentRules` (JSON), `emailPolicy` (`REQUIRE_ANY_VALID`, `REQUIRE_CORPORATE_ONLY`, `OPTIONAL`), `resultLimit`. |
| **`OpportunitySearchRun`** | Execution telemetry: `totalDiscovered`, `totalQualified`, `totalExcludedNoEmail`, `totalExcludedLowIntent`, `totalExcludedOutsideWindow`, `totalDuplicates`, `totalEnriched`, `status`. |

---

## 5. Email Qualification & Deduplication Audit Findings

### Audit Requirement 4: Email Validation Capabilities
1. **Source Evidence**: 
   - Pre-existing codebase (`deduplication.service.ts`): **Cannot provide evidence**. It only returns a boolean.
   - Built Opportunity Engine (`opportunity-email-qualification.service.ts`): **Fully verified**. Captures `rawEmail`, surrounding context snippet, extraction source location (field vs. body offset), resolved domain, consumer provider flag, disposable provider flag, and MX status in the `emailEvidence` JSON structure.
2. **Distinguishing Syntax from MX Checks**:
   - Pre-existing codebase: **No distinction**. No DNS lookups exist anywhere in the repository.
   - Built Opportunity Engine: **Fully verified**. Syntax validation executes first via RFC 5322 regex. Domain MX routes are resolved asynchronously via `IDnsMxResolver`. The contract explicitly records that MX route confirmation proves mail server readiness, **never** individual mailbox existence (strictly preventing false delivery claims).
3. **Mandatory-Email Rules Enforcement**:
   - Pre-existing codebase: **Cannot enforce**. Treats email as strictly optional (passes if empty).
   - Built Opportunity Engine: **Fully verified**. Implements `EmailRequirementPolicy`. Under `REQUIRE_ANY_VALID` or `REQUIRE_CORPORATE_ONLY`, records without a valid verified email are immediately assigned status `EXCLUDED_NO_QUALIFYING_EMAIL` with detailed audit reasons.

### Audit Requirement 5: Deduplication, Cross-Run Updates & Safe Enrichment
1. **Cross-Run State Preservation**:
   - Pre-existing codebase: Historical records in the database are flagged as duplicates and excluded from the run batch. No enrichment of existing DB records occurs across runs.
   - Built Opportunity Engine (`opportunity-deduplication.service.ts`): Preserves original `firstSeenAt` and record ID, while updating `lastObservedAt` to current run timestamp.
2. **Safe Enrichment**:
   - If an existing record was previously excluded due to missing contact info (`EXCLUDED_NO_QUALIFYING_EMAIL`), and a subsequent run observes the same canonical URL with a newly verified verbatim email, the engine enriches the record and automatically transitions its status to `QUALIFIED`.
   - If an existing record had an unknown publication date (`UNKNOWN`), and a subsequent run observes a confirmed timestamp, it enriches the publication date and confidence without overwriting the record.
   - Non-empty values are never overwritten with null or lower-confidence data.

---

## 6. Files That Must Change vs. Genuinely New Files

### Files That Must Change (Modifications to Existing Code)
| File | Nature of Change | Justification |
| :--- | :--- | :--- |
| **`src/services/opportunities/opportunity-orchestrator.service.ts`** | Wire Prisma Database Persistence | Currently runs using an in-memory `Map`. Must be wired to load profiles from `prisma.opportunitySearchProfile`, create `prisma.opportunitySearchRun`, check existing records via `prisma.opportunityRecord`, and persist results. |
| **`src/middleware.ts`** | Add Protected Route Prefixes | Add `/opportunities` to `protectedPagePrefixes` and `/api/v1/opportunities` to `isProtectedApi` to enforce session authentication and tenant isolation. |
| **`src/components/layout/sidebar.tsx`** | Add Navigation Link | Add `{ label: 'Opportunities', icon: Briefcase, href: '/opportunities' }` under 'Pipeline & Leads' to allow users to navigate to the module. |

### Genuinely New Files Required
| File | Purpose |
| :--- | :--- |
| **`src/app/api/v1/opportunities/profiles/route.ts`** | Authenticated REST API for listing (`GET`) and creating (`POST`) search profiles. |
| **`src/app/api/v1/opportunities/profiles/[id]/route.ts`** | Authenticated REST API for retrieving, updating, or deleting a specific search profile. |
| **`src/app/api/v1/opportunities/runs/route.ts`** | Authenticated REST API to trigger a search run (`POST`) and view past run telemetry (`GET`). |
| **`src/app/api/v1/opportunities/records/route.ts`** | Authenticated REST API to query discovered opportunities with filtering, sorting, and pagination. |
| **`src/app/opportunities/page.tsx`** | Main Next.js App Router dashboard for the Opportunities module (Profile selector, Run launcher, Telemetry metrics, and Opportunity Table). |
| **`src/components/opportunities/opportunity-table.tsx`** | Reusable TanStack React Table component for Opportunities with XLSX export, intent score badges, and email evidence modal. |

*(Note: The core contract `src/contracts/opportunity-contract.ts`, the qualification services in `src/services/opportunities/*`, the mock adapter `mock-opportunity.adapter.ts`, and the 34 unit tests in `tests/unit/opportunities/*` were created in Phase 1C and have been fully verified with 100% test pass rate).*

---

## 7. Database Impact & Migration Safety

1. **Safety Guarantee**: 100% additive. No existing tables (`Business`, `ScrapeJob`, `AutosenderConfig`, `Timeline`, `SalesTask`) are modified.
2. **Schema Definition**: Added to `prisma/schema.prisma` lines 701–855.
3. **Migration Strategy**: Additive SQL script prepared at `prisma/migrations/manual_additive_opportunities.sql`.
   - Creates `OpportunitySearchProfile`, `OpportunitySearchRun`, and `OpportunityRecord`.
   - Uses `CREATE TABLE IF NOT EXISTS` with foreign keys referencing `User(id)` on delete cascade.
   - Includes unique index on `(userId, fingerprint)` to prevent duplicate database rows while supporting safe enrichment.
   - Per read-only audit constraints, migrations have not yet been executed and will await Phase 2 approval.

---

## 8. Risks, Test Requirements & Unresolved Questions

### Architectural & Operational Risks
1. **Outbound DNS Failures in Restricted Runtimes**: Live DNS MX resolution (`dns.resolveMx`) could hang or fail if outbound UDP port 53 is restricted.  
   *Mitigation:* The `OpportunityEmailQualificationService` supports injectable resolvers (`IDnsMxResolver`) and timeout protection. Tests use mocked resolvers with 0ms latency.
2. **Reverting User Edits During Deduplication**: If an opportunity has been manually reviewed or moved to `CONTACTED` or `ARCHIVED`, incoming observations must never revert its status back to `DISCOVERED` or `QUALIFIED`.  
   *Mitigation:* The `deduplicateAndMerge` method explicitly checks status hierarchy and preserves manual lifecycle states.
3. **Empty Mock Adapter Scenarios**: If all mock fixtures are filtered out due to strict active intent rules or negative keywords, UI must show clear diagnostics rather than failing silently.  
   *Mitigation:* Reuses `src/components/explainable/empty-state.tsx` and run metric counters.

### Required Verification Tests
- [x] **Contract Schema Validation**: 6 tests passing (`tests/unit/opportunities/opportunity-contract.test.ts`).
- [x] **URL Normalization & Fingerprinting**: 5 tests passing (`tests/unit/opportunities/opportunity-deduplication.test.ts`).
- [x] **Email Qualification & Anti-Guessing**: 8 tests passing (`tests/unit/opportunities/opportunity-email-qualification.test.ts`).
- [x] **Intent Scoring & Budget Detection**: 5 tests passing (`tests/unit/opportunities/opportunity-intent.test.ts`).
- [x] **Publication Freshness & Timezone Offsets**: 6 tests passing (`tests/unit/opportunities/opportunity-publication-window.test.ts`).
- [x] **Orchestrator Run Telemetry & Partial Failures**: 4 tests passing (`tests/unit/opportunities/opportunity-orchestrator.test.ts`).
- [ ] **API Endpoint Tests**: Integration tests for `/api/v1/opportunities/*` verifying JWT session handling and Zod validation.
- [ ] **UI Rendering & XLSX Export Tests**: Browser testing of the `/opportunities` dashboard and table download.

### Unresolved Questions for User Alignment
1. **Lead Conversion Bridge**: Should users be able to click a "Convert to Local Business" button on a qualified opportunity if they identify a local business phone number, allowing them to route it into the Sandesh WhatsApp pipeline? Or should Opportunities remain strictly on an independent commercial proposal / email track?
2. **Phase 2 Source Feeds**: When live public sources are added (Hacker News Algolia API, Remotive JSON API, GitHub Issues API), should they run synchronously via the REST API or asynchronously via BullMQ background workers (`analysis-queue.service.ts`)?

---

## 9. Phased Implementation Plan (Recommended Smallest Path)

### Phase 2A — Database & Orchestrator Persistence Wiring
1. Execute additive migration `prisma/migrations/manual_additive_opportunities.sql` against the database.
2. Wire `OpportunityOrchestratorService` to query `prisma.opportunitySearchProfile` and persist runs to `prisma.opportunitySearchRun` and `prisma.opportunityRecord`.
3. Add integration test verifying database write and cross-run enrichment.

### Phase 2B — Authenticated API Routes
1. Add route protection in `src/middleware.ts` for `/opportunities` and `/api/v1/opportunities`.
2. Create `/api/v1/opportunities/profiles` (GET, POST).
3. Create `/api/v1/opportunities/runs` (POST to trigger run, GET for run telemetry).
4. Create `/api/v1/opportunities/records` (GET with filtering by category, status, email validity).

### Phase 2C — UI Dashboard & Table CRM View
1. Add "Opportunities" link in `src/components/layout/sidebar.tsx`.
2. Create `src/components/opportunities/opportunity-table.tsx` with TanStack React Table v8, status badges, and XLSX workbook export.
3. Build `src/app/opportunities/page.tsx` integrating `ScreenHeader`, `MetricCard`, search profile controls, and the opportunity table.
4. Verify complete end-to-end flow using the deterministic `MockOpportunityAdapter`.

---
*End of Phase 1C Audit Report. Awaiting user approval to proceed with Phase 2 implementation.*
