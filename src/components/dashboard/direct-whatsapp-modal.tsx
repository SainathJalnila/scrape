'use client';

import { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Send, 
  ExternalLink, 
  Loader2, 
  Sparkles, 
  X, 
  CheckCircle2, 
  AlertTriangle,
  Building2,
  MapPin,
  Flame,
  MessageCircle
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { normalizePhoneNumberSync, formatPhoneDisplay } from '@/lib/phone-normalizer';
import { cn } from '@/lib/utils';

interface DirectWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId?: number;
  businessName: string;
  phone: string;
  city?: string;
  category?: string;
  isHotLead?: boolean;
}

const TEMPLATES = [
  { label: '👋 Intro Pitch', text: "Hi {{name}}! 👋 We noticed your {{category}} business in {{city}} and love what you do. We help local businesses get 3x more bookings with automated AI customer outreach. Would you be open to a quick 2-minute demo?" },
  { label: '🚀 Follow-up', text: "Hi {{name}}, just following up on our previous note. Do you have 5 minutes this week for a brief walkthrough?" },
  { label: '📊 Free Audit', text: "Hi {{name}}, we ran a complimentary digital analysis on your {{category}} presence. We found 3 quick fixes that could double your inbound calls. Can I send the free report over?" },
  { label: '📅 Schedule Call', text: "Hi {{name}}, what time works best for a brief 5-minute call to discuss your customer growth strategy?" }
];

export function DirectWhatsAppModal({
  isOpen,
  onClose,
  businessId,
  businessName,
  phone,
  city = 'your area',
  category = 'business',
  isHotLead
}: DirectWhatsAppModalProps) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [waStatus, setWaStatus] = useState<'UNKNOWN' | 'AVAILABLE' | 'NOT_AVAILABLE' | 'CHECK_FAILED'>('UNKNOWN');
  const [checkingWa, setCheckingWa] = useState(false);
  const [waError, setWaError] = useState<string | null>(null);

  const checkAvailability = async (force = false) => {
    if (!businessId) return;
    setCheckingWa(true);
    setWaError(null);
    try {
      if (!force) {
        const res = await fetch(`/api/leads/${businessId}/whatsapp-availability`);
        const data = await res.json();
        const currentStatus = data.status || data.data?.status;
        if (currentStatus && currentStatus !== 'UNKNOWN') {
          setWaStatus(currentStatus);
          const currentError = data.error || data.data?.error;
          if (currentError) setWaError(currentError);
          setCheckingWa(false);
          return;
        }
      }
      // If UNKNOWN or forced, run availability check
      const postRes = await fetch(`/api/leads/${businessId}/whatsapp-availability`, { method: 'POST' });
      const postData = await postRes.json();
      const resolvedStatus = postData.status || postData.data?.status || 'CHECK_FAILED';
      setWaStatus(resolvedStatus);
      const resolvedError = postData.error || postData.data?.error;
      if (resolvedError) setWaError(resolvedError);
    } catch (err: any) {
      console.error('Availability check failed:', err);
      setWaStatus('CHECK_FAILED');
      setWaError(err.message || 'Verification network failure');
    } finally {
      setCheckingWa(false);
    }
  };

  // Pre-fill initial message and verify availability
  useEffect(() => {
    if (isOpen) {
      setStatusNotice(null);
      const defaultTemplate = TEMPLATES[0].text
        .replace(/{{name}}/g, businessName || 'there')
        .replace(/{{city}}/g, city || 'your area')
        .replace(/{{category}}/g, category || 'business');
      setMessage(defaultTemplate);

      if (businessId) {
        checkAvailability();
      }
    }
  }, [isOpen, businessId, businessName, city, category]);

  if (!isOpen) return null;

  const applyTemplate = (templateStr: string) => {
    const filled = templateStr
      .replace(/{{name}}/g, businessName || 'there')
      .replace(/{{city}}/g, city || 'your area')
      .replace(/{{category}}/g, category || 'business');
    setMessage(filled);
  };

  const cleanPhone = normalizePhoneNumberSync(phone, { city, location: city });
  const displayPhone = formatPhoneDisplay(cleanPhone);
  const waWebUrl = `https://wa.me/${cleanPhone.replace(/^\+/, '')}?text=${encodeURIComponent(message)}`;

  const handleSendDirect = async () => {
    if (!message.trim() || sending) return;
    if (waStatus === 'NOT_AVAILABLE') {
      setStatusNotice({
        type: 'error',
        text: 'Blocked: This phone number is verified as NOT AVAILABLE on WhatsApp. Outreach cannot be sent.',
      });
      return;
    }
    setSending(true);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/sandesh/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          businessId,
          contactName: businessName,
          content: message.trim(),
        }),
      });

      const data = await res.json();

      if (data.warning === 'NO_ACTIVE_CONNECTION') {
        setStatusNotice({
          type: 'warning',
          text: data.message || 'No active WhatsApp session linked in Sandesh. Message was recorded in local CRM.',
        });
      } else if (!data.success) {
        setStatusNotice({
          type: 'error',
          text: data.error || 'Failed to dispatch message via WhatsApp API.',
        });
      } else {
        setStatusNotice({
          type: 'success',
          text: '✓ Message successfully dispatched via Sandesh WhatsApp API!',
        });
        window.dispatchEvent(new CustomEvent('timeline-updated'));
        setTimeout(() => {
          onClose();
        }, 1800);
      }
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        text: err.message || 'Network error sending WhatsApp message.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleOpenInMessageRoom = () => {
    onClose();
    router.push(`/messages?phone=${encodeURIComponent(cleanPhone)}${businessId ? `&bizId=${businessId}` : ''}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/70 dark:bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0 border border-emerald-500/20">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-foreground truncate max-w-[200px]">{businessName}</h3>
                {isHotLead && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[8px] font-bold uppercase tracking-wider flex items-center gap-0.5">
                    <Flame className="h-2 w-2" /> Hot
                  </span>
                )}
                {checkingWa ? (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 border border-blue-500/20">
                    <Loader2 className="h-2 w-2 animate-spin" /> Verifying...
                  </span>
                ) : waStatus === 'AVAILABLE' ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 border border-emerald-500/30">
                    <span>🟢</span> Available
                  </span>
                ) : waStatus === 'NOT_AVAILABLE' ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 border border-rose-500/30">
                    <span>🔴</span> Not Available
                  </span>
                ) : waStatus === 'CHECK_FAILED' ? (
                  <button
                    type="button"
                    onClick={() => checkAvailability(true)}
                    className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <span>⚠️</span> Retry Check
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => checkAvailability(true)}
                    className="px-2 py-0.5 rounded-full bg-zinc-500/10 text-zinc-500 text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 border border-zinc-500/20 hover:bg-zinc-500/20 cursor-pointer"
                  >
                    <span>🟡</span> Verify
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-medium">
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{displayPhone || phone}</span>
                {city && <span>• {city}</span>}
                {category && <span>• {category}</span>}
              </div>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Notice Banner */}
        {waStatus === 'NOT_AVAILABLE' && !statusNotice && (
          <div className="px-5 py-2.5 text-xs font-semibold flex items-center gap-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border-b border-rose-500/20">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="leading-tight">Outreach Blocked: Verified that this phone number is not registered on WhatsApp.</span>
          </div>
        )}

        {statusNotice && (
          <div className={`px-5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            statusNotice.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-b border-emerald-500/20'
              : statusNotice.type === 'warning'
              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-b border-amber-500/20'
              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-b border-rose-500/20'
          }`}>
            {statusNotice.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span className="leading-tight">{statusNotice.text}</span>
          </div>
        )}

        {/* Content */}
        <div className="p-6 space-y-4">
          
          {/* Template Chips */}
          <div>
            <div className="flex items-center gap-1.5 mb-2 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              <Sparkles className="h-3 w-3 text-amber-500" />
              <span>Select AI Pitch Template</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((tmpl, idx) => (
                <button
                  key={idx}
                  onClick={() => applyTemplate(tmpl.text)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 transition-colors border border-zinc-200 dark:border-zinc-800"
                >
                  {tmpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Message Textarea */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
              WhatsApp Message Preview
            </label>
            <textarea
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type or customize your WhatsApp message..."
              className="w-full p-3.5 text-xs font-medium leading-relaxed rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

        </div>

        {/* Actions Footer */}
        <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          
          {/* Secondary Actions */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleOpenInMessageRoom}
              className="px-3 py-2 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center justify-center gap-1.5 flex-1 sm:flex-none"
              title="Open full conversation history and live chat in Message Room"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
              <span>Open in Message Room</span>
            </button>

            {waStatus !== 'NOT_AVAILABLE' && (
              <a
                href={waWebUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                title="Open in WhatsApp Web"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>

          {/* Primary Send Button */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {waStatus === 'CHECK_FAILED' && (
              <button
                type="button"
                onClick={() => checkAvailability(true)}
                className="h-10 px-3 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-xs hover:bg-amber-500/25 border border-amber-500/30 transition-all flex items-center gap-1.5"
              >
                <Loader2 className={cn("h-3.5 w-3.5", checkingWa && "animate-spin")} />
                Retry Check
              </button>
            )}

            <button
              onClick={handleSendDirect}
              disabled={!message.trim() || sending || checkingWa || waStatus === 'NOT_AVAILABLE'}
              className="w-full sm:w-auto h-10 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {sending
                  ? 'Dispatching...'
                  : waStatus === 'NOT_AVAILABLE'
                  ? 'Blocked (Not on WA)'
                  : checkingWa
                  ? 'Verifying...'
                  : 'Send WhatsApp Now'}
              </span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
