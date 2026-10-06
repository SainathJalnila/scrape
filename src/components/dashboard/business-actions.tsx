'use client';

import { Phone, MessageSquare, Zap, Loader2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from 'next/link';
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { DirectWhatsAppModal } from "@/components/dashboard/direct-whatsapp-modal";
import { normalizePhoneNumberSync } from "@/lib/phone-normalizer";

interface BusinessContactActionsProps {
    businessId: number;
    businessName: string;
    phone: string | null;
    isLead?: boolean;
    leadStatus?: string | null;
    leadValue?: string | number | null;
    priority?: string | null;
    variant?: 'default' | 'compact';
}

export function BusinessContactActions({ businessId, businessName, phone, isLead, leadStatus, leadValue, priority, variant = 'default' }: BusinessContactActionsProps) {
    const [isConverting, setIsConverting] = useState(false);
    const [isMarkingLost, setIsMarkingLost] = useState(false);
    const [showLeadModal, setShowLeadModal] = useState(false);
    const [showQuickSendModal, setShowQuickSendModal] = useState(false);
    const [showDirectWhatsApp, setShowDirectWhatsApp] = useState(false);
    const [qsMessage, setQsMessage] = useState('');
    const [qsLoading, setQsLoading] = useState(false);
    const [qsSending, setQsSending] = useState(false);
    const [leadData, setLeadData] = useState({
        leadStatus: leadStatus || 'NEW',
        leadValue: leadValue?.toString() || '',
        priority: priority || 'MEDIUM'
    });

    const logActivity = async (type: string, source: string, content?: string) => {
        try {
            await fetch('/api/timeline', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessId, type, content, source }),
                keepalive: true
            });
            window.dispatchEvent(new CustomEvent('timeline-updated'));
        } catch (e) {
            console.error('Activity log failed:', e);
        }
    };

    const convertToLead = async () => {
        setIsConverting(true);
        try {
            const res = await fetch('/api/business/convert-to-lead', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    businessId,
                    ...leadData
                })
            });
            if (res.ok) {
                setShowLeadModal(false);
                // Dispatch event instead of reloading the page
                window.dispatchEvent(new CustomEvent('lead-updated', { 
                    detail: { 
                        businessId, 
                        leadStatus: leadData.leadStatus,
                        leadValue: leadData.leadValue ? Number(leadData.leadValue) : null,
                        priority: leadData.priority
                    }
                }));
            }
        } catch (e) {
            console.error('Lead conversion failed:', e);
        } finally {
            setIsConverting(false);
        }
    };

    const markAsLost = async () => {
        setIsMarkingLost(true);
        try {
            const res = await fetch('/api/businesses/update-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    businessId,
                    leadStatus: 'LOST'
                })
            });
            if (res.ok) {
                // Log the activity
                await logActivity('STATUS_UPDATE', 'SYSTEM', 'Lead marked as LOST');
                // Dispatch event to update UI
                window.dispatchEvent(new CustomEvent('lead-updated', { 
                    detail: { 
                        businessId, 
                        leadStatus: 'LOST',
                        leadValue: null,
                        priority: priority || 'MEDIUM'
                    }
                }));
            }
        } catch (e) {
            console.error('Mark as lost failed:', e);
        } finally {
            setIsMarkingLost(false);
        }
    };
    
    const normalizeWhatsAppPhone = (p: string): string => {
        const normalized = normalizePhoneNumberSync(p || '');
        return normalized.replace(/^\+/, '');
    };

    const generateWhatsAppUrl = (p: string, name: string): string => {
        const normalizedPhone = normalizeWhatsAppPhone(p || '');
        const message = `Hello ${name}, I found your business inside the Extractly repository and wanted to connect.`;
        return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
    };

    const [qsWhatsappStatus, setQsWhatsappStatus] = useState<string>('UNKNOWN');
    const [qsCheckingWhatsapp, setQsCheckingWhatsapp] = useState(false);
    const [qsWhatsappError, setQsWhatsappError] = useState<string | null>(null);

    const checkAvailabilityForQs = async (forceRefresh = false) => {
        if (!phone) return;
        setQsCheckingWhatsapp(true);
        setQsWhatsappError(null);
        try {
            const res = await fetch(`/api/leads/${businessId}/whatsapp-availability`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ forceRefresh }),
            });
            const data = await res.json();
            const newStatus = data.data?.status || data.status;
            if (newStatus && (data.success || newStatus !== 'CHECK_FAILED')) {
                setQsWhatsappStatus(newStatus);
                setQsWhatsappError(data.data?.error || data.error || null);
            } else {
                setQsWhatsappStatus('CHECK_FAILED');
                setQsWhatsappError(data.error || 'Verification request failed');
            }
        } catch (err: any) {
            setQsWhatsappStatus('CHECK_FAILED');
            setQsWhatsappError(err.message || 'Network error during verification');
        } finally {
            setQsCheckingWhatsapp(false);
        }
    };

    const handleOpenQuickSend = async () => {
        setShowQuickSendModal(true);
        setQsLoading(true);
        // Start availability check concurrently
        checkAvailabilityForQs(false);
        try {
            // First fetch the user's config to get the template
            const configRes = await fetch('/api/autosender/config');
            const configData = await configRes.json();
            const template = configData.config?.messageTemplate || '';

            const res = await fetch('/api/autosender/preview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessId, template }),
            });
            const data = await res.json();
            if (data.success) {
                setQsMessage(data.message);
            } else {
                setQsMessage(`Error: ${data.error}`);
            }
        } catch (e: any) {
            setQsMessage(`Error: ${e.message}`);
        } finally {
            setQsLoading(false);
        }
    };

    const handleQuickSend = async () => {
        if (!qsMessage) return;
        if (qsWhatsappStatus === 'NOT_AVAILABLE') {
            alert('Cannot send: This number has been verified as unavailable on WhatsApp.');
            return;
        }
        if (qsWhatsappStatus !== 'AVAILABLE') {
            alert('Please complete WhatsApp availability verification before sending.');
            return;
        }

        setQsSending(true);
        try {
            const res = await fetch('/api/autosender/send-custom', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessId, message: qsMessage }),
            });
            const data = await res.json();
            if (data.success) {
                setShowQuickSendModal(false);
                setQsMessage('');
                alert('WhatsApp message sent successfully via AutoSender!');
                window.dispatchEvent(new CustomEvent('timeline-updated'));
            } else {
                alert(`Failed to send: ${data.message || data.error}`);
            }
        } catch (e: any) {
            alert(`Error: ${e.message}`);
        } finally {
            setQsSending(false);
        }
    };

    return (
        <div className={cn("flex w-full lg:w-auto gap-3 shrink-0", variant === 'compact' ? "flex-col" : "flex-col sm:flex-row")}>
            {!isLead && (
                <Button 
                    onClick={() => setShowLeadModal(true)}
                    disabled={isConverting}
                    className={cn(
                        "bg-amber-400 text-zinc-950 hover:bg-amber-500 font-bold uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl transition-all border-0 group",
                        variant === 'compact' ? "w-full h-10 rounded-lg text-[10px] px-4" : "w-full sm:w-auto h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl text-xs"
                    )}
                >
                    <Zap className={cn("h-4 w-4 transition-transform group-hover:scale-125 group-hover:rotate-12", isConverting ? "animate-spin" : "")} />
                    Convert to Lead
                </Button>
            )}

            {isLead && (
                <Button 
                    variant="outline"
                    onClick={() => setShowLeadModal(true)}
                    className={cn(
                        "bg-emerald-500/10 border-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white font-bold uppercase tracking-widest flex items-center justify-center gap-3 transition-colors shadow-none",
                        variant === 'compact' ? "w-full h-10 rounded-lg text-[10px] px-4" : "h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl text-[10px] tracking-[0.2em]"
                    )}
                >
                    <Check className="h-3 w-3" />
                    Verified Lead: {leadStatus}
                </Button>
            )}

            {isLead && (
                <Button 
                    variant="outline"
                    onClick={markAsLost}
                    disabled={isMarkingLost}
                    className={cn(
                        "bg-red-500/10 border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white font-bold uppercase tracking-widest flex items-center justify-center gap-3 transition-colors shadow-none",
                        variant === 'compact' ? "w-full h-10 rounded-lg text-[10px] px-4" : "h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl text-[10px] tracking-[0.2em]"
                    )}
                >
                    <X className={cn("h-3 w-3", isMarkingLost && "animate-pulse")} />
                    {isMarkingLost ? 'Marking...' : 'Lost'}
                </Button>
            )}

            {phone && (
                <div className={cn("flex gap-2", variant === 'compact' ? "flex-col mt-2 w-full" : "flex-col sm:flex-row")}>
                    <Button 
                        onClick={handleOpenQuickSend}
                        className={cn(
                            "w-full bg-blue-600 text-white hover:bg-blue-700 font-bold uppercase tracking-widest flex items-center justify-center gap-2 shadow-md border-0 transition-colors",
                            variant === 'compact' ? "h-10 rounded-lg text-[10px]" : "h-12 md:h-14 px-4 rounded-xl md:rounded-2xl text-xs"
                        )}
                        title="AI Quick Send"
                    >
                        <Zap className="h-4 w-4" /> AutoSend
                    </Button>
                    <Button 
                        onClick={() => setShowDirectWhatsApp(true)}
                        className={cn(
                            "w-full bg-[#25D366] text-white hover:bg-[#20bd5a] font-bold uppercase tracking-widest flex items-center justify-center gap-3 shadow-md border-0 transition-colors",
                            variant === 'compact' ? "h-10 rounded-lg text-[10px]" : "h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl text-xs"
                        )}
                        title="Send Direct WhatsApp Message"
                    >
                        <MessageSquare className="h-4 w-4 text-white" />
                        WhatsApp
                    </Button>
                    <a 
                        href={`tel:${phone}`}
                        onClick={() => logActivity('CALL', 'CALL', 'Calling initiate')}
                        className="w-full"
                    >
                        <Button variant="outline" className={cn(
                            "w-full font-bold uppercase tracking-widest flex items-center justify-center gap-3 shadow-md transition-all",
                            variant === 'compact' ? "h-10 rounded-lg text-[10px]" : "h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl text-xs"
                        )}>
                            <Phone className="h-4 w-4" />
                            Call
                        </Button>
                    </a>
                </div>
            )}

            <Modal 
                isOpen={showLeadModal} 
                onClose={() => setShowLeadModal(false)}
                title={isLead ? "Update Lead Protocol" : "Lead Integration Protocol"}
            >
                <div className="space-y-6 pt-4">
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Pipeline Stage</Label>
                        <div className="grid grid-cols-2 gap-2">
                            {['NEW', 'QUALIFIED', 'OUTREACH_READY', 'CONTACTED', 'PROPOSAL', 'NEGOTIATION', 'LOST', 'WON'].map((s) => (
                                <button
                                    key={s}
                                    onClick={() => setLeadData({ ...leadData, leadStatus: s })}
                                    className={cn(
                                        "px-4 py-3 rounded-xl border-2 text-[10px] font-black uppercase tracking-widest transition-all",
                                        leadData.leadStatus === s 
                                            ? s === 'WON' || s === 'OUTREACH_READY' ? "border-emerald-500 bg-emerald-500/5 text-emerald-600" :
                                              s === 'LOST' ? "border-red-500 bg-red-500/5 text-red-600" :
                                              "border-amber-400 bg-amber-400/5 text-amber-600" 
                                            : s === 'WON' || s === 'OUTREACH_READY' ? "border-emerald-200 dark:border-emerald-800 text-emerald-400" :
                                              s === 'LOST' ? "border-red-200 dark:border-red-800 text-red-400" :
                                              "border-zinc-100 dark:border-zinc-900 text-zinc-400"
                                    )}
                                >
                                    {s === 'OUTREACH_READY' ? 'OUTREACH READY' : s}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Estimated Value ($)</Label>
                        <Input 
                            type="number"
                            placeholder="0.00"
                            value={leadData.leadValue}
                            onChange={(e) => setLeadData({ ...leadData, leadValue: e.target.value })}
                            className="h-14 rounded-2xl border-2 border-zinc-100 dark:border-zinc-900 bg-zinc-50/50 dark:bg-zinc-900/50 font-mono text-lg"
                        />
                    </div>

                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Priority Matrix</Label>
                        <div className="flex gap-2">
                            {['LOW', 'MEDIUM', 'HIGH'].map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setLeadData({ ...leadData, priority: p })}
                                    className={cn(
                                        "flex-1 py-3 rounded-xl border-2 text-[10px] font-black uppercase tracking-widest transition-all",
                                        leadData.priority === p 
                                            ? "border-amber-400 bg-amber-400/10 text-amber-600" 
                                            : "border-zinc-100 dark:border-zinc-900 text-zinc-400"
                                    )}
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                        <Button 
                            variant="ghost" 
                            onClick={() => setShowLeadModal(false)}
                            className="flex-1 h-14 rounded-2xl font-bold uppercase tracking-widest text-[10px]"
                        >
                            Abort
                        </Button>
                        <Button 
                            onClick={convertToLead}
                            disabled={isConverting}
                            className="flex-2 h-14 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold uppercase tracking-widest text-[10px] flex items-center justify-center gap-3 shadow-2xl transition-all"
                        >
                            {isConverting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                            {isLead ? "Update Target" : "Execute Conversion"}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Quick Send Modal */}
            <Modal 
                isOpen={showQuickSendModal} 
                onClose={() => setShowQuickSendModal(false)}
                title="AI AutoSender - Quick Send"
            >
                <div className="space-y-6 pt-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Target & WhatsApp Status</Label>
                            {qsCheckingWhatsapp ? (
                                <span className="text-[10px] font-bold text-blue-500 flex items-center gap-1">
                                    <Loader2 className="h-3 w-3 animate-spin" /> Verifying availability...
                                </span>
                            ) : qsWhatsappStatus === 'AVAILABLE' ? (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                                    🟢 Available
                                </span>
                            ) : qsWhatsappStatus === 'NOT_AVAILABLE' ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[10px] font-bold">
                                    🔴 Not Available
                                </span>
                            ) : qsWhatsappStatus === 'CHECK_FAILED' ? (
                                <button 
                                    onClick={() => checkAvailabilityForQs(true)}
                                    className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[10px] font-bold hover:underline"
                                >
                                    ⚠️ Check Failed (Retry)
                                </button>
                            ) : (
                                <button 
                                    onClick={() => checkAvailabilityForQs(true)}
                                    className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 text-[10px] font-bold hover:underline"
                                >
                                    🟡 Check WhatsApp
                                </button>
                            )}
                        </div>

                        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 font-medium text-xs flex justify-between items-center">
                            <span>{businessName}</span>
                            <span className="font-mono text-zinc-500">{phone}</span>
                        </div>

                        {qsWhatsappStatus === 'NOT_AVAILABLE' && (
                            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold leading-relaxed">
                                🔴 Outreach Blocked: This number was confirmed unavailable on WhatsApp. To protect sender reputation, the system does not allow sending messages to unavailable numbers.
                            </div>
                        )}
                        {qsWhatsappStatus === 'CHECK_FAILED' && qsWhatsappError && (
                            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] font-medium flex items-center justify-between">
                                <span>Verification warning: {qsWhatsappError}</span>
                                <Button 
                                    size="sm" 
                                    variant="outline" 
                                    onClick={() => checkAvailabilityForQs(true)}
                                    className="h-7 text-[10px] uppercase font-bold"
                                >
                                    Retry Check
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-widest text-zinc-500">AI Generated Message</Label>
                        {qsLoading ? (
                            <div className="h-40 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 flex flex-col items-center justify-center gap-3 text-zinc-500">
                                <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                                <span className="text-xs font-bold uppercase tracking-widest">Generating pitch...</span>
                            </div>
                        ) : (
                            <textarea
                                value={qsMessage}
                                onChange={(e) => setQsMessage(e.target.value)}
                                className="w-full h-40 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 font-mono text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none"
                                placeholder="Message content..."
                            />
                        )}
                    </div>

                    <div className="flex gap-4 pt-4">
                        <Button 
                            variant="ghost" 
                            onClick={() => setShowQuickSendModal(false)}
                            className="flex-1 h-12 rounded-xl font-bold uppercase tracking-widest text-xs"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleQuickSend}
                            disabled={
                                qsLoading || 
                                qsSending || 
                                !qsMessage || 
                                qsWhatsappStatus === 'NOT_AVAILABLE' || 
                                qsCheckingWhatsapp ||
                                qsWhatsappStatus === 'CHECK_FAILED'
                            }
                            className={cn(
                                "flex-1 h-12 rounded-xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg transition-all",
                                qsWhatsappStatus === 'NOT_AVAILABLE' 
                                    ? "bg-zinc-300 dark:bg-zinc-800 text-zinc-500 cursor-not-allowed" 
                                    : "bg-blue-600 text-white hover:bg-blue-700"
                            )}
                        >
                            {qsSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                            {qsSending 
                                ? "Sending..." 
                                : qsWhatsappStatus === 'NOT_AVAILABLE' 
                                ? "Blocked (Unavailable)" 
                                : qsCheckingWhatsapp 
                                ? "Checking..." 
                                : "Send via AutoSender"}
                        </Button>
                    </div>
                </div>
            </Modal>

            {phone && (
                <DirectWhatsAppModal
                    isOpen={showDirectWhatsApp}
                    onClose={() => setShowDirectWhatsApp(false)}
                    businessId={businessId}
                    businessName={businessName}
                    phone={phone}
                />
            )}
        </div>
    );
}

export function BusinessSmallContact({ businessId, phone, label, value }: { businessId: number, phone: string, label: string, value: string }) {
    const logActivity = async (type: string, source: string, content?: string) => {
        try {
            await fetch('/api/timeline', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessId, type, content, source }),
                keepalive: true
            });
            window.dispatchEvent(new CustomEvent('timeline-updated'));
        } catch (e) {
            console.error('Activity log failed:', e);
        }
    };

    return (
        <a 
            href={`tel:${phone}`} 
            className="text-zinc-950 dark:text-zinc-100 hover:opacity-80 transition-colors italic"
            onClick={() => logActivity('CALL', 'CALL', 'Calling initiate')}
        >
            {value}
        </a>
    );
}
