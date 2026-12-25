// Gebaut aus app/src (Zweig app-dev) mit node app/web/build.mjs – nicht von Hand ändern.

// src/pipeline.ts
import { readFileSync as readFileSync3, writeFileSync as writeFileSync3, existsSync as existsSync3, mkdirSync as mkdirSync2, statSync, readdirSync, rmSync } from "node:fs";
import { join as join3, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// src/pyround.ts
function pyRound(x, nd = 0) {
  if (!isFinite(x) || x === 0) return x;
  const neg = x < 0;
  const s = Math.abs(x).toFixed(60);
  const [ip, fp] = s.split(".");
  const keep = fp.slice(0, nd), rest = fp.slice(nd);
  let digits = ip + keep;
  const first = rest.charCodeAt(0) - 48;
  const tail = rest.slice(1);
  const tieExact = first === 5 && /^0*$/.test(tail);
  const up = first > 5 || first === 5 && !tieExact || tieExact && (digits.charCodeAt(digits.length - 1) - 48) % 2 === 1;
  if (up) {
    const arr = digits.split("").map(Number);
    let i = arr.length - 1;
    while (i >= 0) {
      if (arr[i] === 9) {
        arr[i] = 0;
        i--;
      } else {
        arr[i]++;
        break;
      }
    }
    if (i < 0) arr.unshift(1);
    digits = arr.join("");
  }
  const r = Number(digits.slice(0, digits.length - nd) + (nd ? "." + digits.slice(digits.length - nd) : ""));
  return neg ? -r : r;
}
var PySum = class {
  f = 0;
  c = 0;
  add(x) {
    const t = this.f + x;
    if (Math.abs(this.f) >= Math.abs(x)) this.c += this.f - t + x;
    else this.c += x - t + this.f;
    this.f = t;
    return this;
  }
  get value() {
    return this.c && isFinite(this.c) ? this.f + this.c : this.f;
  }
};
var pySum = (xs) => {
  const s = new PySum();
  for (const x of xs) s.add(x);
  return s.value;
};

// src/duels.ts
var GROUP_SLOTS = { DL: ["DL", "DE", "DT", "NT"], LB: ["LB", "ILB", "OLB"], DB: ["DB", "CB", "S", "SS", "FS"] };
function duelCount(rp) {
  const flex = rp.includes("IDP_FLEX");
  return Object.values(GROUP_SLOTS).every((g) => flex || rp.some((s) => g.includes(s))) ? 3 : 1;
}

// src/scoring.ts
var MISS_D = { fgmiss_0_19: 18, fgmiss_20_29: 25, fgmiss_30_39: 35, fgmiss_40_49: 45, fgmiss_50_59: 54.5, fgmiss_60p: 62 };
var BP_CUSTOM = { int: 2, fum_rec: 2, ff: 1, safe: 4, blk_kick: 2, def_td: 6, st_td: 6 };
function customScoring(sc0) {
  const sc = { ...sc0 };
  for (const k of Object.keys(sc)) if (k.startsWith("fgm_") || k.startsWith("fgmiss")) sc[k] = 0;
  Object.assign(sc, { fgm: 3, fgm_yds_over_30: 0.2, fgm_yds: 0 });
  for (const [k, d] of Object.entries(MISS_D)) sc[k] = pyRound(-8 + 0.1 * d, 2);
  Object.assign(sc, { idp_def_td: 6, def_td: 6, st_td: 6, def_st_td: 6, pr_yd: 0.1 });
  return sc;
}
function normProj(s) {
  if (!s || !Object.keys(s).length) return s;
  const o = { ...s };
  if (!("fgm_yds_over_30" in o) && o.fgm) o.fgm_yds_over_30 = 4.5 * (o.fgm_30_39 || 0) + 14.5 * (o.fgm_40_49 || 0) + 24 * (o.fgm_50p || 0);
  if (o.fgmiss_50p && !o.fgmiss_50_59 && !o.fgmiss_60p) o.fgmiss_50_59 = o.fgmiss_50p;
  return o;
}
var IDP_GROUPS = ["DL", "LB", "DB"];
var isIdpKey = (k) => k.startsWith("idp_");
function fdBonus(ov) {
  const v = ov?.all?.rush_fd;
  return v != null && Number.isFinite(v) && v >= 0 && v <= 5 ? v : 0.5;
}
var STOP_KEYS = ["def_forced_punts", "def_4_and_stop"];
var DEF_EXTRA = ["sack", "sack_yd", "int", "int_ret_yd", "fum_rec", "fum_ret_yd", "ff", "safe", "blk_kick", "blk_kick_ret_yd", "fg_ret_yd", "qb_hit", "tkl", "tkl_ast", "tkl_loss", "tkl_solo", "fum_rec_td", "def_td", "st_td"];
var isDefKey = (k) => !STOP_KEYS.includes(k) && (/^(pts_allow|yds_allow|def_|bonus_def_)/.test(k) || DEF_EXTRA.includes(k));
function defWeights(ov) {
  const w = { ...BP_CUSTOM };
  for (const [k, v] of Object.entries(ov?.all || {})) if (isDefKey(k)) {
    if (v) w[k] = v;
    else delete w[k];
  }
  return w;
}
var stopWeights = (ov) => ({ pu: ov?.all?.def_forced_punts ?? 0.5, fd: ov?.all?.def_4_and_stop ?? 1 });
function skillScoring(SCO, ov) {
  const a = ov?.all || {}, FD = fdBonus(ov);
  const SKILL = { ...SCO, fum: a.fum ?? 0, rush_fd: FD, rec_fd: FD, pass_fd: a.pass_fd ?? 0 };
  const QBS = { ...SKILL, pass_sack: a.pass_sack ?? 0, pass_inc: a.pass_inc ?? 0, pass_int: a.pass_int ?? -2 };
  return { SKILL, QBS };
}
function scoringWith(sc0, ov) {
  const all = ov?.all || {}, off = {}, idp = {};
  for (const k in all) (isIdpKey(k) ? idp : off)[k] = all[k];
  const SCO = { ...customScoring({ ...sc0, ...off }), ...off }, SC = { ...SCO, ...idp };
  const SCG = {}, DG = {};
  for (const g of IDP_GROUPS) {
    const o = ov?.[g];
    if (!o || !Object.keys(o).length) continue;
    SCG[g] = { ...SC, ...o };
    DG[g] = {};
    for (const k in o) if (o[k] !== (SC[k] ?? 0)) DG[g][k] = o[k] - (SC[k] ?? 0);
  }
  const extraKeys = Object.keys(all).filter((k) => !/^(fg|xp)/.test(k) && !isDefKey(k) && !STOP_KEYS.includes(k));
  return { SC, SCO, SCG, DG, extraKeys };
}
var pts = (st, sc) => {
  let f = 0, c = 0;
  for (const k in sc) {
    const v = st[k];
    if (!v) continue;
    const x = sc[k] * v;
    if (!x) continue;
    const t = f + x;
    if (Math.abs(f) >= Math.abs(x)) c += f - t + x;
    else c += x - t + f;
    f = t;
  }
  return c && isFinite(c) ? f + c : f;
};
var nk = (n) => (n || "").toLowerCase().replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/, "").replace(/[^a-z]/g, "");
var pyStr = (s) => (s ?? "").trim();
function parseCsv(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(f);
      f = "";
    } else if (c === "\n") {
      row.push(f);
      rows.push(row);
      row = [];
      f = "";
    } else if (c !== "\r") f += c;
  }
  if (f || row.length) {
    row.push(f);
    rows.push(row);
  }
  const h = rows.shift() || [];
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ""])));
}
function nflverseMisses(csvText) {
  const m = /* @__PURE__ */ new Map();
  for (const r of parseCsv(csvText)) {
    if (r.season_type !== "REG" || !pyStr(r.fg_att) || r.fg_att === "0" || r.fg_att === "0.0") continue;
    const ds = [];
    for (const k of ["fg_missed_list", "fg_blocked_list"]) for (const x of (r[k] || "").split(";")) if (x.trim()) ds.push(Math.trunc(parseFloat(x)));
    const tm = r.team === "LA" ? "LAR" : r.team;
    m.set(`${parseInt(r.week)}|${tm}|${nk(r.player_display_name)}`, ds);
  }
  return m;
}
var missRows = (m) => [...m.entries()].map(([k, ds]) => {
  const [w, t, n] = k.split("|");
  return [+w, t, n, ds];
});
var missesFromRows = (rows) => new Map(rows.map(([w, t, n, ds]) => [`${w}|${t}|${n}`, ds]));
var WEEK_IDX = /* @__PURE__ */ new WeakMap();
function weekIndex(m) {
  let ix = WEEK_IDX.get(m);
  if (!ix) {
    ix = /* @__PURE__ */ new Map();
    for (const [k, ds] of m) {
      const [w, t, n] = k.split("|");
      const ww = +w;
      if (!ix.has(ww)) ix.set(ww, []);
      ix.get(ww).push([ww, t, n, ds]);
    }
    WEEK_IDX.set(m, ix);
  }
  return ix;
}
function missExact(nfv, s, w, team, name, sc) {
  const n = s.fgmiss || 0;
  if (!n || !nfv || !nfv.size) return null;
  const key = nk(name);
  let ds = nfv.get(`${w}|${team}|${key}`);
  const byWeek = weekIndex(nfv).get(w) || [];
  if (ds === void 0) {
    const c = byWeek.filter(([, , kk]) => kk === key);
    ds = c.length === 1 ? c[0][3] : void 0;
  }
  if (ds === void 0) {
    const last = key.slice(-6);
    const c = byWeek.filter(([, tt, kk]) => tt === team && kk.endsWith(last));
    ds = c.length === 1 ? c[0][3] : void 0;
  }
  if (ds === void 0 || ds.length !== pyRound(n)) return null;
  const e = new PySum();
  for (const k in sc) if (k.startsWith("fgmiss")) e.add((s[k] || 0) * sc[k]);
  const est = e.value;
  const ex = pyRound(pySum(ds.map((d) => -8 + 0.1 * d)), 2);
  return [ex - est, [["fgmiss", ds.length, ex, ds]]];
}

// src/olpick.ts
function olAutoFrom(season) {
  const s = +season;
  return s > 2026 ? 1 : s === 2026 ? 15 : 99;
}
var OLPOS = /* @__PURE__ */ new Set(["OL", "OT", "OG", "G", "T", "C"]);
function olPositionsFrom(rows, players) {
  const byg = /* @__PURE__ */ new Map(), byn = /* @__PURE__ */ new Map(), byn0 = /* @__PURE__ */ new Map();
  const sorted = rows.map((r, i) => [r, i]).sort((a, b) => (parseInt(a[0].week) || 0) - (parseInt(b[0].week) || 0) || a[1] - b[1]);
  for (const [r] of sorted) {
    const pos = r.depth_chart_position;
    if (r.position !== "OL" || !["T", "G", "C"].includes(pos)) continue;
    const t = r.team === "LA" ? "LAR" : r.team, k = nk(r.full_name);
    if ((r.gsis_id || "").trim()) byg.set(r.gsis_id.trim(), pos);
    byn.set(k + "|" + t, pos);
    byn0.set(k, pos);
  }
  const out = {};
  for (const [sid, p] of Object.entries(players)) {
    if (!p || !OLPOS.has(p.position) || !p.team) continue;
    const k = nk(p.full_name || "");
    const r = byg.get((p.gsis_id || "").trim()) || byn.get(k + "|" + p.team) || byn0.get(k) || { OT: "T", T: "T", OG: "G", G: "G", C: "C" }[p.position];
    if (r) out[sid] = r;
  }
  return out;
}

// src/balance.ts
var REF_LEAGUE = "1389959398931070976";
var ADJ_IDP = ["idp_tkl_solo", "idp_tkl_ast", "idp_tkl_loss", "idp_sack", "idp_qb_hit", "idp_pass_def", "idp_int", "idp_ff", "idp_fum_rec"];
var ADJ_OFF = ["rec", "rec_td", "rush_td", "pass_td"];
var BONUS_IDP = ["bonus_tkl_10p", "bonus_sack_2p", "idp_pass_def_3p"];
var BONUS_OFF = ["bonus_rec_rb", "bonus_rec_te", "bonus_rec_wr", "pass_cmp"];
var TRACK_KEYS = [...ADJ_IDP, ...ADJ_OFF, ...BONUS_IDP, ...BONUS_OFF];

// src/lineup.ts
var ELIG = {
  QB: ["QB"],
  RB: ["RB"],
  WR: ["WR"],
  TE: ["TE"],
  K: ["K"],
  DEF: ["DEF"],
  FLEX: ["RB", "WR", "TE"],
  REC_FLEX: ["WR", "TE"],
  WRRB_FLEX: ["WR", "RB"],
  SUPER_FLEX: ["QB", "RB", "WR", "TE"],
  DL: ["DL", "DE", "DT", "NT"],
  LB: ["LB", "ILB", "OLB"],
  DB: ["DB", "CB", "S", "SS", "FS"],
  IDP_FLEX: ["DL", "DE", "DT", "NT", "LB", "ILB", "OLB", "DB", "CB", "S", "SS", "FS"],
  // Einzelpositionen mancher Ligen
  DE: ["DE"],
  DT: ["DT", "NT"],
  NT: ["NT", "DT"],
  ILB: ["ILB", "LB"],
  OLB: ["OLB", "LB"],
  CB: ["CB"],
  S: ["S", "SS", "FS"],
  SS: ["SS", "S"],
  FS: ["FS", "S"]
};
var slotOk = (slot, p) => {
  if (!p) return false;
  const el = ELIG[slot];
  if (!el) return false;
  return [p.position, ...p.fantasy_positions || []].some((x) => el.includes(x));
};
function validateLineup(starters, slots, roster, players) {
  const err = [];
  if (starters.length !== slots.length) err.push(`Erwartet ${slots.length} Pl\xE4tze, erhalten ${starters.length}`);
  const own = new Set(roster.players || []), seen = /* @__PURE__ */ new Set();
  starters.forEach((pid, i) => {
    if (pid === "0") return;
    const slot = slots[i], p = slot === "DEF" ? { position: "DEF" } : players[pid];
    if (!own.has(pid)) err.push(`${players[pid]?.full_name || pid} ist nicht im Kader`);
    if (seen.has(pid)) err.push(`${players[pid]?.full_name || pid} doppelt aufgestellt`);
    seen.add(pid);
    if (!slotOk(slot, p)) err.push(`${players[pid]?.full_name || pid} passt nicht auf ${slot}`);
  });
  return err;
}
function applyLineups(week, matchups, lineups, slots, rosters, players, log2 = () => {
}) {
  const rmap = new Map(rosters.map((r) => [r.roster_id, r]));
  const base = matchups.map((x) => {
    const r = x && x.starters == null ? rmap.get(x.roster_id) : null;
    return r && r.starters ? { ...x, starters: r.starters, players: x.players ?? r.players } : x;
  });
  const lw = lineups?.[String(week)];
  if (!lw) return base;
  return base.map((x) => {
    const st = lw[String(x.roster_id)];
    if (!st) return x;
    const err = validateLineup(st, slots, x.players ? { players: x.players } : rmap.get(x.roster_id) || {}, players);
    if (err.length) {
      log2(`Aufstellung Woche ${week}, Team ${x.roster_id} ignoriert:`, err.join("; "));
      return x;
    }
    return { ...x, starters: st };
  });
}

// src/weekcache.ts
function hash64(s) {
  let h1 = 3735928559, h2 = 1103547991;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0") + s.length.toString(36);
}

// src/build.ts
var M = { QB: "QB", RB: "RBTE", FB: "RBTE", TE: "RBTE", WR: "WR", K: "K", DL: "DL", DE: "DL", DT: "DL", NT: "DL", LB: "LB", ILB: "LB", OLB: "LB", DB: "DB", CB: "DB", S: "DB", SS: "DB", FS: "DB" };
var OFF = /* @__PURE__ */ new Set(["QB", "RBTE", "WR"]);
var OLPOS2 = /* @__PURE__ */ new Set(["OL", "OT", "OG", "G", "T", "C"]);
var REF = { pm: 0.145, ps: 0.067, tm: 0.089, ts: 0.06, ym: 2.41, ys: 0.94, cs: 0.8 };
var B_ = 0.5;
var S_ = 1.1;
var curve = (z) => 50 + 50 * Math.tanh((z + B_) / S_);
var clampF = (x) => Math.min(1.2, Math.max(0.8, x));
var isAlpha = (s) => /^[A-Za-z]+$/.test(s);
async function buildLeague(src, opt = {}) {
  const log2 = opt.log ?? (() => {
  });
  const now = opt.now ?? /* @__PURE__ */ new Date();
  const [P, L, users, R, state, picksRaw] = await Promise.all(["players", "league", "users", "rosters", "state", "picks"].map((p) => src.json(p)));
  const appData = opt.lineups === void 0 && src.appLineups ? await src.appLineups() : null;
  const LU = opt.lineups ?? appData?.lineups ?? void 0;
  const picksAll = JSON.parse(JSON.stringify(picksRaw || {}));
  for (const [w, v] of Object.entries(appData?.ol || {})) for (const [rid, pk] of Object.entries(v)) if (pk && pk.kind === "team" && pk.team) (picksAll[w] ||= {})[rid] = pk.team;
  const OLA = olAutoFrom(L.season);
  for (const w of Object.keys(picksAll)) if (+w >= OLA) delete picksAll[w];
  if (!L) throw new Error("Liga nicht gefunden \u2013 Liga-ID pr\xFCfen");
  const rp = L.roster_positions.filter((p) => p !== "BN");
  const SC0 = L.scoring_settings;
  const { SC, SCO, SCG, DG, extraKeys } = scoringWith(SC0, opt.scoringOverride);
  const DC = opt.duels || duelCount(L.roster_positions);
  const TRACK = opt.scoringOverride || opt.track || L.league_id !== REF_LEAGUE ? [.../* @__PURE__ */ new Set([...TRACK_KEYS, ...opt.track || [], ...Object.values(opt.scoringOverride || {}).flatMap((o) => Object.keys(o || {}))])] : null;
  let nfv = null;
  nfv = await loadMisses(src, L.season);
  log2("nflverse-Kicker:", nfv ? nfv.size : 0);
  let CURW = 0;
  const DSC = {};
  for (const k in SC) if ((["st_td", "pr_yd", "idp_def_td", "def_st_td"].includes(k) || k.startsWith("idp_") || extraKeys.includes(k)) && SC[k] !== (SC0[k] ?? 0)) DSC[k] = SC[k] - (SC0[k] ?? 0);
  const U = Object.fromEntries(users.map((u) => [u.user_id, u]));
  const BP = defWeights(opt.scoringOverride), STW = stopWeights(opt.scoringOverride);
  const { SKILL, QBS } = skillScoring(SCO, opt.scoringOverride);
  const offpos = (pid) => {
    for (const f of [P[pid].position, ...P[pid].fantasy_positions || []]) if (OFF.has(M[f])) return M[f];
    return void 0;
  };
  const group = (slot, pid) => {
    if (slot === "FLEX" || slot === "REC_FLEX" || slot === "SUPER_FLEX" || slot === "WRRB_FLEX") return offpos(pid);
    if (slot === "IDP_FLEX") return M[P[pid].position];
    return { RB: "RBTE", TE: "RBTE" }[slot] ?? M[slot] ?? slot;
  };
  const teams = R.map((r) => {
    const u = U[r.owner_id];
    return { id: r.roster_id, mgr: u?.display_name || `Team ${r.roster_id}`, name: (u?.metadata || {}).team_name || "", div: r.settings?.division };
  });
  const done = state.season_type !== "regular" ? 99 : state.week - 1;
  const DONE = /* @__PURE__ */ new Set();
  const ACT = {};
  function sideOf(x, st, proj, stopavg = null, slots = null) {
    const pl = [];
    let dfn = null;
    const sl = slots || rp, starters = x.starters || [];
    for (let i = 0; i < Math.min(sl.length, starters.length); i++) {
      const slot = sl[i], pid = starters[i];
      if (pid === "0") continue;
      if (slot === "DEF") {
        dfn = pid;
        continue;
      }
      const pinfo = P[pid] || {};
      const n = pinfo.full_name || pid;
      const pos = pinfo.position || "";
      const fin = proj && DONE.has(pinfo.team);
      if (fin) {
        const e = sideOf({ starters: [pid], players_points: x.players_points || {}, roster_id: x.roster_id, points: 0 }, ACT, false, null, [slot]).p;
        if (e.length) {
          e[0].push("fin");
          pl.push(e[0]);
        }
        continue;
      }
      let s = st[pid] || {};
      if (proj) s = normProj(s);
      let v, gg, mx = null;
      if (slot === "K") {
        v = pts(s, SC);
        gg = "K";
        mx = proj ? null : missExact(nfv, s, CURW, pinfo.team, n, SC);
        if (mx) v += mx[0];
      } else {
        gg = group(slot, pid);
        v = OFF.has(gg) ? pts(s, gg === "QB" ? QBS : SKILL) : proj ? pts(s, SCG[gg] || SC) : (x.players_points[pid] ?? 0) + pts(s, DSC) + (DG[gg] ? pts(s, DG[gg]) : 0);
      }
      const sc = ["DL", "LB", "DB"].includes(gg) ? SCG[gg] || SC : gg === "K" ? SC : gg === "QB" ? QBS : SKILL;
      let sx = [];
      for (const k in sc) {
        const w = sc[k];
        if (w && s[k] && !k.startsWith("pts_allow") && !k.startsWith("yds_allow")) sx.push([k, pyRound(s[k], 2), pyRound(s[k] * w, 2)]);
      }
      if (TRACK) {
        for (const k of TRACK) if (!sc[k] && s[k]) sx.push([k, pyRound(s[k], 2), 0]);
      }
      if (slot === "K" && mx) sx = sx.filter((e) => !e[0].startsWith("fgmiss")).concat(mx[1]);
      if (!proj) {
        const py = s.penalty_yd || 0, pc = s.penalty || 0;
        if (py) {
          sx.push(["penalty_yd", py, pyRound(-0.1 * py, 2)]);
          v += -0.1 * py;
        } else if (pc && gg === "K") {
          sx.push(["penalty_k", pc, pyRound(-0.5 * pc, 2)]);
          v += -0.5 * pc;
        }
      }
      pl.push([n, pos, gg, pyRound(v, 2), slot, proj ? pinfo.injury_status || "" : "", proj ? Object.keys(s).length ? 1 : 0 : 1, sx]);
    }
    let ds = dfn ? st[dfn] || {} : {};
    if (proj && dfn !== null && DONE.has(dfn)) ds = ACT[dfn] || {};
    let pu = 0, fd = 0, orig;
    if (proj && !(dfn !== null && DONE.has(dfn))) {
      const a = (stopavg || {})[dfn] || [0, 0];
      pu = pyRound(a[0], 2);
      fd = pyRound(a[1], 2);
    } else if (proj) {
      pu = ds.def_forced_punts ?? 0;
      fd = ds.def_4_and_stop ?? 0;
    }
    if (proj) {
      const pp = x.players_points || {};
      const t = new PySum();
      for (const pid of x.starters || []) {
        if (pid === "0") continue;
        t.add(DONE.has((P[pid] || {}).team) || pid === dfn && DONE.has(dfn) ? pp[pid] ?? 0 : pts(st[pid] || {}, SC0));
      }
      orig = pyRound(t.value, 2);
    } else {
      pu = ds.def_forced_punts ?? 0;
      fd = ds.def_4_and_stop ?? 0;
      orig = pyRound(x.points, 2);
    }
    const bx = {};
    for (const k in BP) if (ds[k]) bx[k] = pyRound(ds[k], 2);
    let qbt = "";
    for (let i = 0; i < Math.min(sl.length, starters.length); i++) {
      const slot = sl[i], pid = starters[i];
      if (slot === "QB" && pid !== "0") {
        const cur = (P[pid] || {}).team || "";
        const qs = !proj || DONE.has(cur) ? (proj && DONE.has(cur) ? ACT : st)[pid] || {} : {};
        qbt = cur;
        if (qs.pass_att) {
          const cand = Object.entries(st).filter(([k, v]) => k.startsWith("TEAM_") && (v.pass_att ?? 0) >= (qs.pass_att ?? 0) && (v.pass_yd ?? 0) >= (qs.pass_yd ?? 0)).map(([k]) => k.slice(5));
          if (!cand.includes(cur)) {
            const ex = Object.entries(st).filter(([k, v]) => k.startsWith("TEAM_") && v.pass_att === qs.pass_att && v.pass_yd === qs.pass_yd).map(([k]) => k.slice(5));
            if (ex.length === 1) qbt = ex[0];
          }
        }
        break;
      }
    }
    const bps = new PySum();
    for (const k in BP) bps.add(BP[k] * (ds[k] ?? 0));
    const bp = bps.value;
    return { t: x.roster_id, qbt, o: orig, p: pl, def: dfn || "", st: pyRound(STW.pu * pu + STW.fd * fd, 2), pu, fd, bx, bp: pyRound(bp, 2) };
  }
  const SKEY = hash64(JSON.stringify([opt.engine ?? "", SC, SCO, SCG, DG, DSC, rp, TRACK, SKILL, QBS]));
  function weekKey(w, st, m) {
    const ids = /* @__PURE__ */ new Set();
    for (const x of m) for (const p of x.starters || []) if (p !== "0") ids.add(p);
    const pl = [], ss = [];
    for (const p of [...ids].sort()) {
      const q = P[p] || {};
      pl.push([p, q.full_name, q.position, q.fantasy_positions, q.team]);
      ss.push([p, st[p] || null]);
    }
    const tm = Object.keys(st).filter((k) => k.startsWith("TEAM_")).sort().map((k) => [k, st[k].pass_att, st[k].pass_yd]);
    const mm = m.map((x) => [x.roster_id, x.matchup_id, x.starters, x.players_points, x.points]);
    const nf = nfv ? [...nfv.entries()].filter(([k]) => k.startsWith(w + "|")) : null;
    return `w${w}-` + hash64(JSON.stringify([SKEY, w, mm, pl, ss, tm, nf]));
  }
  const pairs = (m) => {
    const g = /* @__PURE__ */ new Map();
    for (const x of m) if (x.matchup_id !== null && x.matchup_id !== void 0) {
      if (!g.has(x.matchup_id)) g.set(x.matchup_id, []);
      g.get(x.matchup_id).push(x);
    }
    return [...g.keys()].sort((a, b) => a - b).map((k) => g.get(k)).filter((v) => v.length === 2);
  };
  const NOPO = L.settings.playoff_week_start === 0;
  const REG = NOPO ? 18 : (L.settings.playoff_week_start ?? 15) - 1;
  const POT = L.settings.playoff_teams ?? 8, NLB = Math.min(8, Math.max(0, (L.total_rosters ?? 0) - POT));
  const RND = Math.max(1, Math.ceil(Math.log2(Math.max(2, POT))), NLB > 1 ? Math.ceil(Math.log2(NLB)) : 0);
  const PRT = L.settings.playoff_round_type ?? 0;
  const NPO = NOPO ? 0 : Math.min(18 - REG, PRT === 2 ? 2 * RND : PRT === 1 ? RND + 1 : RND);
  const weeks = [];
  const stops = {};
  for (let w = 1; w <= Math.min(REG, done); w++) {
    const [st, m0] = await Promise.all([src.json(`stats/w${w}`), src.json(`matchups/w${w}`)]);
    const m = m0 && applyLineups(w, m0, LU, rp, R, P, log2);
    if (st && Array.isArray(m0) && (!m0.some((x) => x.matchup_id != null) || !m0.some((x) => x.points)) && weeks.every((x) => !x.length)) {
      for (const [tm, s] of Object.entries(st)) if (isAlpha(tm) && tm.length <= 3 && s.gp) (stops[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]);
      weeks.push([]);
      continue;
    }
    if (!st || !m || !m.some((x) => x.points)) break;
    for (const [tm, s] of Object.entries(st)) if (isAlpha(tm) && tm.length <= 3 && s.gp) (stops[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]);
    CURW = w;
    const key = opt.weekCache ? weekKey(w, st, m) : "";
    let res = key ? await opt.weekCache.get(key) : null;
    if (!res) {
      res = pairs(m).map((pr) => pr.map((x) => sideOf(x, st, false)));
      if (key) await opt.weekCache.set(key, res);
    }
    weeks.push(res);
  }
  let nxt = null;
  let nw = weeks.length + 1;
  if (weeks.every((x) => !x.length)) {
    for (let w = nw; w <= REG; w++) {
      const mw = await src.json(`matchups/w${w}`);
      if (Array.isArray(mw) && mw.some((x) => x.matchup_id != null)) {
        while (weeks.length < w - 1) weeks.push([]);
        nw = w;
        break;
      }
    }
  }
  const [pj, mn0, SCH0, actNw] = await Promise.all([src.json(`proj/proj_w${nw}`), src.json(`matchups/w${nw}`), src.json("schedule"), src.json(`stats/w${nw}`)]);
  const mn = mn0 && applyLineups(nw, mn0, LU, rp, R, P, log2);
  for (const g of SCH0 || []) if (g.week === nw && g.status === "complete") {
    DONE.add(g.home);
    DONE.add(g.away);
  }
  Object.assign(ACT, actNw || {});
  if (!Object.keys(ACT).length) DONE.clear();
  CURW = nw;
  const avg = {};
  const asof = fmtDT(now);
  for (const [k, v] of Object.entries(stops)) if (v.length) avg[k] = [pySum(v.map((x) => x[0])) / v.length, pySum(v.map((x) => x[1])) / v.length];
  if (pj && mn && nw <= REG) {
    const games = pairs(mn).map((pr) => pr.map((x) => sideOf(x, pj, true, avg)));
    if (games.length) nxt = { week: nw, games, asof, done: [...DONE].sort() };
  }
  if (!nxt && weeks.every((x) => !x.length)) weeks.length = 0;
  const fut = [];
  if (nxt) {
    const _D = new Set(DONE), _A = { ...ACT };
    DONE.clear();
    for (const k of Object.keys(ACT)) delete ACT[k];
    for (let w = nw + 1; w <= REG; w++) {
      const [pjw, mnw0] = await Promise.all([src.json(`proj/proj_w${w}`), src.json(`matchups/w${w}`)]);
      const mnw = mnw0 && applyLineups(w, mnw0, LU, rp, R, P, log2);
      if (!pjw || !mnw) break;
      const gw = pairs(mnw).map((pr) => pr.map((x) => sideOf(x, pjw, true, avg)));
      if (gw.length) fut.push({ week: w, games: gw, asof: nxt.asof, done: [] });
    }
    _D.forEach((t) => DONE.add(t));
    Object.assign(ACT, _A);
  }
  const po = [];
  {
    const _D = new Set(DONE), _A = { ...ACT }, _C = CURW;
    DONE.clear();
    for (const k of Object.keys(ACT)) delete ACT[k];
    for (let w = REG + 1; w <= REG + NPO; w++) {
      const [mw0, stw] = await Promise.all([src.json(`matchups/w${w}`), src.json(`stats/w${w}`)]);
      if (!mw0) break;
      const mw = applyLineups(w, mw0, LU, rp, R, P, log2).slice().sort((a, b) => a.roster_id - b.roster_id);
      const gw = (SCH0 || []).filter((g) => g.week === w), allDone = !gw.length || gw.every((g) => g.status === "complete");
      const played = !!stw && mw.some((x) => x.points) && allDone;
      if (played) {
        CURW = w;
        po.push({ week: w, done: true, sides: mw.map((x) => sideOf(x, stw, false)) });
      } else {
        const pjw = await src.json(`proj/proj_w${w}`);
        if (!pjw) break;
        po.push({ week: w, done: false, sides: mw.map((x) => sideOf(x, pjw, true, avg)) });
      }
    }
    _D.forEach((t) => DONE.add(t));
    Object.assign(ACT, _A);
    CURW = _C;
  }
  const SCH = SCH0 || [];
  async function olweek(w) {
    const st = await src.json(`stats/w${w}`) || {};
    const pen = /* @__PURE__ */ new Map();
    for (const [pid, s] of Object.entries(st)) {
      const p = P[pid];
      if (p && OLPOS2.has(p.position) && p.team && s.penalty_yd) pen.set(p.team, (pen.get(p.team) || 0) + s.penalty_yd);
    }
    const rows = {};
    for (const g of SCH.filter((g2) => g2.week === w)) for (const [t, o] of [[g.home, g.away], [g.away, g.home]]) {
      const a = st["TEAM_" + t], b = st["TEAM_" + o] || {};
      if (!a) continue;
      const sk = a.pass_sack ?? 0, db = (a.pass_att ?? 0) + sk, hit = b.qb_hit ?? 0, ra = a.rush_att ?? 0, tfl = a.rush_tkl_loss ?? 0, ybc = (a.rush_yd ?? 0) - (a.rush_yac ?? 0);
      if (!db || !ra) continue;
      rows[t] = { opp: o, db, sk, hit, ra, tfl, ybc, pen: pen.get(t) || 0, press: (sk + 0.75 * Math.max(0, hit - sk)) / db, tflr: tfl / ra, ybca: ybc / ra };
    }
    const out = {};
    for (const [t, r] of Object.entries(rows)) {
      const zp = -(r.press - REF.pm) / REF.ps;
      const zr = (0.5 * (-(r.tflr - REF.tm) / REF.ts) + 0.5 * ((r.ybca - REF.ym) / REF.ys)) / REF.cs;
      const gp = curve(zp), gr = curve(zr);
      const fp = clampF(pyRound(0.8 + 4e-3 * gp - 1e-3 * r.pen, 2)), fr = clampF(pyRound(0.8 + 4e-3 * gr - 1e-3 * r.pen, 2));
      out[t] = { opp: r.opp, db: r.db, sk: r.sk, hit: r.hit, ra: r.ra, tfl: r.tfl, ybc: r.ybc, pen: r.pen, gp: pyRound(gp, 1), gr: pyRound(gr, 1), fp, fr };
    }
    return out;
  }
  const ol = {};
  for (let w = 1; w <= weeks.length; w++) ol[String(w)] = await olweek(w);
  for (const p of po) if (p.done) ol[String(p.week)] = await olweek(p.week);
  let olproj = null;
  const nxtW = nxt ? nxt.week : po.find((p) => !p.done)?.week;
  if (nxtW != null) {
    const acc = {};
    for (const w of Object.values(ol)) for (const [t, r] of Object.entries(w)) (acc[t] ||= []).push(r);
    olproj = {};
    for (const [t, v] of Object.entries(acc)) {
      const s = (k) => pySum(v.map((r) => r[k]));
      olproj[t] = { gp: pyRound(s("gp") / v.length, 1), gr: pyRound(s("gr") / v.length, 1), pen: pyRound(s("pen") / v.length, 1), n: v.length };
    }
    for (const r of Object.values(olproj)) {
      r.fp = clampF(pyRound(0.8 + 4e-3 * r.gp - 1e-3 * r.pen, 2));
      r.fr = clampF(pyRound(0.8 + 4e-3 * r.gr - 1e-3 * r.pen, 2));
    }
    const olall = { ...olproj };
    for (const f of [...fut, ...po.filter((p) => !p.done)]) {
      const pl = /* @__PURE__ */ new Set();
      for (const x of SCH) if (x.week === f.week) {
        pl.add(x.home);
        pl.add(x.away);
      }
      f.olp = Object.fromEntries(Object.entries(olall).filter(([t]) => pl.has(t)));
    }
    const byes = /* @__PURE__ */ new Set();
    for (const x of SCH) if (x.week === nxtW) {
      byes.add(x.home);
      byes.add(x.away);
    }
    olproj = Object.fromEntries(Object.entries(olproj).filter(([t]) => byes.has(t)));
    if (nxt && DONE.size) {
      const cur = await olweek(nxt.week);
      for (const t of DONE) if (t in cur) olproj[t] = { ...cur[t], fin: 1 };
    }
  }
  const data = {
    scoring: SC,
    rp,
    ...opt.scoringOverride ? { scoringOverride: opt.scoringOverride } : {},
    ...DC !== 3 ? { duels: DC } : {},
    ...opt.scoringOverride?.all && Object.keys(opt.scoringOverride.all).some((k) => isDefKey(k) || STOP_KEYS.includes(k)) ? { bpw: BP, stw: STW } : {},
    olp: olproj,
    ol,
    picks: picksAll,
    olAutoFrom: OLA,
    league: L.name,
    season: L.season,
    asof: now.toISOString().slice(0, 10),
    playoffTeams: NOPO ? 0 : L.settings.playoff_teams,
    poCfg: { type: L.settings.playoff_type ?? 0, seed: L.settings.playoff_seed_type ?? 0, round: PRT },
    teams,
    weeks,
    next: nxt,
    fut,
    po,
    regEnd: REG
  };
  log2(weeks.length, "Wochen; Prognose", nxt && nxt.week, "weitere", fut.map((f) => f.week));
  return data;
}
var MISS_CACHE = /* @__PURE__ */ new WeakMap();
function loadMisses(src, season) {
  if (!MISS_CACHE.has(src)) MISS_CACHE.set(src, (async () => {
    if (src.nflverseCsv) {
      const t = await src.nflverseCsv(season).catch(() => null);
      if (t) return nflverseMisses(t);
    }
    if (src.nflverseRows) {
      const r = await src.nflverseRows(season).catch(() => null);
      if (r && r.length) return missesFromRows(r);
    }
    return null;
  })());
  return MISS_CACHE.get(src);
}
function fmtDT(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
}

// src/extra.ts
var M2 = { QB: "QB", RB: "RBTE", FB: "RBTE", TE: "RBTE", WR: "WR", K: "K", DL: "DL", DE: "DL", DT: "DL", NT: "DL", LB: "LB", ILB: "LB", OLB: "LB", DB: "DB", CB: "DB", S: "DB", SS: "DB", FS: "DB" };
var OPG = { QB: "QB", RB: "RB", FB: "RB", TE: "TE", WR: "WR", DE: "DL", DT: "DL", NT: "DL", DL: "DL", LB: "LB", ILB: "LB", OLB: "LB", CB: "DB", S: "DB", SS: "DB", FS: "DB", DB: "DB" };
var FAPOS = /* @__PURE__ */ new Set(["QB", "RB", "WR", "TE", "K", "DL", "DE", "DT", "NT", "LB", "ILB", "OLB", "DB", "CB", "S", "SS", "FS"]);
var OLP = /* @__PURE__ */ new Set(["OL", "OT", "OG", "G", "T", "C"]);
var isAlpha2 = (s) => /^[A-Za-z]+$/.test(s);
var isNum = (v) => typeof v === "number";
function num(x) {
  if (x === null || x === void 0) return null;
  if (typeof x === "number") return x;
  if (typeof x === "boolean") return x ? 1 : 0;
  if (typeof x !== "string") return null;
  const t = x.trim().replace(/_/g, "");
  if (!t || !/^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?|inf(inity)?|nan)$/i.test(t)) return null;
  return /inf/i.test(t) ? t.startsWith("-") ? -Infinity : Infinity : /nan/i.test(t) ? NaN : Number(t);
}
async function buildExtra(src, D, opt = {}) {
  const log2 = opt.log ?? (() => {
  });
  const [P, L, R, SCH0] = await Promise.all(["players", "league", "rosters", "schedule"].map((p) => src.json(p)));
  const SCH = SCH0 || [];
  const SC0 = L.scoring_settings, { SC, SCO, SCG, extraKeys } = scoringWith(SC0, D.scoringOverride);
  const NW = D.weeks.length;
  const ST = {};
  await Promise.all(Array.from({ length: NW }, (_, i) => i + 1).map(async (w) => {
    ST[w] = await src.json(`stats/w${w}`) || {};
  }));
  const SEAS = {};
  await Promise.all([2023, 2024, 2025, 2026].map(async (y) => {
    SEAS[y] = await src.json(`season_${y}`) || {};
  }));
  const { SKILL, QBS } = skillScoring(SCO, D.scoringOverride);
  const spts = (s) => {
    const t = new PySum();
    for (const k in s) {
      const v = s[k];
      if (k in SC && isNum(v)) t.add(v * SC[k]);
    }
    return pyRound(t.value, 1);
  };
  const sxOf = (s, sc) => {
    const o = [];
    for (const k in sc) {
      const wt = sc[k];
      if (wt && s[k] && !k.startsWith("pts_allow") && !k.startsWith("yds_allow")) o.push([k, pyRound(s[k], 2), pyRound(s[k] * wt, 2)]);
    }
    return o;
  };
  const names = /* @__PURE__ */ new Map();
  for (const r of R) for (const pid of r.players || []) {
    const p = P[pid];
    if (p && p.position !== "DEF" && p.full_name) names.set(p.full_name, pid);
  }
  const byname = /* @__PURE__ */ new Map();
  for (const pid in P) {
    const p = P[pid];
    if (p.full_name) {
      if (!byname.has(p.full_name)) byname.set(p.full_name, []);
      byname.get(p.full_name).push(pid);
    }
  }
  const lineup = /* @__PURE__ */ new Map();
  for (const ws of D.weeks.concat(D.next ? [D.next.games] : [])) for (const g of ws) for (const sd of g) for (const p of sd.p) {
    if (p.length > 8 && p[8] === "ol") continue;
    lineup.set(p[0], p[1]);
  }
  for (const [n, pos] of lineup) {
    if (names.has(n)) continue;
    const all = byname.get(n) || [], c0 = all.filter((x) => P[x].position === pos), c = c0.length ? c0 : all;
    if (c.length) names.set(n, c[0]);
  }
  const started = D.weeks.map((ws) => new Set(ws.flatMap((g) => g.flatMap((sd) => sd.p.map((p) => p[0])))));
  const jn = {}, pinfo = {};
  for (const [n, pid] of names) {
    const p = P[pid] || {};
    if (p.number !== null && p.number !== void 0) jn[n] = String(p.number);
    const h = num(p.height), w = num(p.weight);
    const s = {};
    for (const y of [2023, 2024, 2025]) {
      const st = SEAS[y][pid];
      if (st && st.gp) s[String(y)] = [spts(st), Math.trunc(st.gp)];
    }
    pinfo[n] = { h: h ? pyRound(h * 2.54) : null, w: w ? pyRound(w * 0.4536) : null, hi: h ? pyRound(h) : null, wl: w ? pyRound(w) : null, age: p.age ?? null, exp: p.years_exp ?? null, col: p.college ?? null, tm: p.team ?? null, num: p.number ?? null, s };
  }
  const ros = {};
  for (const r of R) {
    const st = new Set(r.starters || []), ir = new Set(r.reserve || []), tx = new Set(r.taxi || []);
    const rows = [];
    for (const pid of r.players || []) {
      const p = P[pid] || {}, s = SEAS[2026][pid] || {};
      let n, pos, tm;
      if (p.position === "DEF" || !Object.keys(p).length) {
        n = pid + " DEF";
        pos = "DEF";
        tm = pid;
      } else {
        n = p.full_name || pid;
        pos = "position" in p ? p.position : "";
        tm = p.team || "FA";
      }
      rows.push([n, pos, tm, p.age ?? null, p.years_exp ?? null, ir.has(pid) ? "IR" : tx.has(pid) ? "TX" : st.has(pid) ? "S" : "BN", spts(s), Math.trunc(s.gp || 0), p.injury_status || "", p.number ?? null]);
    }
    ros[r.roster_id] = rows;
  }
  const extra = {};
  for (const r of R) for (const pid of r.players || []) {
    const pi = P[pid];
    if (!pi || pi.position === "DEF") continue;
    const n = pi.full_name || pid, pos = "position" in pi ? pi.position : "";
    let gg = M2[pos];
    if (gg === void 0) {
      for (const f of pi.fantasy_positions || []) if (M2[f]) {
        gg = M2[f];
        break;
      }
    }
    if (!gg) continue;
    const ent = {};
    for (let w = 1; w <= NW; w++) {
      if (started[w - 1].has(n)) continue;
      const s = ST[w][pid];
      if (!s || !(s.gp || s.off_snp || s.def_snp)) continue;
      const sc = ["DL", "LB", "DB"].includes(gg) ? SCG[gg] || SC : gg === "K" ? SC : gg === "QB" ? QBS : SKILL;
      let v = pts(s, sc);
      const sx = sxOf(s, sc);
      const py = s.penalty_yd || 0, pc = s.penalty || 0;
      if (py) {
        sx.push(["penalty_yd", py, pyRound(-0.1 * py, 2)]);
        v += -0.1 * py;
      } else if (pc && gg === "K") {
        sx.push(["penalty_k", pc, pyRound(-0.5 * pc, 2)]);
        v += -0.5 * pc;
      }
      ent[w] = [pyRound(v, 2), sx];
    }
    extra[n] = { pos, g: gg, t: r.roster_id, w: ent };
  }
  const teams = /* @__PURE__ */ new Set();
  for (const g of SCH) {
    teams.add(g.home);
    teams.add(g.away);
  }
  const bye = {};
  for (const t of teams) {
    const ws = new Set(SCH.filter((g) => g.home === t || g.away === t).map((g) => g.week));
    for (let w = 1; w <= 18; w++) if (!ws.has(w)) {
      bye[t] = w;
      break;
    }
  }
  const sch = {};
  for (const g of SCH) (sch[String(g.week)] ||= []).push([g.away, g.home, g.date || ""]);
  const rawo = {};
  for (const [n, pid] of names) {
    const tot = {};
    let gp = 0;
    for (let w = 1; w <= NW; w++) {
      const s = ST[w][pid];
      if (!s) continue;
      if (s.gp) gp++;
      for (const k in s) {
        const v = s[k];
        if (isNum(v) && !k.startsWith("pos_rank") && !k.startsWith("rank_")) tot[k] = (tot[k] ?? 0) + v;
      }
    }
    if (gp) {
      const o = {};
      for (const k in tot) if (tot[k]) o[k] = pyRound(tot[k], 2);
      rawo[n] = { g: gp, s: o };
    }
  }
  const tplays = (w, t) => {
    const a = t ? ST[w]["TEAM_" + t] : void 0;
    return a ? (a.rush_att ?? 0) + (a.pass_att ?? 0) : 0;
  };
  const nameIds = new Set(names.values());
  const cand = new Set(nameIds);
  for (let w = 1; w <= NW; w++) for (const pid in ST[w]) {
    if (pid.startsWith("TEAM_") || cand.has(pid)) continue;
    const s = ST[w][pid], p = P[pid] || {}, g = OPG[p.position];
    if (!g) continue;
    const [sn, tm] = ["QB", "RB", "WR", "TE"].includes(g) ? [s.off_snp ?? 0, s.tm_off_snp ?? 0] : [s.def_snp ?? 0, s.tm_def_snp ?? 0];
    if (tm && sn / tm >= 0.5) cand.add(pid);
  }
  const oppo = {};
  const candOrd = [...cand].sort((a, b) => Number(nameIds.has(b)) - Number(nameIds.has(a)));
  for (const pid of candOrd) {
    const p = P[pid] || {}, g = OPG[p.position], n = p.full_name;
    if (!g || !n) continue;
    if (oppo[n] && !nameIds.has(pid)) continue;
    const t = p.team || "";
    const rows = [];
    for (let w = 1; w <= NW; w++) {
      const s = ST[w][pid];
      if (!s || !s.gp) continue;
      const off = ["QB", "RB", "WR", "TE"].includes(g);
      const [sn, tm] = off ? [s.off_snp ?? 0, s.tm_off_snp ?? 0] : [s.def_snp ?? 0, s.tm_def_snp ?? 0];
      if (!sn) continue;
      const sc = g === "QB" ? QBS : off ? SKILL : SCG[g] || SC;
      const pt = pyRound(pts(s, sc), 1);
      const G2 = (k) => pyRound(s[k] || 0, 1);
      if (off) rows.push([w, pt, sn, tm, G2("rush_att") + G2("rec_tgt"), tplays(w, t), G2("rush_rz_att"), G2("rec_rz_tgt"), G2("rec_tgt"), G2("rush_td"), G2("rec_td"), G2("pass_att") + G2("pass_sack"), G2("pass_td"), G2("pass_rz_att")]);
      else rows.push([w, pt, sn, tm, G2("idp_qb_hit"), G2("idp_sack"), G2("idp_pass_def"), G2("idp_int"), G2("idp_tkl_solo") + G2("idp_tkl_ast")]);
    }
    if (rows.length >= 2) {
      oppo[n] = { p: g, t, w: rows };
      if (!nameIds.has(pid)) {
        const xs = {};
        for (let w = 1; w <= NW; w++) {
          const s = ST[w][pid];
          if (!s || !s.gp) continue;
          const sc = g === "QB" ? QBS : ["RB", "WR", "TE"].includes(g) ? SKILL : SCG[g] || SC;
          const sx = sxOf(s, sc);
          if (sx.length) xs[w] = sx;
        }
        if (Object.keys(xs).length) oppo[n].x = xs;
      }
    }
  }
  const lids = /* @__PURE__ */ new Set();
  for (const r of R) for (const k of ["players", "starters", "reserve", "taxi"]) for (const x of r[k] || []) lids.add(x);
  const lpl = {};
  const rank = (p) => Number.isFinite(p.search_rank) && p.search_rank < 9999 ? p.search_rank : null;
  const row = (pid, p) => [p.full_name || pid, p.position || "", p.team || "", [...p.fantasy_positions || []], p.injury_status || "", p.age ?? null, p.years_exp ?? null, rank(p)];
  for (const pid of lids) {
    const p = P[pid];
    if (p) lpl[pid] = row(pid, p);
  }
  for (const pid in P) {
    const p = P[pid];
    if (pid in lpl || !p.team || !FAPOS.has(p.position) || !p.full_name) continue;
    if (p.status !== "Active" && !(p.injury_status && (rank(p) ?? 99999) <= 400)) continue;
    lpl[pid] = row(pid, p);
  }
  const olm = {};
  for (const pid in P) {
    const p = P[pid];
    if (OLP.has(p.position) && p.team) olm[pid] = p.team;
  }
  const linj = {};
  for (const pid in lpl) {
    const p = P[pid];
    if (p && (p.injury_status || p.injury_body_part)) linj[pid] = [p.injury_status || "", p.injury_body_part || "", p.injury_start_date || "", (p.injury_notes || "").slice(0, 160), p.practice_participation || "", p.news_updated || 0];
  }
  const sto = {};
  for (let w = 1; w <= NW; w++) for (const tm in ST[w]) {
    const s = ST[w][tm];
    if (isAlpha2(tm) && tm.length <= 3 && s.gp) (sto[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]);
  }
  const SCD = {};
  for (const k of Object.keys(SC).filter((k2) => ["st_td", "pr_yd", "idp_def_td", "def_st_td"].includes(k2) || k2.startsWith("idp_") || extraKeys.includes(k2))) if (SC[k] !== (SC0[k] ?? 0)) SCD[k] = pyRound(SC[k] - (SC0[k] ?? 0), 4);
  const stopAvg = {};
  for (const k in sto) {
    const v = sto[k];
    if (v.length) stopAvg[k] = [pyRound(pySum(v.map((x) => x[0])) / v.length, 2), pyRound(pySum(v.map((x) => x[1])) / v.length, 2)];
  }
  const nfv = await loadMisses(src, L.season);
  let olpos = src.olPositions ? await src.olPositions(L.season) : null;
  if (!olpos) {
    const t = src.nflverseRosterCsv ? await src.nflverseRosterCsv(L.season) : null;
    olpos = olPositionsFrom(t ? parseCsv(t) : [], P);
  }
  const live_meta = { league: L.league_id, season: L.season, ltype: L.settings?.type ?? 2, rp: L.roster_positions.filter((x) => x !== "BN"), rpAll: L.roster_positions, SC, SC0, SCD, players: lpl, ol: olm, inj: linj, stopAvg, fgmiss: nfv ? missRows(nfv) : [], olpos, ...D.scoringOverride ? { scoringOverride: D.scoringOverride, SCO } : {} };
  const hist = {};
  const TX = await Promise.all(Array.from({ length: 19 }, (_, w) => src.json(`tx/w${w}`)));
  TX.forEach((T, w) => {
    for (const t of T || []) {
      if (t.status !== "complete") continue;
      const ty = t.type, ts = t.status_updated || t.created || 0, bid = (t.settings || {}).waiver_bid;
      for (const [act, d] of [["add", t.adds || {}], ["drop", t.drops || {}]]) for (const pid in d) {
        const rid = d[pid], p = P[pid];
        if (!p) continue;
        const n = p.full_name || (p.position === "DEF" ? pid + " DEF" : pid);
        const other = ty === "trade" ? (act === "add" ? (t.drops || {})[pid] : (t.adds || {})[pid]) ?? null : null;
        (hist[n] ||= []).push([w, ts, ty, act, rid, other, act === "add" ? bid ?? null : null]);
      }
    }
  });
  for (const n in hist) hist[n].sort((a, b) => a[1] - b[1]);
  log2(`Zusatzdaten: ${Object.keys(jn).length} R\xFCckennummern, ${Object.keys(pinfo).length} Profile, ${Object.values(ros).reduce((a, v) => a + v.length, 0)} Kaderspieler, ${Object.values(extra).reduce((a, v) => a + Object.keys(v.w).length, 0)} Bankwochen, ${Object.keys(bye).length} Bye-Teams, ${Object.keys(rawo).length} Spieler mit Roh-Stats, ${Object.keys(hist).length} Spieler mit Transaktionen`);
  return { jn, pinfo, roster: ros, extra, bye, sched: sch, raw: rawo, opp: oppo, live_meta, hist };
}

// src/node.ts
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
var FileSource = class {
  constructor(dir) {
    this.dir = dir;
  }
  dir;
  async json(path) {
    const f = join(this.dir, path + ".json");
    if (!existsSync(f)) return null;
    try {
      return JSON.parse(readFileSync(f, "utf8"));
    } catch {
      return null;
    }
  }
  async nflverseCsv(_season) {
    const f = join(this.dir, "nflverse_week.csv.gz");
    return existsSync(f) ? gunzipSync(readFileSync(f)).toString("utf8") : null;
  }
  async appLineups() {
    const f = join(this.dir, "app_lineups.json");
    return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
  }
  async nflverseRosterCsv(_season) {
    const f = join(this.dir, "nflverse_roster.csv.gz");
    return existsSync(f) ? gunzipSync(readFileSync(f)).toString("utf8") : null;
  }
};
var FileWeekCache = class {
  constructor(dir) {
    this.dir = dir;
  }
  dir;
  hits = 0;
  misses = 0;
  get(k) {
    const f = join(this.dir, k + ".json");
    if (!existsSync(f)) {
      this.misses++;
      return null;
    }
    try {
      const v = JSON.parse(readFileSync(f, "utf8"));
      this.hits++;
      return v;
    } catch {
      this.misses++;
      return null;
    }
  }
  set(k, v) {
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(join(this.dir, k + ".json"), JSON.stringify(v));
  }
};

// src/sitesource.ts
import { readFileSync as readFileSync2, writeFileSync as writeFileSync2, existsSync as existsSync2 } from "node:fs";
import { gunzipSync as gunzipSync2 } from "node:zlib";
import { join as join2 } from "node:path";
var NFV = (season) => `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_${season}.csv.gz`;
var NFV_ROSTER = (season) => `https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_${season}.csv.gz`;
async function freshGz(url, file, what) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(9e4) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const txt = gunzipSync2(buf).toString("utf8");
    writeFileSync2(file, buf);
    return txt;
  } catch (e) {
    console.log(`${what} nicht geladen:`, String(e?.message || e).slice(0, 120));
    return existsSync2(file) ? gunzipSync2(readFileSync2(file)).toString("utf8") : null;
  }
}
var SiteSource = class extends FileSource {
  constructor(dir, configFile) {
    super(dir);
    this.configFile = configFile;
  }
  configFile;
  nfv = null;
  ros = null;
  app = null;
  async nflverseCsv(season) {
    return this.nfv ||= freshGz(NFV(season), join2(this.dir, "nflverse_week.csv.gz"), "nflverse");
  }
  async nflverseRosterCsv(season) {
    return this.ros ||= freshGz(NFV_ROSTER(season), join2(this.dir, "nflverse_roster.csv.gz"), "nflverse-Kader");
  }
  async appLineups() {
    return this.app ||= (async () => {
      const file = join2(this.dir, "app_lineups.json");
      try {
        if (!this.configFile || !existsSync2(this.configFile)) throw new Error("keine app/config.json");
        const cfg = JSON.parse(readFileSync2(this.configFile, "utf8"));
        const L = await this.json("league");
        const r = await fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/public_lineups", {
          method: "POST",
          headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ l: L.league_id, s: String(L.season) }),
          signal: AbortSignal.timeout(3e4)
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const x = await r.json();
        if (x && typeof x === "object") writeFileSync2(file, JSON.stringify(x));
      } catch (e) {
        console.log("App-Aufstellungen nicht neu geladen:", String(e?.message || e).slice(0, 120));
      }
      try {
        return existsSync2(file) ? JSON.parse(readFileSync2(file, "utf8")) : {};
      } catch {
        return {};
      }
    })();
  }
};

// src/sig.ts
function canonical(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  const o = v;
  return "{" + Object.keys(o).filter((k) => o[k] !== void 0).sort().map((k) => JSON.stringify(k) + ":" + canonical(o[k])).join(",") + "}";
}
function leagueSig(x) {
  const empty = (o) => o && Object.keys(o).length ? o : null;
  return hash64(canonical([
    // nur die Liga-Einstellungen, die in die Berechnung eingehen – andere Sleeper-Änderungen (Draft-Runden, Waiver …)
    // machen die vorberechneten Daten nicht ungültig
    x.engine,
    x.leagueId,
    x.league?.scoring_settings,
    x.league?.roster_positions,
    [x.league?.name, x.league?.season, x.league?.settings?.playoff_week_start, x.league?.settings?.playoff_teams],
    x.rosters,
    x.state?.week,
    x.state?.season_type,
    empty(x.lineups),
    empty(x.ol),
    empty(x.scoringOverride),
    // nur wenn ligaeigen gewählt, damit bestehende Prüfsummen gleich bleiben
    ...x.duels ? [x.duels] : []
  ]));
}

// src/pipeline.ts
var ENGINE = true ? "d5ed40ad7dec" : "dev";
var REF2 = "1389959398931070976";
var ROOT = process.cwd();
var CACHE = join3(ROOT, ".cache");
var G = join3(CACHE, "global");
var here = dirname(fileURLToPath(import.meta.url));
var CONFIG = join3(here, "..", "app", "config.json");
var SL = "https://api.sleeper.app/v1";
var log = (...a) => console.log(...a);
var t0 = Date.now();
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(6e4) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1500 * i);
    }
  }
}
var ageH = (f) => existsSync3(f) ? (Date.now() - statSync(f).mtimeMs) / 36e5 : Infinity;
var put = (f, v) => {
  mkdirSync2(dirname(f), { recursive: true });
  writeFileSync3(f, JSON.stringify(v));
};
var noAsof = (v) => JSON.stringify(v, (k, x) => k === "asof" ? void 0 : x);
function putIfChanged(f, v) {
  if (existsSync3(f)) {
    try {
      if (noAsof(JSON.parse(readFileSync3(f, "utf8"))) === noAsof(v)) return false;
    } catch {
    }
  }
  put(f, v);
  return true;
}
var calls = 0;
var errors = 0;
async function sync(file, url, fresh) {
  if (fresh && existsSync3(file)) return;
  try {
    calls++;
    const v = await getJson(url);
    if (v !== null) put(file, v);
  } catch (e) {
    errors++;
    log("  Abruf fehlgeschlagen:", url.replace(SL, ""), String(e?.message || e).slice(0, 80));
  }
}
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}
var PipeSource = class extends SiteSource {
  constructor(leagueDir) {
    super(leagueDir, CONFIG);
    this.leagueDir = leagueDir;
  }
  leagueDir;
  async nflverseCsv(season) {
    return NFL.nflverseCsv(season);
  }
  async nflverseRosterCsv(season) {
    return NFL.nflverseRosterCsv(season);
  }
  async json(path) {
    const glob = /^(players|state|schedule|stats\/|proj\/|season_)/.test(path);
    const f = join3(glob ? G : this.leagueDir, path + ".json");
    if (!existsSync3(f)) return null;
    try {
      return JSON.parse(readFileSync3(f, "utf8"));
    } catch {
      return null;
    }
  }
};
var GlobalNfl = class extends SiteSource {
  constructor() {
    super(G, null);
  }
};
var NFL = new GlobalNfl();
var DGRP = { QB: "QB", RB: "RB", FB: "RB", WR: "WR", TE: "TE", K: "K", DEF: "DEF", DL: "DL", DE: "DL", DT: "DL", NT: "DL", LB: "LB", ILB: "LB", OLB: "LB", DB: "DB", CB: "DB", S: "DB", SS: "DB", FS: "DB" };
async function defPos(season, cw) {
  const sch = JSON.parse(readFileSync3(join3(G, "schedule.json"), "utf8")), done = /* @__PURE__ */ new Set();
  for (const g2 of sch) if (g2.status === "complete") {
    done.add(`${g2.week}/${g2.home}`);
    done.add(`${g2.week}/${g2.away}`);
  }
  const d = {}, g = {};
  for (const k of done) {
    const t = k.split("/")[1];
    g[t] = (g[t] || 0) + 1;
  }
  for (let w = 1; w <= Math.min(cw, 18); w++) {
    const f = join3(G, `gegner/w${w}.json`);
    if (!(w < cw - 1 && existsSync3(f))) {
      try {
        calls++;
        const v = await getJson(`https://api.sleeper.com/stats/nfl/${season}/${w}?season_type=regular`);
        if (Array.isArray(v)) put(f, v.map((x) => [x.player?.fantasy_positions?.[0] || x.player?.position || "", x.opponent || "", x.stats || {}]).filter((x) => DGRP[x[0]] && x[1]));
      } catch (e) {
        errors++;
        log("  Gegnerwerte nicht geladen: Woche", w, String(e?.message || e).slice(0, 60));
      }
    }
    if (!existsSync3(f)) return;
    for (const [pos, opp, s] of JSON.parse(readFileSync3(f, "utf8"))) {
      if (!done.has(`${w}/${opp}`)) continue;
      const o = (d[opp] ||= {})[DGRP[pos]] ||= {};
      for (const k in s) if (!/^(pts_(std|ppr|half|idp)|rank|pos_rank|gp$|gs$|gms_|tm_)|_snp$|_lng$|_ypa$|_ypc$|_ypt$|_ypr$|_rtg|_pct$|_per_/.test(k) && typeof s[k] === "number") o[k] = (o[k] || 0) + s[k];
    }
  }
  for (const t in d) for (const p in d[t]) for (const k in d[t][p]) {
    const v = Math.round(d[t][p][k] * 100) / 100;
    if (v) d[t][p][k] = v;
    else delete d[t][p][k];
  }
  const kick = {}, AB = { WSH: "WAS", JAC: "JAX", LA: "LAR" };
  for (const w of [cw, cw + 1].filter((x) => x <= 18)) {
    const j = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${w}&dates=${season}`, 2).catch(() => null);
    for (const e of j?.events || []) if (e.competitions?.[0]?.timeValid !== false) for (const x of e.competitions?.[0]?.competitors || []) (kick[w] ||= {})[AB[x.team.abbreviation] || x.team.abbreviation] = e.date;
  }
  if (Object.keys(d).length >= 30 && putIfChanged(join3(ROOT, "defpos.json"), { season, g, kick, d })) log("Gegnerwerte je Position aktualisiert");
}
async function main() {
  const only = process.argv.includes("--nur") ? process.argv[process.argv.indexOf("--nur") + 1] : null;
  mkdirSync2(G, { recursive: true });
  const state = await getJson(`${SL}/state/nfl`);
  put(join3(G, "state.json"), state);
  calls++;
  const season = String(state.league_season || state.season), cw = +(state.week || 1);
  log(`NFL ${season}, Woche ${cw} (${state.season_type})`);
  await sync(join3(G, "players.json"), `${SL}/players/nfl`, ageH(join3(G, "players.json")) < 20);
  {
    const KEEP = [
      "full_name",
      "first_name",
      "last_name",
      "position",
      "fantasy_positions",
      "team",
      "number",
      "status",
      "active",
      "injury_status",
      "injury_body_part",
      "injury_notes",
      "injury_start_date",
      "practice_participation",
      "news_updated",
      "years_exp",
      "age",
      "height",
      "weight",
      "college",
      "gsis_id",
      "depth_chart_order",
      "depth_chart_position",
      "search_rank"
    ];
    const P = JSON.parse(readFileSync3(join3(G, "players.json"), "utf8")), slim = {};
    for (const [id, p] of Object.entries(P)) {
      const o = {};
      for (const k of KEEP) if (p[k] != null && p[k] !== "") o[k] = p[k];
      slim[id] = o;
    }
    putIfChanged(join3(ROOT, "spieler.json"), slim);
  }
  await sync(join3(G, "schedule.json"), `https://api.sleeper.app/schedule/nfl/regular/${season}`, false);
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
  await pool(weeks, 6, async (w) => {
    await sync(join3(G, `stats/w${w}.json`), `${SL}/stats/nfl/regular/${season}/${w}`, w < cw - 1);
    await sync(join3(G, `proj/proj_w${w}.json`), `${SL}/projections/nfl/regular/${season}/${w}`, w < cw - 1);
  });
  for (const y of [+season - 3, +season - 2, +season - 1, +season])
    await sync(join3(G, `season_${y}.json`), `${SL}/stats/nfl/regular/${y}?season_type=regular`, y < +season && existsSync3(join3(G, `season_${y}.json`)));
  await NFL.nflverseCsv(season);
  await NFL.nflverseRosterCsv(season);
  if (state.season_type === "regular" || cw > 1) await defPos(season, cw).catch((e) => log("Gegnerwerte: Fehler", String(e?.message || e).slice(0, 100)));
  let leagues = [];
  try {
    const cfg = JSON.parse(readFileSync3(CONFIG, "utf8"));
    const r = await fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/public_leagues", { method: "POST", headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" }, body: "{}" });
    if (r.ok) leagues = await r.json();
  } catch (e) {
    log("Aktivierte Ligen nicht geladen:", String(e?.message || e).slice(0, 80));
  }
  leagues = leagues.filter((l) => !/^99\d{12}$/.test(l.league_id));
  if (!leagues.some((l) => l.league_id === REF2)) leagues.unshift({ league_id: REF2, scoring_override: null });
  if (only) leagues = leagues.filter((l) => l.league_id === only);
  log(`${leagues.length} Liga(en):`, leagues.map((l) => l.league_id).join(", "));
  const index = [];
  for (const lg of leagues) {
    const id = lg.league_id, dir = join3(CACHE, "ligen", id);
    try {
      await sync(join3(dir, "league.json"), `${SL}/league/${id}`, false);
      const L = JSON.parse(readFileSync3(join3(dir, "league.json"), "utf8"));
      if (String(L.season) !== season) {
        log(`${id}: Saison ${L.season}, \xFCbersprungen`);
        continue;
      }
      await sync(join3(dir, "users.json"), `${SL}/league/${id}/users`, false);
      await sync(join3(dir, "rosters.json"), `${SL}/league/${id}/rosters`, false);
      await pool(weeks, 6, async (w) => {
        await sync(join3(dir, `matchups/w${w}.json`), `${SL}/league/${id}/matchups/${w}`, w < cw - 1);
      });
      await pool([0, ...weeks], 6, async (w) => {
        await sync(join3(dir, `tx/w${w}.json`), `${SL}/league/${id}/transactions/${w}`, w < cw - 1);
      });
      if (id === REF2 && !existsSync3(join3(dir, "picks.json")) && existsSync3(join3(ROOT, "data.json"))) put(join3(dir, "picks.json"), JSON.parse(readFileSync3(join3(ROOT, "data.json"), "utf8")).picks || {});
      const src = new PipeSource(dir);
      const app = await src.appLineups() || {};
      const weekCache = new FileWeekCache(join3(CACHE, "wochen", id));
      const R = await src.json("rosters"), ST = await src.json("state");
      const runOne = async (outDir, override, duels = null) => {
        const data = await buildLeague(src, { log: () => {
        }, weekCache, engine: ENGINE, scoringOverride: override || null, duels: [1, 3].includes(duels) ? duels : null });
        const extra = await buildExtra(src, data, { log: () => {
        } });
        const files = { data, ...extra };
        let changed = 0;
        for (const [n, v] of Object.entries(files)) if (putIfChanged(join3(outDir, n + ".json"), v)) changed++;
        return { data, names: Object.keys(files), changed };
      };
      if (id === REF2) {
        const r2 = await runOne(ROOT, null);
        log(`Website: ${r2.data.weeks.length} Wochen, Prognose ${r2.data.next?.week ?? "\u2013"}`);
      }
      const out = join3(ROOT, "ligen", id);
      const r = await runOne(out, lg.scoring_override, lg.duels);
      const sig = leagueSig({ engine: ENGINE, leagueId: id, league: L, rosters: R, state: ST, lineups: app.lineups, ol: app.ol, scoringOverride: lg.scoring_override, duels: [1, 3].includes(lg.duels) ? lg.duels : null });
      const old = existsSync3(join3(out, "index.json")) ? JSON.parse(readFileSync3(join3(out, "index.json"), "utf8")) : null;
      const asof = r.changed || !old?.asof ? (/* @__PURE__ */ new Date()).toISOString() : old.asof;
      const meta = { league: id, name: L.name, season, sig, engine: ENGINE, asof, weeks: r.data.weeks.length, next: r.data.next?.week ?? null, files: r.names };
      putIfChanged(join3(out, "index.json"), meta);
      index.push({ league: id, name: L.name, asof, sig });
      log(`${L.name} (${id}): ${r.data.weeks.length} Wochen, ${r.changed} Dateien ge\xE4ndert, Wochen-Cache ${weekCache.hits} aus dem Cache / ${weekCache.misses} neu`);
    } catch (e) {
      errors++;
      log(`${id}: FEHLER`, String(e?.stack || e).slice(0, 300));
    }
  }
  if (!only) putIfChanged(join3(ROOT, "ligen", "index.json"), { asof: (/* @__PURE__ */ new Date()).toISOString(), engine: ENGINE, leagues: index });
  for (const d of existsSync3(join3(CACHE, "wochen")) ? readdirSync(join3(CACHE, "wochen")) : [])
    for (const f of readdirSync(join3(CACHE, "wochen", d))) if (ageH(join3(CACHE, "wochen", d, f)) > 720) rmSync(join3(CACHE, "wochen", d, f));
  log(`fertig in ${((Date.now() - t0) / 1e3).toFixed(1)} s \xB7 ${calls} Abrufe \xB7 ${errors} Fehler`);
  if (errors && !index.length) process.exit(1);
}
main().catch((e) => {
  console.error("Fehler:", e?.stack || e);
  process.exit(1);
});
