import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, AlertTriangle, Clock, CheckCircle2, Search, RotateCcw, FileText, Inbox,
} from "lucide-react";

import { C } from "../theme/colors";
import { Card, CHead } from "../components/Card";
import { procurementAPI, ROLES } from "../utils/api";

const LEVEL = {
  high:   { c: C.danger,  bg: "#FEE2E2", border: "#FCA5A5", icon: AlertTriangle, label: "Yuqori" },
  medium: { c: C.warning, bg: "#FEF3C7", border: "#FCD34D", icon: Clock,         label: "O'rta" },
  low:    { c: C.primary, bg: "#DBEAFE", border: "#93C5FD", icon: CheckCircle2,  label: "Past" },
};
const LEVEL_ORDER = { high: 0, medium: 1, low: 2 };

const TYPES = {
  price_anomaly:     "Narx anomaliyasi",
  restrictive_terms: "Cheklovchi shart",
  conflict_interest: "Manfaatlar to'qnashuvi",
  delay:             "Kechikish",
  repeat:            "Takroriy ishtirokchilar",
};

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });
}

export const AlertsPage = ({ user }) => {
  const canAct = user?.role === ROLES.INSPECTOR || user?.role === ROLES.ADMIN;

  const [alerts, setAlerts]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  const [status, setStatus] = useState("open");   // open | resolved | all
  const [level, setLevel]   = useState("");
  const [type, setType]     = useState("");
  const [q, setQ]           = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    procurementAPI.alerts({ page_size: 500 })
      .then(d => setAlerts(d.results || d))
      .catch(() => setError("Ogohlantirishlarni yuklab bo'lmadi. Server ishlayotganini tekshirib, sahifani yangilang."))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const replace = (a) => setAlerts(list => list.map(x => (x.id === a.id ? a : x)));

  const open = alerts.filter(a => !a.is_resolved);
  const counts = {
    high:     open.filter(a => a.level === "high").length,
    medium:   open.filter(a => a.level === "medium").length,
    low:      open.filter(a => a.level === "low").length,
    resolved: alerts.length - open.length,
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return alerts
      .filter(a => status === "all" || (status === "open" ? !a.is_resolved : a.is_resolved))
      .filter(a => !level || a.level === level)
      .filter(a => !type || a.type === type)
      .filter(a => !s || [a.text, a.contract_no, a.contract_subject].some(v => (v || "").toLowerCase().includes(s)))
      .sort((a, b) =>
        (LEVEL_ORDER[a.level] ?? 3) - (LEVEL_ORDER[b.level] ?? 3) ||
        new Date(b.detected_at) - new Date(a.detected_at));
  }, [alerts, status, level, type, q]);

  const filtersActive = level || type || q || status !== "open";
  const resetFilters = () => { setStatus("open"); setLevel(""); setType(""); setQ(""); };

  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14, maxWidth: 1200 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 48, height: 48, borderRadius: 12, background: C.sidebar,
          display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0,
        }}><ShieldCheck size={24} /></div>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: C.textPrimary }}>Korrupsiya xavfi ogohlantirishlari</h1>
          <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3 }}>
            AI aniqlagan shubhali holatlar. AI faqat signal beradi, yakuniy xulosani nazoratchi chiqaradi.
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <Tile label="Yuqori xavf"      value={counts.high}     color={C.danger}  bg="#FEE2E2" icon={AlertTriangle}
              active={status === "open" && level === "high"}   onClick={() => { setStatus("open"); setLevel("high"); }} />
        <Tile label="O'rta xavf"       value={counts.medium}   color={C.warning} bg="#FEF3C7" icon={Clock}
              active={status === "open" && level === "medium"} onClick={() => { setStatus("open"); setLevel("medium"); }} />
        <Tile label="Past xavf"        value={counts.low}      color={C.primary} bg="#DBEAFE" icon={CheckCircle2}
              active={status === "open" && level === "low"}    onClick={() => { setStatus("open"); setLevel("low"); }} />
        <Tile label="Ko'rib chiqilgan" value={counts.resolved} color={C.success} bg="#D1FAE5" icon={ShieldCheck}
              active={status === "resolved" && !level}         onClick={() => { setStatus("resolved"); setLevel(""); }} />
      </div>

      <Card>
        <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.border}`, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ display: "flex", border: `1px solid ${C.border}`, borderRadius: 7, overflow: "hidden" }}>
            {[["open", "Ochiq"], ["resolved", "Ko'rib chiqilgan"], ["all", "Hammasi"]].map(([k, l]) => (
              <button key={k} onClick={() => setStatus(k)} style={{
                padding: "8px 12px", border: "none", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
                background: status === k ? C.primary : "white", color: status === k ? "white" : C.textMuted,
              }}>{l}</button>
            ))}
          </div>
          <FilterSelect label="Xavf darajasi" value={level} onChange={setLevel}
            options={[["", "Barcha darajalar"], ["high", "Yuqori"], ["medium", "O'rta"], ["low", "Past"]]} />
          <FilterSelect label="Xavf turi" value={type} onChange={setType}
            options={[["", "Barcha turlar"], ...Object.entries(TYPES)]} />
          <label style={{ display: "flex", flexDirection: "column", gap: 4, flex: "1 1 220px" }}>
            <span style={labelStyle}>Qidirish</span>
            <div style={{ position: "relative" }}>
              <Search size={14} color={C.textLight} style={{ position: "absolute", left: 10, top: 10 }} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Shartnoma № yoki matn"
                style={{ ...inputStyle, paddingLeft: 30 }} />
            </div>
          </label>
        </div>

        <CHead right={<span style={{ fontSize: 12, color: C.textMuted }}>{shown.length} ta</span>}>
          {status === "open" ? "Ochiq ogohlantirishlar" : status === "resolved" ? "Ko'rib chiqilgan ogohlantirishlar" : "Barcha ogohlantirishlar"}
        </CHead>

        {loading ? (
          <div style={{ padding: 40, textAlign: "center" }}><div className="spinner" /></div>
        ) : error ? (
          <div style={{ padding: 20 }}>
            <div style={{ padding: "12px 14px", borderRadius: 8, background: "#FEE2E2", border: "1px solid #FCA5A5", color: "#991B1B", fontSize: 13 }}>
              {error} <button onClick={load} style={linkBtn}>Qayta yuklash</button>
            </div>
          </div>
        ) : shown.length === 0 ? (
          <Empty filtersActive={filtersActive} status={status} onReset={resetFilters} />
        ) : (
          <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            {shown.map(a => <AlertRow key={a.id} a={a} canAct={canAct} onChange={replace} />)}
          </div>
        )}
      </Card>
    </div>
  );
};

function AlertRow({ a, canAct, onChange }) {
  const lv = LEVEL[a.level] || LEVEL.low;
  const Icon = lv.icon;
  const [editing, setEditing] = useState(false);
  const [note, setNote]       = useState("");
  const [busy, setBusy]       = useState(false);
  const [err, setErr]         = useState("");

  const run = async (fn) => {
    setBusy(true); setErr("");
    try { onChange(await fn()); setEditing(false); setNote(""); }
    catch (e) { setErr(e.response?.data?.detail || "Saqlab bo'lmadi. Qayta urinib ko'ring."); }
    finally { setBusy(false); }
  };

  return (
    <div style={{
      padding: "14px 16px", borderRadius: 9, background: "white",
      border: `1px solid ${a.is_resolved ? C.borderLight : lv.border}`,
      borderLeft: `4px solid ${a.is_resolved ? C.success : lv.c}`,
      opacity: a.is_resolved ? 0.85 : 1,
    }}>
      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 12, alignItems: "start" }}>
        <div style={{ width: 36, height: 36, borderRadius: 9, background: lv.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={17} color={lv.c} />
        </div>

        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: lv.c, textTransform: "uppercase", letterSpacing: .4 }}>
              {lv.label} xavf · {a.type_label || TYPES[a.type] || a.type}
            </span>
            {a.is_resolved && (
              <span style={{ fontSize: 10.5, fontWeight: 700, color: "#065F46", background: "#D1FAE5", padding: "2px 8px", borderRadius: 20 }}>
                Ko'rib chiqilgan
              </span>
            )}
          </div>
          <div style={{ fontSize: 13.5, color: C.textPrimary, fontWeight: 500, lineHeight: 1.45 }}>{a.text}</div>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 8, fontSize: 11.5, color: C.textMuted, alignItems: "center" }}>
            {a.contract_no && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <FileText size={12} /> <b style={{ fontFamily: "monospace" }}>{a.contract_no}</b>
                {a.contract_subject && <span>— {a.contract_subject}</span>}
              </span>
            )}
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              AI ishonchliligi
              <span style={{ width: 60, height: 6, background: "#E2E8F0", borderRadius: 3, overflow: "hidden", display: "inline-block" }}>
                <span style={{ display: "block", height: "100%", width: `${a.confidence}%`, background: lv.c }} />
              </span>
              <b style={{ color: C.textPrimary }}>{a.confidence}%</b>
            </span>
          </div>

          {a.is_resolved && (
            <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 7, background: "#F0FDF4", border: "1px solid #BBF7D0", fontSize: 12, color: "#14532D" }}>
              <b>{a.resolved_by_name || "Nazoratchi"}</b> · {fmtDate(a.resolved_at)}
              {a.resolution_note ? <div style={{ marginTop: 3 }}>{a.resolution_note}</div> : <div style={{ marginTop: 3, color: C.textMuted }}>Xulosa yozilmagan</div>}
            </div>
          )}

          {editing && (
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={labelStyle}>Nazoratchi xulosasi</span>
                <textarea autoFocus rows={3} value={note} onChange={e => setNote(e.target.value)}
                  placeholder="Masalan: narx bozor narxiga mos, hujjatlar tekshirildi"
                  style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} />
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button disabled={busy} onClick={() => run(() => procurementAPI.resolveAlert(a.id, note))} style={btnPrimary}>
                  {busy ? "Saqlanmoqda…" : "Xulosani saqlash"}
                </button>
                <button disabled={busy} onClick={() => { setEditing(false); setErr(""); }} style={btnGhost}>Bekor qilish</button>
              </div>
            </div>
          )}
          {err && <div style={{ marginTop: 8, fontSize: 12, color: "#991B1B" }}>{err}</div>}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
          <span style={{ fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" }}>{fmtDate(a.detected_at)}</span>
          {canAct && !editing && (a.is_resolved ? (
            <button disabled={busy} onClick={() => run(() => procurementAPI.reopenAlert(a.id))} style={btnGhost}>
              <RotateCcw size={13} /> Qayta ochish
            </button>
          ) : (
            <button onClick={() => setEditing(true)} style={btnPrimary}>
              <CheckCircle2 size={13} /> Ko'rib chiqildi
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, color, bg, icon: Icon, active, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "14px 16px", borderRadius: 10, background: "white", cursor: "pointer", textAlign: "left",
      border: `1px solid ${active ? color : C.borderLight}`,
      boxShadow: active ? `0 0 0 2px ${color}30` : "none",
      display: "flex", alignItems: "center", gap: 12,
    }}>
      <div style={{ width: 42, height: 42, borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={20} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: C.textMuted, letterSpacing: .4, textTransform: "uppercase" }}>{label}</div>
        <div style={{ fontSize: 24, fontWeight: 800, color, lineHeight: 1, marginTop: 4 }}>{value}</div>
      </div>
    </button>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={labelStyle}>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: 170 }}>
        {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}

function Empty({ filtersActive, status, onReset }) {
  const allClear = !filtersActive && status === "open";
  return (
    <div style={{ padding: "40px 20px", textAlign: "center", color: C.textMuted }}>
      {allClear ? <ShieldCheck size={32} color={C.success} /> : <Inbox size={32} color={C.textLight} />}
      <div style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary, marginTop: 10 }}>
        {allClear ? "Ochiq ogohlantirish yo'q" : "Filtrga mos ogohlantirish topilmadi"}
      </div>
      <div style={{ fontSize: 12.5, marginTop: 4 }}>
        {allClear ? "AI yangi xavf aniqlasa, shu yerda paydo bo'ladi." : "Filtrlarni o'zgartiring yoki tozalang."}
      </div>
      {!allClear && <button onClick={onReset} style={{ ...btnGhost, marginTop: 14 }}>Filtrlarni tozalash</button>}
    </div>
  );
}

const labelStyle = { fontSize: 11, fontWeight: 700, color: C.textMuted, letterSpacing: .3 };
const inputStyle = {
  width: "100%", padding: "8px 10px", border: `1px solid ${C.border}`, borderRadius: 7,
  fontSize: 13, outline: "none", background: "white", color: C.textPrimary, boxSizing: "border-box",
};
const btnPrimary = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px",
  background: C.primary, color: "white", border: "none", borderRadius: 7,
  fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
};
const btnGhost = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px",
  background: "white", color: C.textPrimary, border: `1px solid ${C.border}`, borderRadius: 7,
  fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
};
const linkBtn = { background: "none", border: "none", color: "#991B1B", fontWeight: 700, textDecoration: "underline", cursor: "pointer", fontSize: 13 };
