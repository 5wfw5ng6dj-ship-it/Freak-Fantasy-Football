// Ersatz für den Supabase-Client im Browser-Test: gleiche Aufrufe, Antworten vom SQL-Testserver.
(() => {
  const API = 'http://localhost:8772';
  const uid = () => localStorage.getItem('fake-uid'), mail = () => localStorage.getItem('fake-mail');
  const post = (p, body) => fetch(API + p, { method: 'POST', body: JSON.stringify({ uid: uid(), ...body }) }).then(r => r.json());
  window.__FFL_SB = {
    auth: {
      getSession: async () => ({ data: { session: uid() ? { user: { id: uid(), email: mail() } } : null } }),
      signInWithOtp: async ({ email }) => { window.__lastOtp = email; return { error: null }; },
      signOut: async () => { localStorage.removeItem('fake-uid'); },
    },
    rpc: (fn, args) => post('/rpc/' + fn, { args }),
    from: table => ({ select: cols => { const f = []; const q = { eq: (k, v) => { f.push([k, v]); return f.length >= 2 ? post('/select', { table, cols, filters: f }) : q; } }; return q; } }),
  };
})();
