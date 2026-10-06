'use client';

import React, { useState } from 'react';
import { MessageSquare, RefreshCw, CheckCircle2, XCircle, AlertTriangle, HelpCircle, Send, ShieldCheck, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DirectWhatsAppModal } from '@/components/dashboard/direct-whatsapp-modal';
import { normalizePhoneNumberSync, formatPhoneDisplay } from '@/lib/phone-normalizer';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface LeadWhatsAppCardProps {
  businessId: number;
  businessName: string;
  phone: string | null;
  city?: string | null;
  category?: string | null;
  initialStatus?: string | null;
  initialCheckedAt?: string | null;
  initialError?: string | null;
  initialJid?: string | null;
}

export function LeadWhatsAppCard({
  businessId,
  businessName,
  phone,
  city,
  category,
  initialStatus = 'UNKNOWN',
  initialCheckedAt,
  initialError,
  initialJid,
}: LeadWhatsAppCardProps) {
  const [status, setStatus] = useState<string>(initialStatus || 'UNKNOWN');
  const [checkedAt, setCheckedAt] = useState<string | null>(initialCheckedAt || null);
  const [checkError, setCheckError] = useState<string | null>(initialError || null);
  const [checking, setChecking] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);

  const cleanPhone = phone ? normalizePhoneNumberSync(phone, { city: city || undefined }) : '';
  const displayPhone = cleanPhone ? formatPhoneDisplay(cleanPhone) : (phone || 'No phone recorded');

  const handleVerify = async (forceRefresh = true) => {
    if (!phone) return;
    setChecking(true);
    setCheckError(null);

    try {
      const res = await fetch(`/api/leads/${businessId}/whatsapp-availability`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = await res.json();

      const newStatus = data.data?.status || data.status;
      if (newStatus && (data.success || newStatus !== 'CHECK_FAILED')) {
        setStatus(newStatus);
        setCheckedAt(data.data?.checkedAt || data.checkedAt);
        setCheckError(data.data?.error || data.error || null);
      } else {
        setStatus('CHECK_FAILED');
        setCheckError(data.error || 'Failed to verify WhatsApp status');
      }
    } catch (e: any) {
      setStatus('CHECK_FAILED');
      setCheckError(e.message || 'Network error during verification');
    } finally {
      setChecking(false);
    }
  };

  const formattedDate = checkedAt
    ? (() => {
        try {
          return format(new Date(checkedAt), 'dd MMM yyyy, hh:mm a');
        } catch {
          return checkedAt;
        }
      })()
    : 'Never';

  const isAvailable = status === 'AVAILABLE';
  const isUnavailable = status === 'NOT_AVAILABLE';
  const isUnknown = status === 'UNKNOWN';
  const isCheckFailed = status === 'CHECK_FAILED';

  return (
    <>
      <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xl">
        <CardHeader className="p-5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs border border-emerald-500/20">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-xs font-black uppercase tracking-wider text-foreground">
                  WhatsApp Intelligence
                </CardTitle>
                <span className="text-[10px] text-zinc-400 font-medium">Availability & Delivery State</span>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleVerify(true)}
              disabled={checking || !phone}
              className="h-8 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-all"
              title="Verify availability via connected WhatsApp session"
            >
              <RefreshCw className={cn('h-3 w-3', checking && 'animate-spin')} />
              <span>{checking ? 'Checking...' : 'Check Now'}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          {/* Phone Number Display */}
          <div className="space-y-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Mobile Number</span>
            <div className="font-mono text-sm font-bold text-foreground">
              {displayPhone}
            </div>
          </div>

          {/* Status Display */}
          <div className="space-y-1.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">WhatsApp Status</span>
            <div>
              {isAvailable && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold tracking-wide">
                  <span className="text-sm">🟢</span>
                  <span>WhatsApp Available</span>
                </div>
              )}

              {isUnavailable && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold tracking-wide">
                  <span className="text-sm">🔴</span>
                  <span>WhatsApp Not Available</span>
                </div>
              )}

              {isUnknown && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold tracking-wide">
                  <span className="text-sm">🟡</span>
                  <span>Not Checked</span>
                </div>
              )}

              {isCheckFailed && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold tracking-wide">
                  <span className="text-sm">⚠️</span>
                  <span>Check Failed</span>
                </div>
              )}
            </div>

            {checkError && (
              <p className="text-[10px] text-rose-500 dark:text-rose-400 leading-tight pt-1">
                {checkError}
              </p>
            )}
          </div>

          {/* Last Checked */}
          <div className="space-y-1 pt-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Last Checked</span>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              <Clock className="h-3 w-3 text-zinc-400" />
              <span>{formattedDate}</span>
            </div>
          </div>

          {/* Explanatory Banner */}
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60 text-[10px] leading-relaxed text-zinc-500 space-y-1">
            <div className="flex items-center gap-1 font-bold text-foreground uppercase tracking-widest text-[9px]">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              <span>QUALIFIED ≠ SENDABLE</span>
            </div>
            <p>
              Outreach is strictly prohibited when numbers are verified as unavailable. Only leads with confirmed WhatsApp availability are selected for campaigns.
            </p>
          </div>

          {/* Send Message Button */}
          <div className="pt-2">
            <Button
              onClick={() => setShowSendModal(true)}
              disabled={isUnavailable || !phone}
              className={cn(
                "w-full h-11 font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2 rounded-xl shadow-md transition-all",
                isUnavailable
                  ? "bg-zinc-100 dark:bg-zinc-900 text-zinc-400 border border-zinc-200 dark:border-zinc-800 cursor-not-allowed opacity-60"
                  : "bg-[#25D366] hover:bg-[#20bd5a] text-white border-0"
              )}
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {isUnavailable ? 'Outreach Blocked (Number Unavailable)' : 'Send WhatsApp Message'}
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {phone && (
        <DirectWhatsAppModal
          isOpen={showSendModal}
          onClose={() => setShowSendModal(false)}
          businessId={businessId}
          businessName={businessName}
          phone={phone}
          city={city || undefined}
          category={category || undefined}
        />
      )}
    </>
  );
}
