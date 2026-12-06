import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/*
 * ShieldSense chat store.
 * One shared store for the ShieldSense page AND the floating assistant, so both always show the same chat.
 * Conversations are saved in this browser, separately for every signed-in account.
 * Chats started as a guest are moved into the account when the person signs in.
 */

export const GREETING_TEXT = "Hi! I'm ShieldSense, the safety assistant of WebShield AI. Paste a link and I'll scan it, or ask me about scams, suspicious messages, or how anything on this website works.";
const NEW_TITLE = 'New chat';
const MAX_CHATS = 40;
const MAX_MSGS = 60;
const KEY = (owner) => `ws:chats:v1:${owner}`;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const readJSON = (store, k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } };
const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const ownerOf = (user) => String(user?.email || user?.id || 'guest').toLowerCase();
const makeTitle = (t) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return !s ? NEW_TITLE : s.length > 48 ? `${s.slice(0, 47)}…` : s; };
const hasUserMsg = (c) => c.messages.some((m) => m.role === 'user');
const strip = ({ reportHtml, animate, ...m }) => m; // eslint-disable-line no-unused-vars

const makeGreeting = () => ({ id: uid(), role: 'assistant', text: GREETING_TEXT, isGreeting: true, ts: Date.now() });
const makeChat = () => { const now = Date.now(); return { id: uid(), title: NEW_TITLE, createdAt: now, updatedAt: now, messages: [makeGreeting()] }; };

function sanitize(raw) {
  return (Array.isArray(raw?.items) ? raw.items : [])
    .filter((c) => c && Array.isArray(c.messages))
    .map((c) => ({
      id: String(c.id || uid()),
      title: String(c.title || NEW_TITLE).slice(0, 80),
      createdAt: Number(c.createdAt) || Date.now(),
      updatedAt: Number(c.updatedAt) || Date.now(),
      messages: c.messages
        .filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({ ...m, id: m.id || uid() }))
    }))
    .filter((c) => c.messages.length);
}

/* ---------------- store ---------------- */
let state = {
  owner: null, items: [], activeId: null, pending: {}, mode: null,
  scan: readJSON(typeof sessionStorage === 'undefined' ? { getItem: () => null } : sessionStorage, 'ws:lastScan', null)
};
const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const getSnapshot = () => state;
const emit = () => listeners.forEach((l) => l());

function persist() {
  if (!state.owner) return;
  const keep = [...state.items].sort((a, b) => b.updatedAt - a.updatedAt).filter((c) => hasUserMsg(c) || c.id === state.activeId).slice(0, MAX_CHATS);
  const payload = keep.map((c) => ({ ...c, messages: c.messages.slice(-MAX_MSGS).map(strip) }));
  const write = (list) => localStorage.setItem(KEY(state.owner), JSON.stringify({ activeId: state.activeId, items: list }));
  try { write(payload); } catch { try { write(payload.slice(0, Math.ceil(payload.length / 2))); } catch { /* storage full or blocked */ } }
}

function commit(patch, save = true) {
  state = { ...state, ...patch };
  if (save) persist();
  emit();
}

const activeChat = () => state.items.find((c) => c.id === state.activeId) || state.items[0];
const patchChat = (id, fn) => commit({ items: state.items.map((c) => (c.id === id ? { ...fn(c), updatedAt: Date.now() } : c)) });
const setPending = (id, seq) => { const p = { ...state.pending }; if (seq) p[id] = seq; else delete p[id]; commit({ pending: p }, false); };

export function loadOwner(owner) {
  let items = []; let activeId = null;
  try {
    const raw = readJSON(localStorage, KEY(owner), null);
    items = sanitize(raw);
    activeId = raw?.activeId || null;
    if (owner !== 'guest') { // adopt chats made before signing in
      const guest = sanitize(readJSON(localStorage, KEY('guest'), null)).filter(hasUserMsg);
      if (guest.length) { items = [...guest, ...items]; try { localStorage.removeItem(KEY('guest')); } catch { /* ignore */ } }
    }
    if (!items.length) { // bring over the old per-tab chat, once
      const old = readJSON(sessionStorage, 'ws:chat', null);
      if (Array.isArray(old) && old.some((m) => m?.role === 'user')) {
        items = [{
          ...makeChat(),
          title: makeTitle(old.find((m) => m?.role === 'user')?.text),
          messages: old.filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'assistant')).map((m) => ({ ...m, id: uid(), isGreeting: m.text === GREETING_TEXT }))
        }];
      }
    }
  } catch { /* ignore */ }
  if (!items.length) items = [makeChat()];
  if (!items.some((c) => c.id === activeId)) activeId = [...items].sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
  commit({ owner, items, activeId, pending: {} });
}

let modeRequested = false;
function ensureMode() {
  if (modeRequested || state.mode) return;
  modeRequested = true;
  api('/assistant/status').then((d) => commit({ mode: d.mode }, false)).catch(() => { modeRequested = false; });
}

if (typeof window !== 'undefined') { try { loadOwner('guest'); } catch { /* ignore */ } }

/* ---------------- actions ---------------- */
export function setScan(scan) {
  try { if (scan) sessionStorage.setItem('ws:lastScan', JSON.stringify(scan)); else sessionStorage.removeItem('ws:lastScan'); } catch { /* ignore */ }
  commit({ scan: scan || null }, false);
}

export function newChat() {
  const cur = activeChat();
  if (cur && !hasUserMsg(cur)) return cur.id;
  const c = makeChat();
  commit({ items: [c, ...state.items], activeId: c.id });
  return c.id;
}
export const selectChat = (id) => { if (state.items.some((c) => c.id === id)) commit({ activeId: id }); };
export const renameChat = (id, title) => patchChat(id, (c) => ({ ...c, title: makeTitle(title) }));
export function deleteChat(id) {
  const items = state.items.filter((c) => c.id !== id);
  const pending = { ...state.pending }; delete pending[id];
  if (!items.length) { const c = makeChat(); commit({ items: [c], activeId: c.id, pending }); return; }
  const next = state.activeId === id ? [...items].sort((a, b) => b.updatedAt - a.updatedAt)[0].id : state.activeId;
  commit({ items, activeId: next, pending });
}
export function clearAll() { const c = makeChat(); commit({ items: [c], activeId: c.id, pending: {} }); }

function pickCard(scan) {
  if (!scan || typeof scan !== 'object') return undefined;
  const score = Number(scan.score);
  return {
    url: str(scan.url),
    verdict: str(scan.verdict),
    score: Number.isFinite(score) ? score : null,
    factors: (Array.isArray(scan.factors) ? scan.factors : []).map((f) => str(f?.text ?? f)).filter(Boolean).slice(0, 3)
  };
}

let counter = 0;
export async function sendMessage(text, share) {
  const message = String(text || '').trim().slice(0, 2000);
  const chat = activeChat();
  if (!message || !chat || state.pending[chat.id]) return;
  const chatId = chat.id;
  const history = chat.messages.filter((m) => !m.isGreeting && !m.error && m.text !== GREETING_TEXT).slice(-20).map((m) => ({ role: m.role, text: m.text }));
  patchChat(chatId, (c) => ({
    ...c,
    title: c.title === NEW_TITLE ? makeTitle(message) : c.title,
    messages: [...c.messages, { id: uid(), role: 'user', text: message, ts: Date.now() }]
  }));
  const seq = ++counter;
  setPending(chatId, seq);
  try {
    const prevScan = state.scan;
    const res = await api('/assistant', { method: 'POST', body: { message, history, scan: share ? state.scan : null } });
    if (state.pending[chatId] !== seq) return; // stopped or chat deleted
    let card;
    if (res.scan && share) {
      if (!prevScan || prevScan.url !== res.scan.url) card = pickCard(res.scan); // show a result card only for a newly scanned link
      setScan(res.scan);
    }
    patchChat(chatId, (c) => ({
      ...c,
      messages: [...c.messages, { id: uid(), role: 'assistant', text: str(res.reply) || 'Sorry, I could not answer that. Please try again.', source: str(res.source), reportHtml: typeof res.reportHtml === 'string' ? res.reportHtml : undefined, scanCard: card, animate: true, ts: Date.now() }]
    }));
  } catch (err) {
    if (state.pending[chatId] !== seq) return;
    patchChat(chatId, (c) => ({ ...c, messages: [...c.messages, { id: uid(), role: 'assistant', text: `⚠️ ${err?.message || 'Something went wrong.'}`, error: true, ts: Date.now() }] }));
  } finally {
    if (state.pending[chatId] === seq) setPending(chatId, 0);
  }
}

export function stopActive() {
  const chat = activeChat();
  if (chat && state.pending[chat.id]) setPending(chat.id, 0); // the late reply is ignored
}

export function regenerate(share) {
  const chat = activeChat();
  if (!chat || state.pending[chat.id]) return;
  let idx = -1;
  chat.messages.forEach((m, i) => { if (m.role === 'user') idx = i; });
  if (idx < 0) return;
  const text = chat.messages[idx].text;
  patchChat(chat.id, (c) => ({ ...c, messages: c.messages.slice(0, idx) }));
  sendMessage(text, share);
}

/* ---------------- hook ---------------- */
export default function useChat() {
  const location = useLocation();
  const { settings } = useSettings();
  const auth = useAuth();
  const owner = ownerOf(auth?.user);
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const share = !!settings?.shareScanWithAssistant;

  useLayoutEffect(() => { if (state.owner !== owner) loadOwner(owner); }, [owner]);
  useEffect(() => { ensureMode(); }, []);
  const incoming = location.state?.scan;
  useEffect(() => { if (incoming) setScan(incoming); }, [incoming]);

  return useMemo(() => {
    const active = snap.items.find((c) => c.id === snap.activeId) || snap.items[0];
    return {
      mode: snap.mode,
      scan: snap.scan,
      messages: active?.messages || [makeGreeting()],
      sending: !!(active && snap.pending[active.id]),
      send: (t) => sendMessage(t, share),
      clearScan: () => setScan(null),
      reset: newChat, // kept for the floating assistant
      stop: stopActive,
      regenerate: () => regenerate(share),
      chats: snap.items,
      activeId: active?.id,
      pendingIds: snap.pending,
      newChat, selectChat, renameChat, deleteChat, clearAll
    };
  }, [snap, share]);
}