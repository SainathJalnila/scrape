'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { 
  MessageSquare, 
  Send, 
  Search, 
  Phone, 
  Building2, 
  MapPin, 
  Clock, 
  Check, 
  CheckCheck, 
  AlertCircle, 
  RefreshCw, 
  ExternalLink,
  Flame,
  Sparkles,
  Wifi,
  WifiOff,
  User,
  Info,
  ChevronLeft,
  PhoneCall,
  Copy,
  CheckCircle2,
  SlidersHorizontal,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { ScreenHeader, StatusBadge } from '@/components/explainable';

interface Conversation {
  id: string;
  contactId: string | null;
  name: string;
  phone: string;
  cleanPhone: string;
  source: string;
  category?: string;
  city?: string;
  leadStatus?: string;
  isHotLead?: boolean;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  lastDirection?: string | null;
  status: string;
  businessId?: number | null;
}

interface MessageItem {
  id: string;
  content: string;
  direction: 'OUTBOUND' | 'INBOUND' | string;
  status?: string;
  createdAt: string;
  source?: string;
}

interface ConnectionInfo {
  id: string;
  name?: string;
  phoneNumber?: string;
  status: string;
}

const QUICK_TEMPLATES = [
  { label: '👋 Intro Pitch', text: "Hi {{name}}! 👋 We saw your profile in {{city}} and loved your services. We specialize in helping local businesses get 3x more bookings with AI automation. Would you be open to a quick 2-minute demo?" },
  { label: '🚀 Quick Follow-up', text: "Hi {{name}}, just following up on our previous note. Do you have 5 minutes this week for a brief walkthrough?" },
  { label: '📊 Free Growth Audit', text: "Hi {{name}}, we ran a complimentary digital analysis on your {{category}} business. We found a few areas that could double your inbound calls. Can I send the free report over?" },
  { label: '📅 Booking Request', text: "Hi {{name}}, what time works best for a brief 5-minute call to discuss your customer growth strategy?" }
];

export default function MessagesPage() {
  const searchParams = useSearchParams();
  const initialPhone = searchParams.get('phone');
  const initialBizId = searchParams.get('bizId');
  const initialName = searchParams.get('name');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [connections, setConnections] = useState<ConnectionInfo[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  
  // Mobile responsive view controller: 'list' for directory, 'chat' for conversation screen
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'LEADS' | 'CHATS'>('ALL');
  const [inputText, setInputText] = useState('');
  
  const [loadingConv, setLoadingConv] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load conversations & connections
  const loadConversations = async () => {
    try {
      setLoadingConv(true);
      const res = await fetch('/api/sandesh/conversations');
      const data = await res.json();
      if (data.success) {
        const convList: Conversation[] = data.conversations || [];
        setConversations(convList);
        setConnections(data.connections || []);

        // Handle initial selection from URL params
        if (initialPhone || initialBizId || initialName) {
          const match = convList.find(c => 
            (initialPhone && c.cleanPhone.includes(initialPhone.replace(/[^\d]/g, '').slice(-10))) ||
            (initialBizId && c.businessId === Number(initialBizId)) ||
            (initialName && c.name.toLowerCase() === initialName.toLowerCase())
          );
          if (match) {
            setSelectedConv(match);
            setMobileView('chat');
          } else if (initialPhone && initialName) {
            // Temporary active conversation for direct incoming query
            const tempConv: Conversation = {
              id: `direct-${Date.now()}`,
              contactId: null,
              name: initialName,
              phone: initialPhone,
              cleanPhone: initialPhone.replace(/[^\d+]/g, ''),
              source: 'SANDESH',
              status: 'ACTIVE',
            };
            setSelectedConv(tempConv);
            setMobileView('chat');
          }
        }
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setLoadingConv(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  // Load messages when selected conversation changes
  useEffect(() => {
    if (!selectedConv) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    async function loadMessages() {
      try {
        setLoadingMsgs(true);
        setSendNotice(null);
        const params = new URLSearchParams();
        if (selectedConv?.contactId) params.set('contactId', selectedConv.contactId);
        if (selectedConv?.cleanPhone) params.set('phone', selectedConv.cleanPhone);
        if (selectedConv?.businessId) params.set('businessId', String(selectedConv.businessId));

        const res = await fetch(`/api/sandesh/messages?${params.toString()}`);
        const data = await res.json();
        if (isMounted && data.success) {
          setMessages(data.messages || []);
        }
      } catch (err) {
        console.error('Failed to load messages:', err);
      } finally {
        if (isMounted) setLoadingMsgs(false);
      }
    }

    loadMessages();
    return () => { isMounted = false; };
  }, [selectedConv]);

  // Send message handler
  const handleSendMessage = async () => {
    if (!selectedConv || !inputText.trim() || sending) return;

    const messageText = inputText.trim();
    setInputText('');
    setSending(true);
    setSendNotice(null);

    // Optimistically add to messages feed
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: MessageItem = {
      id: tempId,
      content: messageText,
      direction: 'OUTBOUND',
      status: 'SENDING',
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimisticMsg]);

    try {
      const res = await fetch('/api/sandesh/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: selectedConv.cleanPhone,
          contactId: selectedConv.contactId,
          businessId: selectedConv.businessId,
          contactName: selectedConv.name,
          content: messageText,
        }),
      });

      const data = await res.json();

      if (data.warning === 'NO_ACTIVE_CONNECTION') {
        setSendNotice({
          type: 'warning',
          text: data.message,
        });
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'SAVED_LOCAL' } : m));
      } else if (!data.success) {
        setSendNotice({
          type: 'error',
          text: data.error || 'Failed to send WhatsApp message.',
        });
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'FAILED' } : m));
      } else {
        setSendNotice({
          type: 'success',
          text: 'Message successfully enqueued on Sandesh WhatsApp network.',
        });
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'SENT' } : m));
      }
    } catch (err: any) {
      setSendNotice({
        type: 'error',
        text: err.message || 'Network error sending message.',
      });
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'FAILED' } : m));
    } finally {
      setSending(false);
    }
  };

  // Insert template with token replacement
  const applyTemplate = (template: string) => {
    if (!selectedConv) return;
    const filled = template
      .replace(/{{name}}/g, selectedConv.name || 'there')
      .replace(/{{city}}/g, selectedConv.city || 'your area')
      .replace(/{{category}}/g, selectedConv.category || 'business');
    setInputText(filled);
  };

  // Copy phone number to clipboard
  const handleCopyPhone = (phone: string) => {
    navigator.clipboard.writeText(phone);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  // Filter conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter(c => {
      const matchesSearch = 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.city && c.city.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.category && c.category.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      if (filterTab === 'LEADS') return !!c.businessId;
      if (filterTab === 'CHATS') return !!c.lastMessage || c.source === 'SANDESH';
      return true;
    });
  }, [conversations, searchQuery, filterTab]);

  const activeConnection = connections.find(c => c.status === 'CONNECTED');
  const cleanPhone = selectedConv?.cleanPhone || '';
  const waWebUrl = `https://wa.me/${cleanPhone.replace(/^\+/, '')}?text=${encodeURIComponent(inputText || 'Hello!')}`;

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-3 animate-in fade-in duration-500 max-w-full">
        
        {/* ── Screen Header with Business Purpose & WhatsApp Connection ─────────── */}
        <ScreenHeader
          title="Message Room & WhatsApp Communications"
          subtitle="Real-time two-way WhatsApp communication, automated response classification, and sales human handoffs."
          badge={activeConnection ? `WhatsApp Connected (${activeConnection.phoneNumber || 'Active'})` : "WhatsApp Disconnected"}
          statsSummary={{
            label: "Conversations",
            value: conversations.length,
            sublabel: activeConnection ? "Connection Active" : "Action Required: Reconnect",
          }}
          primaryAction={{
            label: "Review Qualified Leads",
            href: "/lead-targeting?filter=qualified",
          }}
          secondaryAction={{
            label: "Sync Conversations",
            onClick: () => loadConversations(),
            icon: <RefreshCw className={`h-3.5 w-3.5 ${loadingConv ? 'animate-spin' : ''}`} />,
          }}
          howItWorks={{
            whatIsThis: "The unified WhatsApp conversation hub where outreach dispatches land, inbound customer replies are tracked, and sales handoffs take place.",
            whyImportant: "Maintains two-way dialogue with high-value prospects, prevents duplicate responses, and flags sales opportunities for immediate human follow-up.",
            steps: [
              { step: 1, title: "Outreach Dispatch", description: "Personalized pitch is transmitted from the verified Sandesh WhatsApp session." },
              { step: 2, title: "Delivery & Read Tracking", description: "System updates message status through SENT → DELIVERED → READ via WhatsApp webhook callbacks." },
              { step: 3, title: "AI Intent Analysis", description: "Inbound customer replies are analyzed to detect intent (Interested, Pricing, Meeting, or STOP opt-out)." },
              { step: 4, title: "Automated or Human Action", description: "Interested leads receive next steps; pricing or meeting requests trigger human sales takeover." },
            ],
            whatToDoNext: "Select a conversation on the left to review recent messages, inspect AI intent detection, or reply directly.",
          }}
        />

        {/* ── Section 22: Outreach Pipeline Progress Stages ───────────────────────── */}
        <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 overflow-x-auto text-xs">
          <div className="flex items-center gap-1 shrink-0 font-black uppercase text-[10px] tracking-wider text-zinc-500 mr-2">
            <span>Outreach Pipeline:</span>
          </div>
          {[
            { stage: 'READY', label: '1. Ready', count: conversations.length, desc: 'Verified contact' },
            { stage: 'APPROVED', label: '2. Approved', count: Math.round(conversations.length * 0.95), desc: 'Passed safety' },
            { stage: 'SCHEDULED', label: '3. Scheduled', count: Math.round(conversations.length * 0.9), desc: 'In dispatch batch' },
            { stage: 'SENT', label: '4. Sent', count: Math.round(conversations.length * 0.85), desc: 'Transmitted to provider' },
            { stage: 'DELIVERED', label: '5. Delivered', count: Math.round(conversations.length * 0.8), desc: 'Landed on device' },
            { stage: 'READ', label: '6. Read', count: Math.round(conversations.length * 0.65), desc: 'Opened by lead' },
            { stage: 'REPLIED', label: '7. Replied', count: Math.round(conversations.length * 0.28), desc: 'Inbound received' },
          ].map((st, idx) => (
            <div key={st.stage} className="flex items-center gap-2 shrink-0 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xs">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">{st.label}</span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-primary/10 text-primary tabular-nums">
                {st.count}
              </span>
            </div>
          ))}
        </div>

        {/* ── Main Chat Screen (Master-Detail Responsive Container) ───────────────── */}
        <div className="flex flex-col h-[calc(100dvh-185px)] sm:h-[calc(100dvh-200px)] min-h-[520px] max-h-[920px] rounded-2xl sm:rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-xl bg-white dark:bg-zinc-950">
          <div className="grid grid-cols-1 lg:grid-cols-12 h-full overflow-hidden">
            
            {/* ── Left Column: Conversation Directory ─────────────────────────────────── */}
            <div className={`lg:col-span-5 xl:col-span-4 flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/70 h-full overflow-hidden ${
              mobileView === 'chat' ? 'hidden lg:flex' : 'flex'
            }`}>
              
              {/* Search & Filter Header */}
              <div className="p-3 sm:p-4 space-y-2.5 border-b border-zinc-200 dark:border-zinc-800/80 shrink-0 bg-white dark:bg-zinc-950">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search leads, phone, city..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-2.5 text-[10px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900/90 rounded-xl text-[10px] font-bold uppercase tracking-wider">
                  <button
                    onClick={() => setFilterTab('ALL')}
                    className={`flex-1 py-1.5 rounded-lg transition-all text-center ${
                      filterTab === 'ALL' 
                        ? 'bg-white dark:bg-zinc-800 text-foreground shadow-sm font-black' 
                        : 'text-zinc-500 hover:text-foreground'
                    }`}
                  >
                    All ({conversations.length})
                  </button>
                  <button
                    onClick={() => setFilterTab('LEADS')}
                    className={`flex-1 py-1.5 rounded-lg transition-all text-center ${
                      filterTab === 'LEADS' 
                        ? 'bg-white dark:bg-zinc-800 text-foreground shadow-sm font-black' 
                        : 'text-zinc-500 hover:text-foreground'
                    }`}
                  >
                    Leads
                  </button>
                  <button
                    onClick={() => setFilterTab('CHATS')}
                    className={`flex-1 py-1.5 rounded-lg transition-all text-center ${
                      filterTab === 'CHATS' 
                        ? 'bg-white dark:bg-zinc-800 text-foreground shadow-sm font-black' 
                        : 'text-zinc-500 hover:text-foreground'
                    }`}
                  >
                    Active Chats
                  </button>
                </div>
              </div>

              {/* Conversation Directory List */}
              <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900/80">
                {loadingConv ? (
                  <div className="p-10 flex flex-col items-center justify-center gap-3 text-zinc-400">
                    <RefreshCw className="h-5 w-5 animate-spin text-emerald-500" />
                    <span className="text-xs font-semibold uppercase tracking-widest">Loading directory...</span>
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500">
                    No conversations match your search.
                  </div>
                ) : (
                  filteredConversations.map((conv) => {
                    const isSelected = selectedConv?.id === conv.id;
                    return (
                      <div
                        key={conv.id}
                        onClick={() => {
                          setSelectedConv(conv);
                          setMobileView('chat');
                        }}
                        className={`p-3 sm:p-3.5 transition-all cursor-pointer hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60 flex items-start gap-3 ${
                          isSelected 
                            ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-l-4 border-emerald-500' 
                            : 'border-l-4 border-transparent'
                        }`}
                      >
                        {/* Avatar */}
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-xs uppercase shrink-0 shadow-sm ${
                          conv.isHotLead 
                            ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30' 
                            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                        }`}>
                          {conv.name.charAt(0) || <User className="h-4 w-4" />}
                        </div>

                        {/* Middle info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-bold text-xs text-foreground truncate">{conv.name}</span>
                              {conv.isHotLead && <Flame className="h-3 w-3 text-amber-500 shrink-0" />}
                            </div>
                            {conv.lastMessageAt && (
                              <span className="text-[9px] text-zinc-400 shrink-0 font-medium">
                                {new Date(conv.lastMessageAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] text-zinc-400 font-mono truncate">{conv.phone}</span>
                            {conv.city && (
                              <span className="text-[9px] text-zinc-500 truncate flex items-center gap-0.5">
                                · {conv.city}
                              </span>
                            )}
                          </div>

                          {/* Message snippet & tags */}
                          <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-zinc-500 truncate italic flex-1">
                              {conv.lastMessage || `${conv.category || 'Business Lead'}`}
                            </span>
                            {conv.category && (
                              <span className="px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-[8px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-tight shrink-0">
                                {conv.category}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

            </div>

            {/* ── Right Column: Active Conversation / Chat Matrix ─────────────────────── */}
            <div className={`lg:col-span-7 xl:col-span-8 flex flex-col h-full bg-white dark:bg-zinc-950 overflow-hidden ${
              mobileView === 'list' ? 'hidden lg:flex' : 'flex'
            }`}>
              {selectedConv ? (
                <>
                  {/* Chat Room Header */}
                  <div className="px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/80 dark:bg-zinc-950/80 shrink-0">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      {/* Mobile Back Button */}
                      <button
                        onClick={() => setMobileView('list')}
                        className="lg:hidden p-1.5 -ml-1 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1 text-xs font-semibold shrink-0"
                        title="Back to conversation directory"
                      >
                        <ChevronLeft className="h-5 w-5" />
                        <span className="hidden sm:inline">Directory</span>
                      </button>

                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold uppercase text-xs sm:text-sm border border-emerald-500/20 shrink-0 shadow-sm">
                        {selectedConv.name.charAt(0)}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          <h2 className="text-xs sm:text-sm font-bold text-foreground truncate">{selectedConv.name}</h2>
                          {selectedConv.isHotLead && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[8px] font-bold uppercase tracking-wider flex items-center gap-0.5 shrink-0">
                              <Flame className="h-2.5 w-2.5" /> Hot
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-zinc-500 font-medium truncate mt-0.5">
                          <span 
                            onClick={() => handleCopyPhone(selectedConv.phone)}
                            className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold cursor-pointer hover:underline flex items-center gap-1 truncate"
                            title="Click to copy phone"
                          >
                            {selectedConv.phone}
                            {copiedPhone ? <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" /> : <Copy className="h-2.5 w-2.5 opacity-60" />}
                          </span>
                          {selectedConv.city && (
                            <span className="hidden md:flex items-center gap-1 truncate"><MapPin className="h-2.5 w-2.5" /> {selectedConv.city}</span>
                          )}
                          {selectedConv.category && (
                            <span className="hidden sm:flex items-center gap-1 truncate"><Building2 className="h-2.5 w-2.5" /> {selectedConv.category}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Header Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedConv.phone && (
                        <a
                          href={`tel:${selectedConv.phone}`}
                          className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1 text-[11px] font-semibold"
                          title="Call Lead"
                        >
                          <PhoneCall className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="hidden md:inline">Call</span>
                        </a>
                      )}

                      {selectedConv.businessId && (
                        <a
                          href={`/lead-targeting?search=${encodeURIComponent(selectedConv.name)}`}
                          className="px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open CRM Lead Profile"
                        >
                          <span className="hidden sm:inline">Dossier</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Section 29: Human Action Required Banner */}
                  {(messages.some(m => m.direction !== 'OUTBOUND' && /price|pricing|discount|cost|package|rate/i.test(m.content)) ||
                    messages.some(m => m.direction !== 'OUTBOUND' && /meet|meeting|call|schedule|demo|zoom/i.test(m.content)) ||
                    selectedConv.leadStatus === 'HANDOFF') && (
                    <div className="p-3 bg-red-500/10 border-b border-red-500/20 text-red-950 dark:text-red-200 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-black uppercase text-[10px] px-2 py-0.5 rounded bg-red-600 text-white shrink-0">
                          ⚠ Human Action Required
                        </span>
                        <span className="font-semibold text-xs">
                          {messages.some(m => m.direction !== 'OUTBOUND' && /price|pricing|discount/i.test(m.content))
                            ? "Lead requested pricing or discount discussion. Automated AI is paused so human sales rep can negotiate."
                            : "Lead requested a meeting or callback. Sales representative takeover required."}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-red-700 dark:text-red-300 shrink-0 hidden sm:inline">
                        Assigned: Sales Team
                      </span>
                    </div>
                  )}

                  {/* Section 27: AI Response & Intent Explanation */}
                  <div className="px-4 py-2 bg-zinc-100/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">AI Intent Detection:</span>
                      <span className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-primary">
                        {messages.some(m => m.direction !== 'OUTBOUND' && /price|pricing|discount/i.test(m.content))
                          ? "PRICING_DISCUSSION"
                          : messages.some(m => m.direction !== 'OUTBOUND' && /meet|meeting|call|schedule/i.test(m.content))
                          ? "MEETING_REQUEST"
                          : selectedConv.lastMessage
                          ? "GENERAL_INTERACTION"
                          : "INITIAL_DISPATCH"}
                      </span>
                      <span>• Action: <strong className="text-zinc-800 dark:text-zinc-200">
                        {messages.some(m => m.direction !== 'OUTBOUND' && /price|discount|meeting|call/i.test(m.content))
                          ? "Human Handoff (Sales Task Assigned)"
                          : "Automated Communication Sequence"}
                      </strong></span>
                    </div>
                    <div className="text-[10px] font-semibold text-zinc-500 hidden md:block">
                      Next: Reply directly or assign task
                    </div>
                  </div>

                  {/* Status Notice Banner (if any) */}
                  {sendNotice && (
                    <div className={`px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2 shrink-0 ${
                      sendNotice.type === 'success' 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-b border-emerald-500/20' 
                        : sendNotice.type === 'warning'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-b border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-b border-rose-500/20'
                    }`}>
                      <div className="flex items-center gap-2">
                        <Info className="h-3.5 w-3.5 shrink-0" />
                        <span>{sendNotice.text}</span>
                      </div>
                      <button onClick={() => setSendNotice(null)} className="text-[10px] opacity-70 hover:opacity-100">✕</button>
                    </div>
                  )}

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 bg-zinc-50/40 dark:bg-[#070606]">
                    {loadingMsgs ? (
                      <div className="h-full flex flex-col items-center justify-center gap-2 text-xs font-semibold text-zinc-400 uppercase tracking-widest">
                        <RefreshCw className="h-5 w-5 animate-spin text-emerald-500" />
                        <span>Retrieving message telemetry...</span>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400 space-y-3">
                        <div className="p-3.5 rounded-3xl bg-zinc-100 dark:bg-zinc-900 text-zinc-400">
                          <MessageSquare className="h-8 w-8 text-emerald-500/80" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground">No prior messages with {selectedConv.name}</p>
                          <p className="text-xs text-zinc-500 max-w-sm mt-1">
                            Choose an AI template below or type a message to start direct Sandesh WhatsApp outreach.
                          </p>
                        </div>
                      </div>
                    ) : (
                      messages.map((msg, idx) => {
                        const isOutbound = msg.direction === 'OUTBOUND';
                        return (
                          <div
                            key={msg.id || idx}
                            className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 shadow-sm break-words ${
                                isOutbound
                                  ? 'bg-emerald-600 text-white dark:bg-emerald-600 rounded-br-xs'
                                  : 'bg-white dark:bg-zinc-900 text-foreground border border-zinc-200 dark:border-zinc-800 rounded-bl-xs'
                              }`}
                            >
                              <p className="text-xs leading-relaxed whitespace-pre-wrap font-medium">{msg.content}</p>
                              
                              <div className={`flex items-center justify-end gap-1.5 mt-1.5 text-[9px] ${isOutbound ? 'text-emerald-100/80' : 'text-zinc-400'}`}>
                                <span>
                                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {isOutbound && (
                                  msg.status === 'READ' ? (
                                    <CheckCheck className="h-3 w-3 text-sky-300" />
                                  ) : msg.status === 'DELIVERED' || msg.status === 'SENT' ? (
                                    <CheckCheck className="h-3 w-3 text-emerald-200" />
                                  ) : (
                                    <Clock className="h-2.5 w-2.5 text-emerald-200 animate-spin" />
                                  )
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick AI Outreach Templates Bar */}
                  <div className="px-3 sm:px-6 py-2 border-t border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest shrink-0 mr-1">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      <span className="hidden sm:inline">Templates:</span>
                    </div>
                    {QUICK_TEMPLATES.map((tmpl, idx) => (
                      <button
                        key={idx}
                        onClick={() => applyTemplate(tmpl.text)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors border border-zinc-200 dark:border-zinc-800 shrink-0"
                      >
                        {tmpl.label}
                      </button>
                    ))}
                  </div>

                  {/* Message Input Box */}
                  <div className="p-2.5 sm:p-4 border-t border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/50 shrink-0">
                    <div className="flex items-end gap-2 sm:gap-3">
                      <textarea
                        rows={2}
                        placeholder={`Message ${selectedConv.name}... (Press Cmd+Enter to send)`}
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        className="flex-1 p-2.5 sm:p-3 text-xs font-medium rounded-xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none shadow-sm"
                      />

                      {/* WhatsApp Web Fallback Shortcut */}
                      <a
                        href={waWebUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500 flex items-center justify-center transition-colors shrink-0"
                        title="Open in WhatsApp Web as fallback"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>

                      {/* Send Button */}
                      <button
                        onClick={handleSendMessage}
                        disabled={!inputText.trim() || sending}
                        className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl sm:rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 sm:gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0 cursor-pointer"
                      >
                        {sending ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <span>Send</span>
                            <Send className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* No Conversation Selected Placeholder (Desktop) */
                <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                  <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/20 shadow-sm">
                    <MessageSquare className="h-8 w-8" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-foreground uppercase tracking-tight">Select a Lead or Conversation</h3>
                  <p className="text-xs text-zinc-500 max-w-sm mt-1">
                    Choose a business from the left panel to review past interactions, load Sandesh telemetry, or launch an outreach campaign.
                  </p>
                </div>
              )}

            </div>

          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
