import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useSettings } from '../context/SettingsContext.jsx';

const GREETING = { role: 'assistant', text: "Hi! I'm ShieldSense, the safety assistant of WebShield AI. Paste a link and I'll scan it, or ask me about scams, suspicious messages, or how anything on this website works." };
const read = (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } };

// Chat state shared by the ShieldSense page and the floating assistant (kept for the browser tab).
export default function useChat() {
  const location = useLocation();
  const { settings } = useSettings();
  const [mode, setMode] = useState(null);
  const [scan, setScan] = useState(() => location.state?.scan || read('ws:lastScan', null));
  const [messages, setMessages] = useState(() => { const m = read('ws:chat', null); return Array.isArray(m) && m.length ? m : [GREETING]; });
  const [sending, setSending] = useState(false);
  const msgRef = useRef(messages);
  msgRef.current = messages;

  useEffect(() => { try { sessionStorage.setItem('ws:chat', JSON.stringify(messages.slice(-40).map(({ reportHtml, ...m }) => m))); } catch { /* ignore */ } }, [messages]);
  useEffect(() => { api('/assistant/status').then((d) => setMode(d.mode)).catch(() => {}); }, []);

  const send = useCallback(async (text) => {
    const message = String(text || '').trim();
    if (!message || sending) return;
    const history = msgRef.current.filter((m) => m !== GREETING && !m.error && m.text !== GREETING.text).map(({ role, text: t }) => ({ role, text: t }));
    setMessages((m) => [...m, { role: 'user', text: message }]);
    setSending(true);
    try {
      const res = await api('/assistant', { method: 'POST', body: { message, history, scan: settings.shareScanWithAssistant ? scan : null } });
      if (res.scan && settings.shareScanWithAssistant) {
        setScan(res.scan);
        try { sessionStorage.setItem('ws:lastScan', JSON.stringify(res.scan)); } catch { /* ignore */ }
      }
      setMessages((m) => [...m, { role: 'assistant', text: res.reply, source: res.source, reportHtml: res.reportHtml }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `⚠️ ${err.message}`, error: true }]);
    } finally { setSending(false); }
  }, [sending, scan, settings.shareScanWithAssistant]);

  const clearScan = () => { try { sessionStorage.removeItem('ws:lastScan'); } catch { /* ignore */ } setScan(null); };
  const reset = () => { setMessages([GREETING]); try { sessionStorage.removeItem('ws:chat'); } catch { /* ignore */ } };
  return { mode, scan, messages, sending, send, clearScan, reset };
}
