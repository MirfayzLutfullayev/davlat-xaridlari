import { useEffect, useState } from "react";
import { Inbox, CheckCircle2, XCircle, Phone, Clock, AlertTriangle } from "lucide-react";

import { C } from "../theme/colors";
import { Card, CHead } from "../components/Card";
import { Badge } from "../components/Badge";
import { procurementAPI } from "../utils/api";

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });
}
function fmtSum(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v/1e9).toFixed(2) + " mlrd";
  if (v >= 1e6) return (v/1e6).toFixed(0) + " mln";
  return v.toLocaleString("uz-UZ");
}

export const IncomingRequestsPage = ({ user }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState("pending");
  const [acting, setActing]     = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await procurementAPI.myRequests({ page_size: 100 });
      setRequests(data.results || data);
    } finally { setLoading(false); }
  }

  const myResponses = requests.flatMap(r =>
    r.responses.map(resp => ({ ...resp, request: r }))
  );
  const filtered = filter === "all" ? myResponses : myResponses.filter(r => r.status === filter);

  const counts = {
    all:      myResponses.length,
    pending:  myResponses.filter(r => r.status === "pending").length,
    accepted: myResponses.filter(r => r.status === "accepted").length,
    declined: myResponses.filter(r => r.status === "declined").length,
  };

  const FILTERS = [
    { id: "pending",  l: "Javob kutilmoqda", c: C.purple },
    { id: "accepted", l: "Qabul qildim",     c: C.success },
    { id: "declined", l: "Rad etdim",        c: C.danger },
    { id: "all",      l: "Hammasi",          c: C.primary },
  ];

  function errMsg(e) {
    const data = e?.response?.data;
    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;
    if (data && typeof data === "object") {
      const first = Object.entries(data)[0];
      if (first) return `${first[0]}: ${Array.isArray(first[1]) ? first[1].join(", ") : first[1]}`;
    }
    return e?.message || String(e);
  }

  async function accept(respId, payload) {
    setActing(respId);
    try {
      await procurementAPI.acceptResponse(respId, payload);
      await load();
    } catch (e) {
      alert("Qabul qilishda xato: " + errMsg(e));
      throw e;
    } finally { setActing(null); }
  }
  async function decline(respId, message) {
    setActing(respId);
    try {
      await procurementAPI.declineResponse(respId, message);
      await load();
    } catch (e) {
      alert("Rad etishda xato: " + errMsg(e));
      throw e;
    } finally { setActing(null); }
  }

  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 50, height: 50, borderRadius: 12,
          background: `linear-gradient(135deg, ${C.success}, ${C.cyan})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "white", boxShadow: `0 4px 14px ${C.success}40`,
        }}><Inbox size={24} /></div>
        <div>
          <h1 style={{
            fontSize: 22, fontWeight: 800, color: C.textPrimary,
            fontFamily: "'Space Grotesk',sans-serif",
          }}>Sizga kelgan so'rovlar</h1>
          <p style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3 }}>
            AI sizning tashkilotingizga mos topgan so'rovlar — qabul qiling yoki rad eting
          </p>
        </div>
      </div>

      {/* Counter cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        {FILTERS.map(f => {
          const n = counts[f.id];
          return (
            <button key={f.id} onClick={() => setFilter(f.id)} style={{
              padding: "14px 16px", borderRadius: 10, textAlign: "left",
              background: filter === f.id ? `${f.c}10` : "white",
              border: `1.5px solid ${filter === f.id ? f.c : C.borderLight}`,
              cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8,
              transition: "all .15s",
            }}>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: C.textMuted, letterSpacing: .4, textTransform: "uppercase" }}>{f.l}</div>
                <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 26, fontWeight: 800, color: f.c, marginTop: 4, lineHeight: 1 }}>{n}</div>
              </div>
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card><div style={{ padding: 50, textAlign: "center" }}><div className="spinner" /></div></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <div style={{ padding: "60px 30px", textAlign: "center", color: C.textMuted }}>
            <Inbox size={40} color={C.textLight} style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary, marginBottom: 4 }}>
              {filter === "pending" ? "Hozirda yangi so'rov yo'q" : "Bu kategoriyada so'rov yo'q"}
            </div>
            <p style={{ fontSize: 12, color: C.textMuted }}>AI yangi mos so'rovlarni avtomatik bu yerga qo'shadi</p>
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map(resp => (
            <RequestCard key={resp.id} resp={resp}
              onAccept={(p) => accept(resp.id, p)}
              onDecline={(m) => decline(resp.id, m)}
              acting={acting === resp.id} />
          ))}
        </div>
      )}
    </div>
  );
};

function RequestCard({ resp, onAccept, onDecline, acting }) {
  const r = resp.request;
  const [showAccept,  setShowAccept]  = useState(false);
  const [showDecline, setShowDecline] = useState(false);
  const [acceptForm,  setAcceptForm]  = useState({ message: "", proposed_price: "", proposed_days: "" });
  const [declineMsg,  setDeclineMsg]  = useState("");
  const [formError,   setFormError]   = useState("");

  const isPending  = resp.status === "pending";
  const isAccepted = resp.status === "accepted";
  const isDeclined = resp.status === "declined";

  async function handleAccept() {
    setFormError("");
    const price = acceptForm.proposed_price ? Number(acceptForm.proposed_price) : null;
    const days  = acceptForm.proposed_days  ? parseInt(acceptForm.proposed_days, 10) : null;

    if (price !== null && (isNaN(price) || price <= 0)) {
      setFormError("Taklif narxini to'g'ri kiriting (so'mda, masalan: 5000000)");
      return;
    }
    if (days !== null && (isNaN(days) || days < 1 || days > 365)) {
      setFormError("Yetkazish kunlari 1 dan 365 gacha bo'lishi kerak");
      return;
    }

    const payload = {
      message: acceptForm.message.trim() || "So'rovni qabul qilaman",
      proposed_price: price,
      proposed_days: days,
    };
    try {
      await onAccept(payload);
      setShowAccept(false);
      setAcceptForm({ message: "", proposed_price: "", proposed_days: "" });
    } catch { /* parent shows alert */ }
  }

  async function handleDecline() {
    if (!declineMsg.trim()) {
      setFormError("Rad etish sababini yozing");
      return;
    }
    setFormError("");
    try {
      await onDecline(declineMsg.trim());
      setShowDecline(false);
      setDeclineMsg("");
    } catch { /* parent shows alert */ }
  }

  return (
    <Card>
      <div style={{ padding: "16px 18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 12, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6, flexWrap: "wrap" }}>
              <span style={{ fontFamily: "monospace", fontSize: 11, fontWeight: 700, color: C.primary, background: `${C.primary}10`, padding: "3px 9px", borderRadius: 5 }}>{r.no}</span>
              {isPending  && <Badge s="Kutilmoqda" />}
              {isAccepted && <Badge s="Qabul qildim" />}
              {isDeclined && <Badge s="Rad etdim" />}
              {resp.match_score && (
                <span style={{
                  padding: "3px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700,
                  background: "#EDE9FE", color: "#6D28D9",
                }}>🎯 AI moslik: {Math.round(resp.match_score)}</span>
              )}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.textPrimary }}>{r.product_name}</div>
            {r.description && (
              <p style={{ fontSize: 12.5, color: C.textMuted, marginTop: 6, lineHeight: 1.55 }}>
                {r.description.slice(0, 220)}{r.description.length > 220 ? "..." : ""}
              </p>
            )}
          </div>
          <div style={{ textAlign: "right", minWidth: 130 }}>
            <div style={{ fontSize: 10.5, color: C.textMuted, fontWeight: 600, textTransform: "uppercase", letterSpacing: .4 }}>Yuborilgan</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: C.textPrimary, marginTop: 3 }}>{fmtDate(r.created_at)}</div>
          </div>
        </div>

        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 12, padding: "12px 0", borderTop: `1px solid ${C.borderLight}`, borderBottom: `1px solid ${C.borderLight}`,
        }}>
          <Mini l="Miqdori" v={`${r.qty} ${r.unit}`} />
          <Mini l="Byudjet" v={`${fmtSum(r.budget_min)} – ${fmtSum(r.budget_max)}`} />
          <Mini l="Muddat" v={fmtDate(r.deadline)} />
          <Mini l="Mas'ul" v={r.contact_name} />
        </div>

        <div style={{ fontSize: 12, color: C.textMuted, marginTop: 10, lineHeight: 1.7 }}>
          📍 {r.delivery_address}<br />
          🏛️ {r.buyer_org} · 👤 {r.buyer_name} · 📞 <span style={{ fontFamily: "monospace", color: C.textPrimary }}>{r.contact_phone}</span>
        </div>

        {resp.match_reasons?.length > 0 && (
          <div style={{
            marginTop: 10, padding: "10px 12px", borderRadius: 8,
            background: "#EDE9FE", border: "1px solid #C4B5FD", fontSize: 11.5, color: C.textPrimary,
          }}>
            <b style={{ color: "#6D28D9" }}>🤖 AI sizni mos deb tanladi:</b>
            <ul style={{ margin: "5px 0 0 18px", padding: 0 }}>
              {resp.match_reasons.map((reason, i) => <li key={i}>{reason}</li>)}
            </ul>
          </div>
        )}

        {isAccepted && resp.message && (
          <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 8, background: "#D1FAE5", border: "1px solid #6EE7B7", fontSize: 12, color: C.textPrimary }}>
            ✓ Sizning javobingiz: <i>{resp.message}</i>
            {resp.proposed_price && <div style={{ marginTop: 4 }}>💰 Taklif narxi: <b>{Number(resp.proposed_price).toLocaleString("uz-UZ")} so'm</b></div>}
          </div>
        )}
        {isDeclined && resp.message && (
          <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 8, background: "#FEE2E2", border: "1px solid #FCA5A5", fontSize: 12, color: C.textPrimary }}>
            ✕ Rad etish sababi: <i>{resp.message}</i>
          </div>
        )}

        {isPending && (
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button onClick={() => setShowAccept(true)} disabled={acting} style={btnSuccess}>
              <CheckCircle2 size={14} /> Qabul qilish
            </button>
            <button onClick={() => setShowDecline(true)} disabled={acting} style={btnDanger}>
              <XCircle size={14} /> Rad etish
            </button>
            <a href={`tel:${(r.contact_phone || "").replace(/\s/g, "")}`} style={{ ...btnGhost, marginLeft: "auto", textDecoration: "none" }}>
              <Phone size={13} /> Buyurtmachi bilan bog'lanish
            </a>
          </div>
        )}

        {showAccept && (
          <div style={{ marginTop: 12, padding: 14, borderRadius: 9, background: "#D1FAE540", border: "1px solid #6EE7B7" }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.success, marginBottom: 12, textTransform: "uppercase", letterSpacing: .4 }}>So'rovni qabul qilish</div>

            <Lbl>Sizning javobingiz <span style={{ color: C.textLight, fontWeight: 500 }}>(ixtiyoriy)</span></Lbl>
            <textarea style={{ ...inp, minHeight: 60, marginBottom: 12, resize: "vertical" }}
              placeholder="Masalan: Buyurtma 30 kun ichida yetkazib beriladi. Sertifikatlar tayyor."
              value={acceptForm.message} onChange={e => setAcceptForm(f => ({ ...f, message: e.target.value }))} />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              <div>
                <Lbl>Taklif narxi (so'm) *</Lbl>
                <input style={inp} type="number" min="0" step="1000" placeholder="5000000"
                  value={acceptForm.proposed_price}
                  onChange={e => setAcceptForm(f => ({ ...f, proposed_price: e.target.value }))} />
              </div>
              <div>
                <Lbl>Yetkazish (kunlarda) *</Lbl>
                <input style={inp} type="number" min="1" max="365" step="1" placeholder="30"
                  value={acceptForm.proposed_days}
                  onChange={e => setAcceptForm(f => ({ ...f, proposed_days: e.target.value }))} />
              </div>
            </div>

            {formError && (
              <div style={{ padding: "8px 11px", marginBottom: 10, borderRadius: 7, background: "#FEE2E2",
                border: "1px solid #FCA5A5", color: C.danger, fontSize: 12, fontWeight: 600 }}>
                <AlertTriangle size={13} style={{ display: "inline", verticalAlign: -2, marginRight: 5 }} />
                {formError}
              </div>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setShowAccept(false); setFormError(""); }} disabled={acting}
                style={{ ...btnGhost, flex: 1 }}>
                Bekor qilish
              </button>
              <button onClick={handleAccept} disabled={acting} style={{ ...btnSuccess, flex: 2 }}>
                <CheckCircle2 size={14} />
                {acting ? "Yuborilyapti..." : "Qabul qilish"}
              </button>
            </div>
          </div>
        )}

        {showDecline && (
          <div style={{ marginTop: 12, padding: 14, borderRadius: 9, background: "#FEE2E240", border: "1px solid #FCA5A5" }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.danger, marginBottom: 12, textTransform: "uppercase", letterSpacing: .4 }}>Rad etish sababi</div>

            <Lbl>Nima uchun rad etyapsiz? *</Lbl>
            <textarea style={{ ...inp, minHeight: 70, marginBottom: 10, resize: "vertical" }}
              placeholder="Masalan: Zaxiralar to'liq band, byudjetga sig'maydi, muddat juda qisqa..."
              value={declineMsg} onChange={e => setDeclineMsg(e.target.value)} />

            {formError && (
              <div style={{ padding: "8px 11px", marginBottom: 10, borderRadius: 7, background: "#FEE2E2",
                border: "1px solid #FCA5A5", color: C.danger, fontSize: 12, fontWeight: 600 }}>
                <AlertTriangle size={13} style={{ display: "inline", verticalAlign: -2, marginRight: 5 }} />
                {formError}
              </div>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setShowDecline(false); setFormError(""); }} disabled={acting}
                style={{ ...btnGhost, flex: 1 }}>
                Bekor qilish
              </button>
              <button onClick={handleDecline} disabled={acting} style={{ ...btnDanger, flex: 2 }}>
                <XCircle size={14} />
                {acting ? "Yuborilyapti..." : "Rad etish"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function Lbl({ children }) {
  return (
    <label style={{
      display: "block", fontSize: 10.5, fontWeight: 700,
      color: C.textMuted, marginBottom: 5,
      textTransform: "uppercase", letterSpacing: .4,
    }}>{children}</label>
  );
}

function Mini({ l, v }) {
  return (
    <div>
      <div style={{ fontSize: 9.5, color: C.textMuted, fontWeight: 700, letterSpacing: .4, textTransform: "uppercase" }}>{l}</div>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, marginTop: 3 }}>{v}</div>
    </div>
  );
}

const inp = {
  width: "100%", padding: "8px 11px",
  border: `1px solid ${C.border}`, borderRadius: 7,
  fontSize: 12.5, outline: "none", background: "white",
  color: C.textPrimary,
};
const btnSuccess = {
  display: "inline-flex", alignItems: "center", gap: 6,
  padding: "8px 14px",
  background: `linear-gradient(135deg, ${C.success}, #06B6D4)`,
  color: "white", border: "none", borderRadius: 7,
  fontSize: 12.5, fontWeight: 700, cursor: "pointer",
  boxShadow: `0 2px 8px ${C.success}30`, justifyContent: "center",
};
const btnDanger = {
  display: "inline-flex", alignItems: "center", gap: 6,
  padding: "8px 14px",
  background: "white", color: C.danger,
  border: `1px solid #FCA5A5`, borderRadius: 7,
  fontSize: 12.5, fontWeight: 700, cursor: "pointer", justifyContent: "center",
};
const btnGhost = {
  display: "inline-flex", alignItems: "center", gap: 6,
  padding: "8px 14px",
  background: "white", color: C.textPrimary,
  border: `1px solid ${C.border}`, borderRadius: 7,
  fontSize: 12.5, fontWeight: 600, cursor: "pointer",
};
