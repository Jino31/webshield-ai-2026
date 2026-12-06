import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { getLocalHistory } from './localHistory.js';

// This browser's scans plus (for signed-in users) the scans saved on the server for their account.
export default function useHistory() {
  const [local, setLocal] = useState(getLocalHistory);
  const [server, setServer] = useState([]);
  useEffect(() => {
    api('/history').then((d) => setServer((d.history || []).map((h) => ({ id: h.id, kind: 'url', url: h.url, domain: h.domain, level: h.level, verdict: h.verdict, score: h.score, reason: h.topFactors?.[0] || '', createdAt: h.createdAt, shared: true })))).catch(() => {});
  }, []);
  const refresh = useCallback(() => setLocal(getLocalHistory()), []);
  const rows = useMemo(() => {
    const seen = new Set(local.map((l) => `${l.url}|${l.createdAt?.slice(0, 16)}`));
    return [...local, ...server.filter((s) => !seen.has(`${s.url}|${s.createdAt?.slice(0, 16)}`))].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [local, server]);
  return { rows, local, refresh };
}
