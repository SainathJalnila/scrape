'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Bot,
  Send,
  Copy,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Globe,
  Star,
  Zap,
  ShieldCheck,
  Cpu,
  Gauge,
  X,
  Loader2,
  FileText,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';

interface AICheckData {
  businessId: number;
  name: string;
  phone?: string | null;
  website?: string | null;
  city?: string | null;
  category?: string | null;
  businessScore: number;
  opportunity: string;
  leadReason: string;
  pipelineStage?: string | null;
  leadStatus?: string | null;
  techStack?: string | null;
  seoScore?: number | null;
  loadTime?: number | null;
  rating?: number | null;
  reviewCount?: number | null;
  whatsappStatus?: string | null;
  message: string;
  wordCount: number;
  charCount: number;
  evidence: string[];
  primaryObservation?: string | null;
  isQualityValid?: boolean;
  qualityIssues?: string[];
  analyzedAt?: string | null;
}

interface AICheckMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: number | null;
  businessName?: string;
  phone?: string | null;
  onUpdated?: (updated: any) => void;
}

export function AICheckMessageModal({
  isOpen,
  onClose,
  businessId,
  businessName,
  phone,
  onUpdated,
}: AICheckMessageModalProps) {
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [savingMessage, setSavingMessage] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [data, setData] = useState<AICheckData | null>(null);
  const [editedMessage, setEditedMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !businessId) {
      setData(null);
      setEditedMessage('');
      setNotice(null);
      return;
    }

    loadData();
  }, [isOpen, businessId]);

  const loadData = async () => {
    if (!businessId) return;
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/business/ai-check-and-message?businessId=${businessId}`);
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
        setEditedMessage(json.data.message || '');
      } else {
        // If not analyzed yet, run AI check automatically
        runAICheck(false);
      }
    } catch {
      runAICheck(false);
    } finally {
      setLoading(false);
    }
  };

  const runAICheck = async (force = true) => {
    if (!businessId) return;
    setAnalyzing(true);
    setNotice(null);
    try {
      const res = await fetch('/api/business/ai-check-and-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, force, useAI: true }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
        setEditedMessage(json.data.message || '');
        setNotice({ type: 'success', text: 'AI check and message generation completed!' });
        if (onUpdated) onUpdated(json.data);
      } else {
        setNotice({ type: 'error', text: json.error || 'Failed to analyze business' });
      }
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Network error during AI check' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveMessage = async () => {
    if (!businessId) return;
    setSavingMessage(true);
    try {
      const res = await fetch('/api/businesses/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          message: editedMessage,
        }),
      });
      if (res.ok) {
        setNotice({ type: 'success', text: 'Message saved to lead record!' });
        if (data) setData({ ...data, message: editedMessage });
        if (onUpdated) onUpdated({ id: businessId, message: editedMessage });
      } else {
        setNotice({ type: 'error', text: 'Failed to save message' });
      }
    } catch (e: any) {
      setNotice({ type: 'error', text: e.message || 'Error saving message' });
    } finally {
      setSavingMessage(false);
    }
  };

  const handleCopy = () => {
    if (!editedMessage) return;
    navigator.clipboard.writeText(editedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendWhatsApp = async () => {
    if (!data?.phone && !phone) {
      alert('This business does not have a phone number.');
      return;
    }
    const cleanPhone = normalizePhoneNumberSync(data?.phone || phone || '').replace(/^\+/, '');
    if (!cleanPhone) {
      alert('Invalid phone number format for WhatsApp.');
      return;
    }

    setSendingWa(true);
    try {
      // Try AutoSender API first
      const res = await fetch('/api/autosender/send-custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, message: editedMessage }),
      });
      const json = await res.json();
      if (json.success) {
        setNotice({ type: 'success', text: 'WhatsApp message sent successfully via AutoSender!' });
        if (onUpdated) onUpdated({ id: businessId, messageSent: true });
      } else {
        // Fallback to WhatsApp Web link
        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(editedMessage)}`;
        window.open(url, '_blank');
      }
    } catch {
      const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(editedMessage)}`;
      window.open(url, '_blank');
    } finally {
      setSendingWa(false);
    }
  };

  if (!isOpen) return null;

  const currentWordCount = editedMessage ? editedMessage.split(/\s+/).filter(Boolean).length : 0;
  const score = data?.businessScore ?? 70;
  const scoreColor =
    score >= 75 ? 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10' :
    score >= 50 ? 'text-blue-500 border-blue-500/30 bg-blue-500/10' :
    'text-amber-500 border-amber-500/30 bg-amber-500/10';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-zinc-950 border border-zinc-800 shadow-2xl text-zinc-100 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between p-6 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight uppercase">AI Check & Outreach Dossier</h2>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                  GPT-4 / Gemma
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-semibold truncate max-w-[420px]">
                {data?.name || businessName || `Business #${businessId}`}
                {(data?.city || data?.category) && ` • ${data.category || ''} in ${data.city || ''}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800/60 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 flex-1">
          {notice && (
            <div
              className={cn(
                "p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border",
                notice.type === 'success'
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/20"
              )}
            >
              {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{notice.text}</span>
            </div>
          )}

          {/* Loading / Analyzing State */}
          {(loading || analyzing) ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-4 text-center">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                <Sparkles className="w-6 h-6 text-indigo-400 absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {analyzing ? 'Scanning Website & Synthesizing AI Pitch...' : 'Loading Intelligence Dossier...'}
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm">
                  Evaluating technology stack, page performance, SEO signals, and generating high-converting WhatsApp copy.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Top AI Audit Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-indigo-400" />
                    Business Score
                  </span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className={cn("text-2xl font-black px-2.5 py-0.5 rounded-xl border", scoreColor)}>
                      {score}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-bold">/ 100</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    Primary Opportunity
                  </span>
                  <div className="mt-2">
                    <span className="text-xs font-black text-amber-300 uppercase tracking-tight block truncate">
                      {data?.opportunity || 'Digital Transformation'}
                    </span>
                    <span className="text-[9px] text-zinc-500 font-bold block mt-0.5">High Conversion Angle</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-blue-400" />
                    Detected Tech Stack
                  </span>
                  <div className="mt-2">
                    <span className="text-xs font-black text-zinc-200 block truncate" title={data?.techStack || 'None detected'}>
                      {data?.techStack ? data.techStack.split(',').slice(0, 2).join(', ') : 'Custom / No CMS'}
                    </span>
                    <span className="text-[9px] text-zinc-500 font-bold block mt-0.5">
                      {data?.seoScore ? `SEO Score: ${data.seoScore}/100` : 'Static Audit'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-emerald-400" />
                    Web & Rating
                  </span>
                  <div className="mt-2 flex flex-col">
                    <span className="text-xs font-bold text-zinc-200 truncate">
                      {data?.website ? (
                        <a href={data.website.startsWith('http') ? data.website : `https://${data.website}`} target="_blank" className="hover:underline flex items-center gap-1 text-emerald-400">
                          {data.website.replace(/^https?:\/\//, '').split('/')[0]}
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ) : (
                        <span className="text-zinc-500 italic">No website detected</span>
                      )}
                    </span>
                    <span className="text-[9px] text-amber-400 font-bold flex items-center gap-1 mt-0.5">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      {data?.rating ? `${data.rating.toFixed(1)} (${data.reviewCount || 0} reviews)` : 'No ratings'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Observation & Evidence Dossier */}
              {data?.evidence && data.evidence.length > 0 && (
                <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <FileText className="w-3 h-3 text-indigo-400" />
                    Audit Findings & Source Evidence
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {data.evidence.map((item, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-zinc-800/60 text-zinc-300 border border-zinc-700/50">
                        • {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Generated Personalized Message */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-white">Generated AI Outreach Message</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                      currentWordCount >= 50 && currentWordCount <= 120
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    )}>
                      {currentWordCount} words • {editedMessage.length} chars
                    </span>
                    <button
                      onClick={() => runAICheck(true)}
                      disabled={analyzing}
                      className="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center gap-1 transition-all"
                      title="Re-run AI Analysis & Message Generation"
                    >
                      <RefreshCw className={cn("w-3 h-3", analyzing && "animate-spin")} />
                      Regenerate
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    value={editedMessage}
                    onChange={(e) => setEditedMessage(e.target.value)}
                    rows={6}
                    placeholder="AI generated message will appear here..."
                    className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-700 text-sm font-sans text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all leading-relaxed"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 p-6 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur">
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={!editedMessage}
              className="px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 text-zinc-300 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-30"
            >
              {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              onClick={handleSaveMessage}
              disabled={savingMessage || !editedMessage}
              className="px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 text-zinc-300 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-30"
            >
              {savingMessage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />}
              Save Edits
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white transition-all"
            >
              Close
            </button>
            <button
              onClick={handleSendWhatsApp}
              disabled={sendingWa || !editedMessage}
              className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-30"
            >
              {sendingWa ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 fill-current" />}
              {sendingWa ? 'Sending...' : 'Send WhatsApp Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
