'use client';

import { Phone, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from 'next/link';
import { cn } from "@/lib/utils";

interface BusinessContactActionsProps {
    businessId: number;
    businessName: string;
    phone: string | null;
}

export function BusinessContactActions({ businessId, businessName, phone }: BusinessContactActionsProps) {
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

    const normalizeWhatsAppPhone = (p: string): string => {
        return p.replace(/\D/g, '');
    };

    const generateWhatsAppUrl = (p: string, name: string): string => {
        const normalizedPhone = normalizeWhatsAppPhone(p);
        const message = `Hello ${name}, I found your business inside the Extractly repository and wanted to connect.`;
        return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
    };

    if (!phone) return null;

    return (
        <div className="flex flex-col sm:flex-row w-full lg:w-auto gap-3 shrink-0">
            <Link 
                href={generateWhatsAppUrl(phone, businessName)} 
                target="_blank" 
                onClick={() => logActivity('WHATSAPP', 'WHATSAPP', 'WhatsApp message sent')}
                className="w-full sm:w-auto"
            >
                <Button className="w-full sm:w-auto h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl bg-[#25D366] text-white hover:bg-[#20bd5a] font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-[0_10px_30px_rgba(37,211,102,0.15)] border-0 transition-colors">
                    <MessageSquare className="h-4 w-4 text-white" />
                    Chat on WhatsApp
                </Button>
            </Link>
            <a 
                href={`tel:${phone}`}
                onClick={() => logActivity('CALL', 'CALL', 'Calling initiate')}
                className="w-full sm:w-auto"
            >
                <Button variant="outline" className="w-full sm:w-auto h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-md transition-all">
                    <Phone className="h-4 w-4" />
                    Call Now
                </Button>
            </a>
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
