'use client';

import React, { useState } from 'react';
import { HelpCircle, Clock, CheckCircle2, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

export interface StatusMeta {
  label: string;
  meaning: string;
  nextStep: string;
  badgeStyle: string;
  icon?: React.ReactNode;
}

const STATUS_DICTIONARY: Record<string, StatusMeta> = {
  NEW: {
    label: 'New Record',
    meaning: 'Lead was recently discovered by scrapers and has not yet been audited for qualification.',
    nextStep: 'Automated AI scanner will evaluate tech stack, website health, and decision maker presence.',
    badgeStyle: 'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  },
  ANALYZED: {
    label: 'Analyzed',
    meaning: 'Technical audit, SEO review, and contact verification have completed successfully.',
    nextStep: 'System is comparing audited criteria against your active campaign qualification rules.',
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  QUALIFIED: {
    label: 'Qualified',
    meaning: 'Lead matched all required criteria (industry, location, company profile, and contact validity).',
    nextStep: 'Ready for personalized WhatsApp outreach generation and review.',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  NOT_QUALIFIED: {
    label: 'Not Qualified',
    meaning: 'Lead failed one or more mandatory campaign criteria (e.g., wrong location, missing phone, or low score).',
    nextStep: 'Archived from automated outreach; will remain in database for future campaign criteria matching.',
    badgeStyle: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-500 dark:border-zinc-800',
  },
  OUTREACH_READY: {
    label: 'Outreach Ready',
    meaning: 'Personalized message has been generated and validated against safety checks.',
    nextStep: 'Awaiting scheduled batch transmission during active business hours.',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
  },
  SCHEDULED: {
    label: 'Scheduled',
    meaning: 'Message is queued and waiting for its scheduled send time in the active daily window.',
    nextStep: 'WhatsApp execution worker will transmit message at the scheduled timestamp.',
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
  },
  SENT: {
    label: 'Sent',
    meaning: 'Message payload was accepted by the WhatsApp provider and transmitted to the network.',
    nextStep: 'Awaiting delivery receipt confirming message arrived on recipient’s device.',
    badgeStyle: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
  },
  DELIVERED: {
    label: 'Delivered',
    meaning: 'Message successfully landed on the lead’s phone device (double-tick receipt received).',
    nextStep: 'Waiting for lead to open/read or reply to the message.',
    badgeStyle: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
  },
  READ: {
    label: 'Read',
    meaning: 'Lead opened and viewed the message on WhatsApp (blue-tick receipt confirmed).',
    nextStep: 'If lead does not reply within configured delay, an automated follow-up will be scheduled.',
    badgeStyle: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800',
  },
  REPLIED: {
    label: 'Replied',
    meaning: 'Lead sent an inbound WhatsApp response to our outreach.',
    nextStep: 'AI response engine analyzes intent (Interested, Pricing, Meeting, or Opt-Out) to trigger next action.',
    badgeStyle: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  HUMAN_ACTION_REQUIRED: {
    label: 'Human Action Required',
    meaning: 'Lead asked for custom pricing, meeting, or a call. Automated messaging is paused for manual handling.',
    nextStep: 'Assigned sales representative must review conversation and reply directly.',
    badgeStyle: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800 font-black',
  },
  OPTED_OUT: {
    label: 'Opted Out',
    meaning: 'Lead replied STOP or unsubscribed. All future automated communication is permanently blocked.',
    nextStep: 'No automated action will be taken. Do not send promotional messages.',
    badgeStyle: 'bg-zinc-200 text-zinc-800 border-zinc-400 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-600',
  },
  FAILED: {
    label: 'Delivery Failed',
    meaning: 'Message could not be sent (e.g. invalid phone number, disconnected session, or provider timeout).',
    nextStep: 'Inspect failure reason, reconnect WhatsApp session if needed, or trigger safe retry.',
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
};

export interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
  showHelpIcon?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  size = 'md',
  showHelpIcon = true,
  className,
}: StatusBadgeProps) {
  const [showModal, setShowModal] = useState(false);

  const normalized = status.toUpperCase().replace(/\s+/g, '_');
  const meta = STATUS_DICTIONARY[normalized] || {
    label: status,
    meaning: `Status indicating current state: ${status}.`,
    nextStep: 'System will continue following the configured workflow.',
    badgeStyle: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  };

  return (
    <>
      <span
        onClick={() => setShowModal(true)}
        className={cn(
          "inline-flex items-center gap-1 font-bold rounded-lg border transition-all cursor-pointer select-none",
          size === 'sm' ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-1",
          meta.badgeStyle,
          className
        )}
        title="Click to understand what this status means"
      >
        <span>{meta.label}</span>
        {showHelpIcon && <HelpCircle className="h-3 w-3 opacity-60 hover:opacity-100" />}
      </span>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={`Status Meaning: ${meta.label}`}
      >
        <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              What does this status mean?
            </span>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              {meta.meaning}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
              What happens next?
            </span>
            <p className="font-medium text-emerald-900 dark:text-emerald-200">
              {meta.nextStep}
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowModal(false)}
              className="text-xs font-semibold rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
