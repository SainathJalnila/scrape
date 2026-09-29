'use client';

import React, { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import {
  HelpCircle,
  Search,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Target,
  MessageSquare,
  Activity,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { ScreenHeader } from '@/components/explainable';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface ScreenQuestion {
  screen: string;
  route: string;
  userQuestion: string;
  answerSource: string;
  uiElement: string;
  action: string;
  category: 'Overview' | 'Targeting' | 'Outreach' | 'Pipeline' | 'Automation';
}

const SCREEN_QUESTION_MATRIX: ScreenQuestion[] = [
  {
    screen: 'Dashboard',
    route: '/',
    userQuestion: 'How many qualified leads do we have and why?',
    answerSource: 'Qualification database & scoring engine',
    uiElement: 'Qualified Leads KPI Card & "Why?" modal',
    action: 'Click "View Qualified Leads" to inspect matching candidates',
    category: 'Overview',
  },
  {
    screen: 'Dashboard',
    route: '/',
    userQuestion: 'What needs my immediate attention today?',
    answerSource: 'Failed queues, pending handoffs, ready outreach batch',
    uiElement: '"What Needs Your Attention?" Priority Section',
    action: 'Click action button on red/amber alert cards to resolve',
    category: 'Overview',
  },
  {
    screen: 'Dashboard',
    route: '/',
    userQuestion: 'How did leads progress from discovery to revenue?',
    answerSource: 'Pipeline telemetry event stream',
    uiElement: 'Lead Generation Story Funnel & "How Did We Get Here?"',
    action: 'Expand narrative to inspect each conversion step',
    category: 'Overview',
  },
  {
    screen: 'Lead Targeting',
    route: '/lead-targeting',
    userQuestion: 'Why is this specific lead qualified or not qualified?',
    answerSource: 'Active qualification rules & collected website evidence',
    uiElement: 'Checklist in "Why qualified?" drawer',
    action: 'Click "Why?" on any lead card to see pass/fail criteria',
    category: 'Targeting',
  },
  {
    screen: 'Lead Targeting',
    route: '/lead-targeting',
    userQuestion: 'What rules are currently used to judge leads?',
    answerSource: 'Target Leads Ruleset v3.2 configuration',
    uiElement: 'Active Qualification Rules Modal',
    action: 'Click "Active Ruleset" to inspect industry, location, and phone rules',
    category: 'Targeting',
  },
  {
    screen: 'Daily Automation',
    route: '/daily-pipeline',
    userQuestion: 'What automated steps run each day at 10:00 AM?',
    answerSource: 'Daily pipeline scheduler and stage checkpoints',
    uiElement: 'Daily Lead Automation 8-step workflow',
    action: 'Click "How this works" or "Run Daily Automation Now"',
    category: 'Automation',
  },
  {
    screen: 'Message Room',
    route: '/messages',
    userQuestion: 'Why was human handoff created for this conversation?',
    answerSource: 'AI response engine intent classification',
    uiElement: '⚠ Human Action Required banner',
    action: 'Read lead message, inspect detected intent, reply directly',
    category: 'Outreach',
  },
  {
    screen: 'Message Room',
    route: '/messages',
    userQuestion: 'Why did the AI compose this specific message?',
    answerSource: 'Campaign template + scraped personalization data',
    uiElement: 'Why this message? popover & AI intent bar',
    action: 'Inspect personalized tags (Company, Industry, Growth Needs)',
    category: 'Outreach',
  },
  {
    screen: 'Follow-ups',
    route: '/follow-ups',
    userQuestion: 'Why is this follow-up scheduled and when will it cancel?',
    answerSource: 'Configured delay rule following unreplied message',
    uiElement: 'Scheduled Touchpoint card',
    action: 'When lead replies, automated follow-up is cancelled immediately',
    category: 'Outreach',
  },
  {
    screen: 'Lead Pipeline',
    route: '/pipeline',
    userQuestion: 'Which stage of the sales deal is this account in?',
    answerSource: 'CRM pipeline stage database',
    uiElement: 'Visual Kanban column (Contacted, Negotiation, Won)',
    action: 'Drag card or click to log call notes and advance stage',
    category: 'Pipeline',
  },
  {
    screen: 'Revenue Analytics',
    route: '/revenue-analytics',
    userQuestion: 'How is the Reply Rate or Conversion Rate calculated?',
    answerSource: 'Delivered messages vs inbound reply receipts',
    uiElement: '"How calculated?" calculation breakdown modal',
    action: 'Click "How calculated?" on any revenue metric card',
    category: 'Overview',
  },
];

const ACCEPTANCE_QUESTIONS = [
  { q: "1. How many leads do we have?", a: "Accessible on Dashboard and Intelligence Hub (`/business`). Currently tracked in real-time under Total Discovered.", link: "/business" },
  { q: "2. How many qualified?", a: "Shown on Dashboard Qualified KPI and `/lead-targeting`. Dynamically calculated against active rules.", link: "/lead-targeting?filter=qualified" },
  { q: "3. Why are they qualified?", a: "They satisfied all active mandatory rules: target industry, operating city, valid phone, and score >= 70.", link: "/lead-targeting" },
  { q: "4. Which leads are qualified?", a: "Filterable with one click via `/lead-targeting?filter=qualified`.", link: "/lead-targeting?filter=qualified" },
  { q: "5. What criteria were used?", a: "Defined in Target Leads Ruleset v3.2: Industry, Metropolitan Territory, E.164 Phone, Active Web/Presence, Score >= 70.", link: "/lead-targeting" },
  { q: "6. Which criteria did this lead pass?", a: "Visible in the visual checklist inside each lead's 'Why qualified?' modal (marked with green checkmarks).", link: "/lead-targeting" },
  { q: "7. Which criteria did it fail?", a: "Marked with red ✕ in the 'Why qualified?' checklist (e.g. Missing Phone or Out of Region).", link: "/lead-targeting" },
  { q: "8. Where did the evidence come from?", a: "Captured from Google Maps, corporate website scrapers, and official registry portals, recorded in Evidence drawer.", link: "/lead-targeting" },
  { q: "9. When was it evaluated?", a: "Timestamped at each crawl (`lastAnalyzedAt`) and shown in relative terms (e.g. '2 hours ago').", link: "/lead-targeting" },
  { q: "10. Which rule version was used?", a: "Tracked as 'Target Leads Ruleset v3.2 (Active Production Version)'.", link: "/lead-targeting" },
  { q: "11. What did AI conclude?", a: "Displayed in the AI Analysis card: summary findings, detected growth opportunity, and recommended pitch.", link: "/lead-targeting" },
  { q: "12. Why did AI make that decision?", a: "Detailed in the Decision Card: matching technology tags, verified phone availability, and absence of opt-outs.", link: "/lead-targeting" },
  { q: "13. What confidence is available?", a: "Quantified as a confidence percentage (e.g. 91% Confidence) based on data density.", link: "/lead-targeting" },
  { q: "14. Which leads were contacted?", a: "Auditable under `/messages` or filtered by `status=CONTACTED`.", link: "/messages" },
  { q: "15. Why was this message sent?", a: "Sent as part of the active campaign following qualification approval and business hour send-window checks.", link: "/messages" },
  { q: "16. Which campaign caused it?", a: "Linked to the specific campaign ID and target location profile.", link: "/daily-pipeline" },
  { q: "17. When was it sent?", a: "Timestamped on WhatsApp transmission, displayed in the conversation timeline.", link: "/messages" },
  { q: "18. Was it delivered?", a: "Confirmed by WhatsApp double-tick delivery webhook receipt (Status: DELIVERED).", link: "/messages" },
  { q: "19. Was it read?", a: "Confirmed by blue-tick read receipt (Status: READ).", link: "/messages" },
  { q: "20. Did the lead reply?", a: "Inbound messages trigger immediate status change to REPLIED and alert the AI reply engine.", link: "/messages" },
  { q: "21. What did the system understand from the reply?", a: "Classified by AI intent detector (Interested, Pricing Request, Meeting Request, Callback, or STOP).", link: "/messages" },
  { q: "22. Why was human handoff created?", a: "Created whenever a lead requests custom pricing, discounts, meetings, or calls requiring sales authority.", link: "/messages" },
  { q: "23. Which follow-ups are pending?", a: "Listed chronologically in `/follow-ups` with relative due dates.", link: "/follow-ups" },
  { q: "24. Why are they pending?", a: "The lead received initial outreach and has not yet replied within the configured delay window.", link: "/follow-ups" },
  { q: "25. What failed?", a: "Highlighted on Dashboard under 'What Needs Your Attention?' and recent failures telemetry.", link: "/" },
  { q: "26. Why did it fail?", a: "Exact error reason displayed (e.g. 'WhatsApp session disconnected', 'Invalid phone number format').", link: "/" },
  { q: "27. What automation ran?", a: "Audited in `/daily-pipeline` under Today's Automation Run with exact lead counts.", link: "/daily-pipeline" },
  { q: "28. What will happen next?", a: "Clearly explained on every screen header and status badge popover.", link: "/" },
  { q: "29. What requires my attention?", a: "Consolidated in the Dashboard Priority Attention section (Urgent handoffs, failed syncs, ready leads).", link: "/" },
  { q: "30. Where can I verify the underlying records?", a: "Every aggregate metric card has a direct '[View Records →]' drill-down link.", link: "/" },
];

export default function HelpPage() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const filteredMatrix = SCREEN_QUESTION_MATRIX.filter((item) => {
    const matchesSearch =
      item.screen.toLowerCase().includes(search.toLowerCase()) ||
      item.userQuestion.toLowerCase().includes(search.toLowerCase()) ||
      item.answerSource.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'ALL' || item.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <DashboardLayout>
      <div className="space-y-8 p-4 md:p-8 max-w-6xl mx-auto animate-in fade-in duration-500 pb-16">
        {/* Screen Header */}
        <ScreenHeader
          title="User Comprehension & Product Knowledge Center"
          subtitle="Clear, business-first explanations for every screen, metric, automated decision, and manager verification question."
          badge="Product Guide & Question Matrix"
          primaryAction={{
            label: "Explore Dashboard",
            href: "/",
          }}
          secondaryAction={{
            label: "Review Qualified Leads",
            href: "/lead-targeting?filter=qualified",
          }}
        />

        {/* Section 1: Search & Question Matrix */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-primary block">
                Screen Question Matrix (Section 53)
              </span>
              <h2 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-50">
                What does each screen tell you?
              </h2>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['ALL', 'Overview', 'Targeting', 'Outreach', 'Pipeline', 'Automation'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                    selectedCategory === cat
                      ? "bg-primary text-primary-foreground"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              placeholder="Search user questions (e.g. 'why qualified', 'how calculated', 'attention')..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Question Matrix Table */}
          <div className="overflow-x-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-black uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 px-4">Screen</th>
                  <th className="py-3 px-4">User Question</th>
                  <th className="py-3 px-4">Answer Source</th>
                  <th className="py-3 px-4">UI Element</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredMatrix.map((item, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/40 transition-colors">
                    <td className="py-3 px-4 font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      <Link href={item.route} className="text-primary hover:underline flex items-center gap-1">
                        <span>{item.screen}</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-800 dark:text-zinc-200 max-w-xs">
                      {item.userQuestion}
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                      {item.answerSource}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                      {item.uiElement}
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                      {item.action}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2: Manager Acceptance Questions (1 to 30) */}
        <div className="p-6 rounded-3xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-primary block">
              Manager Verification Audit (Section 54)
            </span>
            <h2 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-50">
              30 Essential Business Questions Answered
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
              Every critical question a manager or executive needs to verify about the pipeline, AI decisions, and operational safety.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACCEPTANCE_QUESTIONS.map((item, idx) => {
              const isExpanded = expandedFaq === idx;

              return (
                <div
                  key={idx}
                  onClick={() => setExpandedFaq(isExpanded ? null : idx)}
                  className="p-4 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-primary/40 transition-all cursor-pointer space-y-2 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-xs text-zinc-900 dark:text-zinc-100 leading-snug">
                      {item.q}
                    </h3>
                    <button className="text-zinc-400 shrink-0 mt-0.5">
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                    {item.a}
                  </p>

                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900 flex justify-end">
                    <Link
                      href={item.link}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                    >
                      <span>Verify in Application</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
