"use client";

import { useState, useEffect } from "react";

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const DEMO_CREDENTIALS = { email: "demo@citycare.in", password: "demo1234" };

const MOCK_APPOINTMENTS = [
  { id: 1, patient: "Priya Sharma", phone: "+91 98201 44321", doctor: "Dr. Mehta", time: "10:00 AM", date: "Today", status: "confirmed", type: "General" },
  { id: 2, patient: "Rajan Kulkarni", phone: "+91 97650 32100", doctor: "Dr. Desai", time: "10:30 AM", date: "Today", status: "pending", type: "Dental" },
  { id: 3, patient: "Sunita Joshi", phone: "+91 99120 87654", doctor: "Dr. Mehta", time: "11:00 AM", date: "Today", status: "confirmed", type: "General" },
  { id: 4, patient: "Amit Pawar", phone: "+91 95610 11223", doctor: "Dr. Rao", time: "11:30 AM", date: "Today", status: "no-show", type: "Eye" },
  { id: 5, patient: "Kavita Nair", phone: "+91 98345 67890", doctor: "Dr. Desai", time: "12:00 PM", date: "Today", status: "completed", type: "Dental" },
  { id: 6, patient: "Deepak Patil", phone: "+91 91234 56789", doctor: "Dr. Mehta", time: "02:00 PM", date: "Today", status: "confirmed", type: "General" },
  { id: 7, patient: "Meena Iyer", phone: "+91 93456 78901", doctor: "Dr. Rao", time: "03:00 PM", date: "Tomorrow", status: "pending", type: "Eye" },
  { id: 8, patient: "Sanjay More", phone: "+91 87654 32109", doctor: "Dr. Mehta", time: "09:30 AM", date: "Tomorrow", status: "confirmed", type: "General" },
];

const MOCK_MESSAGES = [
  { id: 1, patient: "Priya Sharma", msg: "What are your timings today?", time: "9:10 AM", replied: true, aiSuggestion: "Our clinic is open 9 AM–7 PM today. Dr. Mehta has slots available at 10 AM and 4 PM.", avatar: "PS" },
  { id: 2, patient: "Rajan Kulkarni", msg: "How much is a dental cleaning?", time: "9:35 AM", replied: false, aiSuggestion: "A dental cleaning with Dr. Desai is ₹800. Includes scaling, polishing and a checkup. Want me to book a slot?", avatar: "RK" },
  { id: 3, patient: "Sunita Joshi", msg: "I want to reschedule my 11 AM appointment", time: "10:02 AM", replied: false, aiSuggestion: "Of course! Dr. Mehta has slots at 2 PM today or 9:30 AM tomorrow. Which works for you?", avatar: "SJ" },
  { id: 4, patient: "Amit Pawar", msg: "Is Dr. Rao available on Saturday?", time: "10:15 AM", replied: true, aiSuggestion: "Dr. Rao is available Saturday 10 AM–1 PM. Want me to book a slot?", avatar: "AP" },
  { id: 5, patient: "Kavita Nair", msg: "Can I get a receipt for today's visit?", time: "11:55 AM", replied: false, aiSuggestion: "I'll send the receipt to your WhatsApp shortly. Your visit with Dr. Desai was billed ₹1,200 today.", avatar: "KN" },
];

const MOCK_REMINDERS = [
  { id: 1, patient: "Deepak Patil", type: "24hr reminder", status: "sent", time: "Yesterday 2:00 PM", msg: "Reminder: Your appointment with Dr. Mehta is tomorrow at 2 PM. Reply CONFIRM or RESCHEDULE." },
  { id: 2, patient: "Priya Sharma", type: "2hr reminder", status: "sent", time: "8:00 AM", msg: "Your appointment with Dr. Mehta is in 2 hours (10 AM). See you soon!" },
  { id: 3, patient: "Meena Iyer", type: "24hr reminder", status: "scheduled", time: "Today 3:00 PM", msg: "Reminder: Your appointment with Dr. Rao is tomorrow at 3 PM. Reply CONFIRM or RESCHEDULE." },
  { id: 4, patient: "Sanjay More", type: "24hr reminder", status: "scheduled", time: "Today 9:30 AM", msg: "Reminder: Your appointment with Dr. Mehta is tomorrow at 9:30 AM. Reply CONFIRM or RESCHEDULE." },
  { id: 5, patient: "Kavita Nair", type: "Review request", status: "sent", time: "12:30 PM", msg: "Thanks for visiting! Could you leave us a quick Google review? It helps other patients find us. [Link]" },
];

const statusColor = {
  confirmed: { bg: "#e6f4ea", color: "#2d6a4f", label: "Confirmed" },
  pending: { bg: "#fff8e1", color: "#7d5a00", label: "Pending" },
  "no-show": { bg: "#fce8e8", color: "#b00020", label: "No-show" },
  completed: { bg: "#e8f0fe", color: "#1a56a4", label: "Completed" },
  sent: { bg: "#e6f4ea", color: "#2d6a4f", label: "Sent" },
  scheduled: { bg: "#fff8e1", color: "#7d5a00", label: "Scheduled" },
};

const TABS = [
  { id: "Dashboard", icon: "📊" },
  { id: "Appointments", icon: "📅" },
  { id: "Inbox", icon: "💬" },
  { id: "Reminders", icon: "🔔" },
  { id: "Booking Page", icon: "🌐" },
];

// ─── STYLES ───────────────────────────────────────────────────────────────────
const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
  input, textarea, button, select { font-family: inherit; }

  .fs-app { background: #f7f8fa; min-height: 100vh; color: #1a1a2e; }

  /* ── AUTH ── */
  .auth-bg {
    min-height: 100vh;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 60%, #0f3460 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  .auth-card {
    background: #fff;
    border-radius: 20px;
    padding: 40px 36px;
    width: 100%;
    max-width: 420px;
    box-shadow: 0 24px 80px rgba(0,0,0,0.35);
  }
  .auth-logo { margin-bottom: 28px; }
  .auth-logo-tag { font-size: 11px; font-weight: 700; letter-spacing: 2.5px; color: #7c7fa6; text-transform: uppercase; margin-bottom: 4px; }
  .auth-logo-name { font-size: 22px; font-weight: 700; color: #1a1a2e; }
  .auth-logo-sub { font-size: 12px; color: "#9ca3af"; margin-top: 2px; }
  .auth-title { font-size: 18px; font-weight: 700; color: #1a1a2e; margin-bottom: 6px; }
  .auth-subtitle { font-size: 13px; color: #6b7280; margin-bottom: 28px; }
  .auth-demo-box {
    background: #eef2ff;
    border: 1px dashed #a5b4fc;
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 24px;
    position: relative;
  }
  .auth-demo-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: #4f46e5;
    background: #e0e7ff;
    padding: 3px 8px;
    border-radius: 20px;
    margin-bottom: 10px;
  }
  .auth-demo-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .auth-demo-key { font-size: 12px; color: #6b7280; }
  .auth-demo-val { font-size: 12px; font-weight: 600; color: #1a1a2e; font-family: monospace; }
  .auth-autofill-btn {
    width: 100%;
    margin-top: 10px;
    padding: 7px;
    border-radius: 8px;
    border: none;
    background: #4f46e5;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
  }
  .auth-autofill-btn:hover { background: #4338ca; }
  .auth-field { margin-bottom: 16px; }
  .auth-field label { display: block; font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
  .auth-field input {
    width: 100%;
    padding: 11px 14px;
    border-radius: 10px;
    border: 1px solid #e5e7eb;
    font-size: 14px;
    color: #1a1a2e !important;
    background: #f9fafb !important;
    transition: border-color 0.15s, box-shadow 0.15s;
    outline: none;
  }
  .fs-app .auth-field input {
    background-color: #f9fafb !important;
    color: #1a1a2e !important;
  }
  .auth-field input:focus { border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79,70,229,0.12); background: #fff; }
  .auth-error { background: #fff1f2; border: 1px solid #fca5a5; border-radius: 8px; padding: 10px 14px; font-size: 12px; color: #b00020; margin-bottom: 14px; }
  .auth-submit {
    width: 100%;
    padding: 13px;
    border-radius: 10px;
    border: none;
    background: #1a1a2e;
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s;
  }
  .auth-submit:hover { background: #2d2d5e; }
  .auth-submit:disabled { background: #9ca3af; cursor: not-allowed; }
  .auth-footer { font-size: 11px; color: #9ca3af; text-align: center; margin-top: 20px; }

  /* ── LAYOUT ── */
  .app-shell { display: flex; min-height: 100vh; }
  .sidebar {
    width: 220px;
    background: #1a1a2e;
    display: flex;
    flex-direction: column;
    padding: 0 0 24px 0;
    flex-shrink: 0;
    position: fixed;
    top: 0; left: 0; bottom: 0;
    z-index: 200;
    transition: transform 0.25s ease;
  }
  .sidebar-logo { padding: 24px 20px 16px; }
  .sidebar-tag { font-size: 11px; font-weight: 700; letter-spacing: 2px; color: #7c7fa6; text-transform: uppercase; margin-bottom: 3px; }
  .sidebar-name { font-size: 16px; font-weight: 700; color: #fff; }
  .sidebar-clinic { font-size: 11px; color: #5d60a0; margin-top: 2px; }
  .sidebar-nav { flex: 1; padding: 8px 12px; overflow-y: auto; }
  .nav-btn {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    font-size: 13px;
    background: transparent;
    color: #8890c4;
    margin-bottom: 2px;
    text-align: left;
    font-weight: 400;
    transition: background 0.15s, color 0.15s;
  }
  .nav-btn.active { background: rgba(255,255,255,0.1); color: #fff; font-weight: 600; }
  .nav-btn:hover:not(.active) { background: rgba(255,255,255,0.05); color: #c0c4e8; }
  .nav-badge { margin-left: auto; background: #e8445a; color: #fff; border-radius: 10px; padding: 1px 7px; font-size: 11px; font-weight: 700; }
  .sidebar-bot { margin: 0 16px; background: rgba(255,255,255,0.06); border-radius: 10px; padding: 12px 14px; }
  .bot-label { font-size: 11px; color: #5d60a0; margin-bottom: 4px; }
  .bot-status { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #4ade80; font-weight: 600; }
  .bot-dot { width: 7px; height: 7px; background: #4ade80; border-radius: 50%; animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
  .sidebar-logout { padding: 16px 20px 0; }
  .logout-btn {
    display: flex; align-items: center; gap: 8px;
    background: none; border: none; cursor: pointer;
    color: #5d60a0; font-size: 12px; padding: 0;
    transition: color 0.15s;
  }
  .logout-btn:hover { color: #8890c4; }

  /* ── MOBILE TOPBAR ── */
  .topbar {
    display: none;
    background: #1a1a2e;
    padding: 14px 16px;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 300;
  }
  .topbar-logo { font-size: 15px; font-weight: 700; color: #fff; }
  .topbar-logo span { font-size: 11px; font-weight: 400; color: #5d60a0; display: block; }
  .hamburger {
    background: rgba(255,255,255,0.08);
    border: none;
    border-radius: 8px;
    color: #fff;
    font-size: 20px;
    width: 38px; height: 38px;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer;
  }

  /* ── SIDEBAR OVERLAY ── */
  .sidebar-overlay {
    display: none;
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.5);
    z-index: 190;
  }
  .sidebar-overlay.open { display: block; }

  /* ── MAIN ── */
  .main-content {
    flex: 1;
    margin-left: 220px;
    min-height: 100vh;
    overflow-x: hidden;
  }

  /* ── TOASTS ── */
  .toast-container { position: fixed; top: 16px; right: 16px; z-index: 999; display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
  .toast { background: #1a1a2e; color: #fff; padding: 10px 18px; border-radius: 10px; font-size: 13px; font-weight: 500; box-shadow: 0 4px 16px rgba(0,0,0,0.22); animation: slideIn 0.2s ease; }
  @keyframes slideIn { from { transform: translateX(30px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }

  /* ── TABS CONTENT ── */
  .tab-content { padding: 28px 32px; }
  .tab-header { margin-bottom: 24px; }
  .tab-title { font-size: 20px; font-weight: 700; color: #1a1a2e; margin-bottom: 4px; }
  .tab-sub { font-size: 13px; color: #6b7280; }

  /* ── STAT CARDS ── */
  .stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
  .stat-card { background: #fff; border-radius: 14px; padding: 18px; border: 1px solid #e5e7eb; }
  .stat-icon { font-size: 20px; margin-bottom: 8px; }
  .stat-value { font-size: 24px; font-weight: 700; }
  .stat-label { font-size: 12px; color: #6b7280; margin-top: 4px; }
  .stat-sub { font-size: 11px; font-weight: 600; margin-top: 2px; }

  /* ── DASHBOARD GRID ── */
  .dash-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .dash-card { background: #fff; border-radius: 14px; border: 1px solid #e5e7eb; padding: 22px; }
  .dash-card-title { font-weight: 700; font-size: 14px; color: #1a1a2e; margin-bottom: 16px; }
  .schedule-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #f3f4f6; }
  .schedule-time { font-size: 12px; color: #9ca3af; width: 56px; flex-shrink: 0; }
  .schedule-patient { font-size: 13px; font-weight: 600; color: #1a1a2e; }
  .schedule-meta { font-size: 11px; color: #9ca3af; margin-top: 1px; }
  .status-chip { font-size: 11px; font-weight: 600; border-radius: 6px; padding: 3px 8px; white-space: nowrap; }
  .link-btn { background: none; border: none; cursor: pointer; font-size: 12px; color: #4f46e5; font-weight: 600; margin-top: 12px; padding: 0; }

  /* ── APPOINTMENTS TABLE ── */
  .appt-filters { display: flex; gap: 8px; flex-wrap: wrap; }
  .filter-btn { padding: 6px 13px; border-radius: 8px; border: 1px solid #e5e7eb; font-size: 12px; cursor: pointer; font-weight: 500; background: #fff; color: #6b7280; transition: all 0.15s; white-space: nowrap; }
  .filter-btn.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }
  .table-wrap { background: #fff; border-radius: 14px; border: 1px solid #e5e7eb; overflow: hidden; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  thead tr { background: #f9fafb; }
  th { padding: 12px 14px; font-size: 12px; font-weight: 600; color: #6b7280; text-align: left; border-bottom: 1px solid #e5e7eb; white-space: nowrap; }
  td { padding: 13px 14px; font-size: 13px; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
  .action-row { display: flex; gap: 6px; }
  .action-btn { font-size: 11px; padding: 4px 9px; border-radius: 6px; border: 1px solid; cursor: pointer; background: #fff; font-weight: 600; transition: all 0.15s; white-space: nowrap; }

  /* ── INBOX ── */
  .msg-card { background: #fff; border-radius: 14px; padding: 18px; margin-bottom: 14px; }
  .msg-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .avatar { width: 38px; height: 38px; border-radius: 50%; background: #eef2ff; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #4f46e5; flex-shrink: 0; }
  .msg-bubble { background: #f9fafb; border-radius: 10px; padding: 10px 14px; font-size: 13px; color: #374151; margin-bottom: 12px; }
  .ai-label { font-size: 11px; font-weight: 600; color: #4f46e5; margin-bottom: 6px; }
  .ai-bubble { background: #eef2ff; border-radius: 10px; padding: 10px 14px; font-size: 13px; color: #3730a3; margin-bottom: 12px; }
  .reply-textarea { width: 100%; min-height: 80px; border-radius: 10px; border: 1px solid #e5e7eb; padding: 10px; font-size: 13px; resize: vertical; outline: none; }
  .reply-textarea:focus { border-color: #4f46e5; }
  .reply-actions { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
  .btn-primary { padding: 8px 16px; border-radius: 8px; background: #4f46e5; color: #fff; border: none; font-size: 13px; font-weight: 600; cursor: pointer; }
  .btn-secondary { padding: 8px 14px; border-radius: 8px; background: #f3f4f6; color: #374151; border: none; font-size: 13px; cursor: pointer; }

  /* ── REMINDERS ── */
  .reminder-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 24px; }
  .reminder-card { background: #fff; border-radius: 12px; border: 1px solid #e5e7eb; padding: 16px 18px; }
  .reminder-item { background: #fff; border-radius: 12px; border: 1px solid #e5e7eb; padding: 16px; margin-bottom: 12px; }
  .reminder-item-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
  .reminder-msg { font-size: 13px; color: #374151; background: #f9fafb; border-radius: 8px; padding: 9px 12px; }

  /* ── BOOKING PAGE ── */
  .browser-chrome { border: 1px solid #e5e7eb; border-radius: 14px; overflow: hidden; }
  .browser-bar { background: #f3f4f6; padding: 10px 14px; display: flex; align-items: center; gap: 8px; }
  .browser-dots { display: flex; gap: 5px; }
  .browser-dot { width: 10px; height: 10px; border-radius: 50%; }
  .browser-url { flex: 1; background: #fff; border-radius: 6px; padding: 4px 12px; font-size: 12px; color: #6b7280; border: 1px solid #e5e7eb; }
  .booking-body { background: #fff; padding: 28px 32px; }
  .step-indicator { display: flex; align-items: center; margin-bottom: 24px; }
  .step-circle { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex-shrink: 0; }
  .step-line { flex: 1; height: 2px; }
  .step-labels { display: flex; justify-content: space-between; font-size: 11px; color: #6b7280; margin-top: -16px; margin-bottom: 22px; }
  .doctor-btn { display: block; width: 100%; padding: 12px 14px; margin-bottom: 8px; border-radius: 10px; border: 2px solid #e5e7eb; background: #fff; color: #1a1a2e; font-size: 13px; cursor: pointer; text-align: left; transition: all 0.15s; }
  .slot-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .slot-btn { padding: 10px 6px; border-radius: 10px; border: 2px solid #e5e7eb; background: #fff; font-size: 12px; cursor: pointer; transition: all 0.15s; }
  .booking-input { display: block; width: 100%; padding: 10px 12px; margin-bottom: 10px; border-radius: 10px; border: 1px solid #e5e7eb; font-size: 13px; outline: none; background: #fff !important; color: #1a1a2e !important; }
  .fs-app input.booking-input { background-color: #ffffff !important; color: #1a1a2e !important; }
  .booking-input:focus { border-color: #4f46e5; }
  .btn-next { width: 100%; padding: 12px; border-radius: 10px; border: none; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.15s; }

  /* ── MOBILE RESPONSIVE ── */
  @media (max-width: 768px) {
    .topbar { display: flex; }
    .sidebar { transform: translateX(-100%); top: 0; }
    .sidebar.open { transform: translateX(0); }
    .main-content { margin-left: 0; }
    .tab-content { padding: 20px 16px; }
    .stat-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .stat-value { font-size: 20px; }
    .dash-grid { grid-template-columns: 1fr; }
    .appt-filters { gap: 6px; }
    .filter-btn { padding: 5px 10px; font-size: 11px; }
    .reminder-stats { grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .reminder-card { padding: 12px; }
    .booking-body { padding: 20px 16px; }
    .slot-grid { grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .toast-container { top: 60px; right: 12px; left: 12px; }
    .toast { font-size: 12px; }
  }

  @media (max-width: 480px) {
    .stat-grid { grid-template-columns: repeat(2, 1fr); }
    .reminder-stats { grid-template-columns: 1fr; }
    .slot-grid { grid-template-columns: repeat(2, 1fr); }
    .auth-card { padding: 28px 20px; }
    .step-labels span { font-size: 9px; }
  }
`;

// ─── AUTH PAGE ────────────────────────────────────────────────────────────────
function AuthPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function autofill() {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setError("");
  }

  function handleLogin() {
    setError("");
    if (!email || !password) { setError("Please enter email and password."); return; }
    setLoading(true);
    setTimeout(() => {
      if (email === DEMO_CREDENTIALS.email && password === DEMO_CREDENTIALS.password) {
        onLogin();
      } else {
        setError("Incorrect credentials. Use the demo credentials above.");
        setLoading(false);
      }
    }, 700);
  }

  return (
    <div className="auth-bg">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-tag">FlowStack</div>
          <div className="auth-logo-name">Clinic OS</div>
          <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>Automation Software for Clinics</div>
        </div>

        <div className="auth-title">Welcome back 👋</div>
        <div className="auth-subtitle">Sign in to access City Care Clinic's dashboard</div>

        {/* Demo Credentials Box */}
        <div className="auth-demo-box">
          <div className="auth-demo-label">✨ Demo Credentials</div>
          <div className="auth-demo-row">
            <span className="auth-demo-key">Email</span>
            <span className="auth-demo-val">{DEMO_CREDENTIALS.email}</span>
          </div>
          <div className="auth-demo-row">
            <span className="auth-demo-key">Password</span>
            <span className="auth-demo-val">{DEMO_CREDENTIALS.password}</span>
          </div>
          <button className="auth-autofill-btn" onClick={autofill}>
            ↙ Auto-fill credentials
          </button>
        </div>

        {error && <div className="auth-error">⚠ {error}</div>}

        <div className="auth-field">
          <label>Email address</label>
          <input
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
          />
        </div>
        <div className="auth-field">
          <label>Password</label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
          />
        </div>

        <button className="auth-submit" onClick={handleLogin} disabled={loading}>
          {loading ? "Signing in…" : "Sign in →"}
        </button>

        <div className="auth-footer">
          This is a demo. No real data is stored.<br />
          Built with FlowStack Automation · Pune
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function FlowStackClinicOS() {
  const [loggedIn, setLoggedIn] = useState(true);
  const [tab, setTab] = useState("Dashboard");
  const [messages, setMessages] = useState(MOCK_MESSAGES);
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [appointments, setAppointments] = useState(MOCK_APPOINTMENTS);
  const [notifQueue, setNotifQueue] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const todayAppts = appointments.filter(a => a.date === "Today");
  const noShows = todayAppts.filter(a => a.status === "no-show").length;
  const completed = todayAppts.filter(a => a.status === "completed").length;
  const unread = messages.filter(m => !m.replied).length;
  const revenue = completed * 900 + todayAppts.filter(a => a.status === "confirmed").length * 900;

  function notify(msg) {
    const id = Date.now();
    setNotifQueue(q => [...q, { id, msg }]);
    setTimeout(() => setNotifQueue(q => q.filter(n => n.id !== id)), 3500);
  }
  function useAiReply(msgId) {
    const m = messages.find(x => x.id === msgId);
    setReplyText(m.aiSuggestion);
    setReplyingTo(msgId);
  }
  function sendReply(msgId) {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, replied: true } : m));
    setReplyingTo(null); setReplyText("");
    notify("Reply sent via WhatsApp ✓");
  }
  function markStatus(apptId, status) {
    setAppointments(prev => prev.map(a => a.id === apptId ? { ...a, status } : a));
    notify(`Marked as ${status}`);
  }
  function navTo(t) {
    setTab(t);
    setSidebarOpen(false);
  }

  if (!loggedIn) return (
    <div className="fs-app">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <AuthPage onLogin={() => setLoggedIn(true)} />
    </div>
  );

  return (
    <div className="fs-app">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {/* Toasts */}
      <div className="toast-container">
        {notifQueue.map(n => <div key={n.id} className="toast">{n.msg}</div>)}
      </div>

      {/* Mobile topbar */}
      <div className="topbar">
        <div className="topbar-logo">
          FlowStack Clinic OS
          <span>City Care Clinic · Pune</span>
        </div>
        <button className="hamburger" onClick={() => setSidebarOpen(o => !o)}>
          {sidebarOpen ? "✕" : "☰"}
        </button>
      </div>

      {/* Sidebar overlay */}
      <div className={`sidebar-overlay ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />

      <div className="app-shell">
        {/* Sidebar */}
        <div className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="sidebar-logo">
            <div className="sidebar-tag">FlowStack</div>
            <div className="sidebar-name">Clinic OS</div>
            <div className="sidebar-clinic">City Care Clinic · Pune</div>
          </div>
          <div className="sidebar-nav">
            {TABS.map(t => (
              <button key={t.id} className={`nav-btn ${tab === t.id ? "active" : ""}`} onClick={() => navTo(t.id)}>
                <span style={{ fontSize: 16 }}>{t.icon}</span>
                {t.id}
                {t.id === "Inbox" && unread > 0 && <span className="nav-badge">{unread}</span>}
              </button>
            ))}
          </div>
          <div className="sidebar-bot">
            <div className="bot-label">AI Bot Status</div>
            <div className="bot-status"><span className="bot-dot" />Active · 24/7</div>
          </div>
          <div className="sidebar-logout">
            <button className="logout-btn" onClick={() => setLoggedIn(false)}>
              ← Sign out
            </button>
          </div>
        </div>

        {/* Main */}
        <div className="main-content">
          {tab === "Dashboard" && <DashboardTab todayAppts={todayAppts} noShows={noShows} completed={completed} unread={unread} revenue={revenue} setTab={setTab} />}
          {tab === "Appointments" && <AppointmentsTab appointments={appointments} markStatus={markStatus} />}
          {tab === "Inbox" && <InboxTab messages={messages} replyingTo={replyingTo} replyText={replyText} setReplyText={setReplyText} setReplyingTo={setReplyingTo} useAiReply={useAiReply} sendReply={sendReply} />}
          {tab === "Reminders" && <RemindersTab />}
          {tab === "Booking Page" && <BookingPageTab notify={notify} />}
        </div>
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function DashboardTab({ todayAppts, noShows, completed, unread, revenue, setTab }) {
  return (
    <div className="tab-content">
      <div className="tab-header">
        <div className="tab-title">Good morning, Dr. Mehta 👋</div>
        <div style={{ fontSize: 13, color: "#6b7280" }}>Monday, 23 June 2026 · City Care Clinic</div>
      </div>

      <div className="stat-grid">
        {[
          { label: "Today's Appointments", value: todayAppts.length, icon: "📅", accent: "#4f46e5" },
          { label: "No-shows today", value: noShows, icon: "🚫", accent: "#e8445a", sub: noShows > 0 ? `₹${noShows * 900} lost` : "All good!" },
          { label: "Unread messages", value: unread, icon: "💬", accent: "#d97706" },
          { label: "Est. revenue today", value: `₹${revenue.toLocaleString("en-IN")}`, icon: "💰", accent: "#16a34a" },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value" style={{ color: s.accent }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
            {s.sub && <div className="stat-sub" style={{ color: s.accent }}>{s.sub}</div>}
          </div>
        ))}
      </div>

      <div className="dash-grid">
        <div className="dash-card">
          <div className="dash-card-title">Today's schedule</div>
          {todayAppts.slice(0, 5).map(a => (
            <div key={a.id} className="schedule-row">
              <div className="schedule-time">{a.time}</div>
              <div style={{ flex: 1 }}>
                <div className="schedule-patient">{a.patient}</div>
                <div className="schedule-meta">{a.doctor} · {a.type}</div>
              </div>
              <span className="status-chip" style={{ background: statusColor[a.status]?.bg, color: statusColor[a.status]?.color }}>{statusColor[a.status]?.label}</span>
            </div>
          ))}
          <button className="link-btn" onClick={() => setTab("Appointments")}>View all →</button>
        </div>

        <div className="dash-card">
          <div className="dash-card-title">Recent messages</div>
          {MOCK_MESSAGES.slice(0, 4).map(m => (
            <div key={m.id} className="schedule-row">
              <div className="avatar">{m.avatar}</div>
              <div style={{ flex: 1 }}>
                <div className="schedule-patient">{m.patient}</div>
                <div className="schedule-meta" style={{ color: "#6b7280" }}>{m.msg}</div>
              </div>
              {!m.replied && <span style={{ width: 8, height: 8, background: "#e8445a", borderRadius: "50%", display: "inline-block", flexShrink: 0 }} />}
            </div>
          ))}
          <button className="link-btn" onClick={() => setTab("Inbox")}>Open inbox →</button>
        </div>
      </div>
    </div>
  );
}

// ─── APPOINTMENTS ─────────────────────────────────────────────────────────────
function AppointmentsTab({ appointments, markStatus }) {
  const [filter, setFilter] = useState("All");
  const filters = ["All", "Today", "Tomorrow", "confirmed", "pending", "no-show", "completed"];
  const filtered = appointments.filter(a => {
    if (filter === "All") return true;
    if (filter === "Today" || filter === "Tomorrow") return a.date === filter;
    return a.status === filter;
  });

  return (
    <div className="tab-content">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div className="tab-title">Appointments</div>
        <div className="appt-filters">
          {filters.map(f => (
            <button key={f} className={`filter-btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {["Patient", "Phone", "Doctor", "Date & Time", "Type", "Status", "Actions"].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(a => (
              <tr key={a.id}>
                <td style={{ fontWeight: 600, color: "#1a1a2e" }}>{a.patient}</td>
                <td style={{ color: "#6b7280" }}>{a.phone}</td>
                <td style={{ color: "#374151" }}>{a.doctor}</td>
                <td style={{ color: "#374151", whiteSpace: "nowrap" }}>{a.date} · {a.time}</td>
                <td style={{ color: "#6b7280" }}>{a.type}</td>
                <td>
                  <span className="status-chip" style={{ background: statusColor[a.status]?.bg, color: statusColor[a.status]?.color }}>
                    {statusColor[a.status]?.label}
                  </span>
                </td>
                <td>
                  <div className="action-row">
                    {a.status === "confirmed" && <>
                      <button className="action-btn" style={{ borderColor: "#16a34a", color: "#16a34a" }} onClick={() => markStatus(a.id, "completed")}>Done</button>
                      <button className="action-btn" style={{ borderColor: "#e8445a", color: "#e8445a" }} onClick={() => markStatus(a.id, "no-show")}>No-show</button>
                    </>}
                    {a.status === "pending" && (
                      <button className="action-btn" style={{ borderColor: "#4f46e5", color: "#4f46e5" }} onClick={() => markStatus(a.id, "confirmed")}>Confirm</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── INBOX ────────────────────────────────────────────────────────────────────
function InboxTab({ messages, replyingTo, replyText, setReplyText, setReplyingTo, useAiReply, sendReply }) {
  return (
    <div className="tab-content">
      <div className="tab-header">
        <div className="tab-title">Patient Inbox</div>
        <div className="tab-sub">All WhatsApp messages in one place. AI suggests replies instantly.</div>
      </div>
      {messages.map(m => (
        <div key={m.id} className="msg-card" style={{ border: `1px solid ${m.replied ? "#e5e7eb" : "#fca5a5"}` }}>
          <div className="msg-header">
            <div className="avatar">{m.avatar}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#1a1a2e" }}>{m.patient}</div>
              <div style={{ fontSize: 12, color: "#9ca3af" }}>{m.time}</div>
            </div>
            {!m.replied
              ? <span className="status-chip" style={{ background: "#fff1f2", color: "#e8445a" }}>Needs reply</span>
              : <span className="status-chip" style={{ background: "#f0fdf4", color: "#16a34a" }}>Replied ✓</span>}
          </div>
          <div className="msg-bubble">💬 {m.msg}</div>
          {!m.replied && (
            <>
              <div className="ai-label">✨ AI suggested reply:</div>
              <div className="ai-bubble">{m.aiSuggestion}</div>
              {replyingTo === m.id ? (
                <>
                  <textarea className="reply-textarea" value={replyText} onChange={e => setReplyText(e.target.value)} />
                  <div className="reply-actions">
                    <button className="btn-primary" onClick={() => sendReply(m.id)}>Send via WhatsApp</button>
                    <button className="btn-secondary" onClick={() => setReplyingTo(null)}>Cancel</button>
                  </div>
                </>
              ) : (
                <div className="reply-actions">
                  <button className="btn-primary" onClick={() => useAiReply(m.id)}>Use AI reply</button>
                  <button className="btn-secondary" onClick={() => { setReplyingTo(m.id); setReplyText(""); }}>Write manually</button>
                </div>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── REMINDERS ────────────────────────────────────────────────────────────────
function RemindersTab() {
  const reminders = MOCK_REMINDERS;
  return (
    <div className="tab-content">
      <div className="tab-header">
        <div className="tab-title">Automated Reminders</div>
        <div className="tab-sub">WhatsApp reminders sent automatically. No manual work needed.</div>
      </div>
      <div className="reminder-stats">
        {[
          { label: "Sent today", value: reminders.filter(r => r.status === "sent").length, color: "#16a34a" },
          { label: "Scheduled", value: reminders.filter(r => r.status === "scheduled").length, color: "#d97706" },
          { label: "No-shows prevented (est.)", value: 2, color: "#4f46e5" },
        ].map(s => (
          <div key={s.label} className="reminder-card">
            <div style={{ fontSize: 26, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>
      {reminders.map(r => (
        <div key={r.id} className="reminder-item">
          <div className="reminder-item-header">
            <span className="status-chip" style={{ background: statusColor[r.status]?.bg, color: statusColor[r.status]?.color }}>
              {r.status === "sent" ? "✓ Sent" : "⏳ Scheduled"}
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#1a1a2e" }}>{r.patient}</span>
            <span style={{ fontSize: 11, color: "#6b7280" }}>{r.type}</span>
            <span style={{ marginLeft: "auto", fontSize: 11, color: "#9ca3af" }}>{r.time}</span>
          </div>
          <div className="reminder-msg">{r.msg}</div>
        </div>
      ))}
    </div>
  );
}

// ─── BOOKING PAGE ─────────────────────────────────────────────────────────────
function BookingPageTab({ notify }) {
  const [step, setStep] = useState(1);
  const [doctor, setDoctor] = useState("");
  const [slot, setSlot] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", reason: "" });
  const doctors = ["Dr. Mehta (General)", "Dr. Desai (Dental)", "Dr. Rao (Eye)"];
  const slots = ["9:00 AM", "9:30 AM", "10:00 AM", "11:00 AM", "2:00 PM", "3:00 PM", "4:00 PM"];

  function submitBooking() {
    notify(`Appointment booked! WhatsApp confirmation sent to ${form.phone} ✓`);
    setStep(1); setDoctor(""); setSlot(""); setForm({ name: "", phone: "", reason: "" });
  }

  return (
    <div className="tab-content">
      <div className="tab-header">
        <div className="tab-title">Patient Booking Page</div>
        <div className="tab-sub">This is what patients see when they open your booking link.</div>
      </div>
      <div className="browser-chrome">
        <div className="browser-bar">
          <div className="browser-dots">
            {["#f87171","#fbbf24","#4ade80"].map(c => <div key={c} className="browser-dot" style={{ background: c }} />)}
          </div>
          <div className="browser-url">🔒 book.flowstack.in/citycare</div>
        </div>
        <div className="booking-body">
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#1a1a2e" }}>City Care Clinic</div>
            <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>Book your appointment · Get WhatsApp confirmation</div>
          </div>

          <div className="step-indicator">
            {[1,2,3].map((s, i) => (
              <div key={s} style={{ display: "flex", alignItems: "center", flex: i < 2 ? 1 : 0 }}>
                <div className="step-circle" style={{ background: step >= s ? "#4f46e5" : "#e5e7eb", color: step >= s ? "#fff" : "#9ca3af" }}>{s}</div>
                {i < 2 && <div className="step-line" style={{ background: step > s ? "#4f46e5" : "#e5e7eb" }} />}
              </div>
            ))}
          </div>
          <div className="step-labels"><span>Choose doctor</span><span>Pick slot</span><span>Your details</span></div>

          {step === 1 && <>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#1a1a2e" }}>Select doctor</div>
            {doctors.map(d => (
              <button key={d} className="doctor-btn" onClick={() => setDoctor(d)}
                style={{ borderColor: doctor === d ? "#4f46e5" : "#e5e7eb", background: doctor === d ? "#eef2ff" : "#fff", fontWeight: doctor === d ? 600 : 400 }}>
                {d}
              </button>
            ))}
            <button disabled={!doctor} className="btn-next" onClick={() => setStep(2)} style={{ background: doctor ? "#4f46e5" : "#e5e7eb", marginTop: 8 }}>Next →</button>
          </>}

          {step === 2 && <>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#1a1a2e" }}>Pick a time slot</div>
            <div className="slot-grid">
              {slots.map(s => (
                <button key={s} className="slot-btn" onClick={() => setSlot(s)}
                  style={{ borderColor: slot === s ? "#4f46e5" : "#e5e7eb", background: slot === s ? "#eef2ff" : "#fff", fontWeight: slot === s ? 600 : 400 }}>
                  {s}
                </button>
              ))}
            </div>
            <button disabled={!slot} className="btn-next" onClick={() => setStep(3)} style={{ background: slot ? "#4f46e5" : "#e5e7eb" }}>Next →</button>
          </>}

          {step === 3 && <>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#1a1a2e" }}>Your details</div>
            {[["name","Full name","text"],["phone","WhatsApp number","tel"],["reason","Reason for visit","text"]].map(([key, ph, type]) => (
              <input key={key} type={type} placeholder={ph} value={form[key]}
                onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                className="booking-input" />
            ))}
            <button onClick={submitBooking} disabled={!form.name || !form.phone} className="btn-next"
              style={{ background: form.name && form.phone ? "#16a34a" : "#e5e7eb", marginTop: 4 }}>
              Confirm Booking
            </button>
            <div style={{ textAlign: "center", fontSize: 11, color: "#9ca3af", marginTop: 10 }}>You'll get a WhatsApp confirmation instantly.</div>
          </>}
        </div>
      </div>
    </div>
  );
}
