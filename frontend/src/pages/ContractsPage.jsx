import { useEffect, useMemo, useState, Fragment } from "react";
import { Search, Download, X, Calendar, FileText, ChevronRight, ChevronsRight } from "lucide-react";

import { C } from "../theme/colors";
import { Card, CHead } from "../components/Card";
import { Badge, RBar } from "../components/Badge";
import { tblWrap, TH, THl, TD, TDl } from "../styles/table";
import { contractsAPI } from "../utils/api";

const STAGES = [
  { id: 1, t: "Tender e'loni",      d: "Sana, tavsif, narx" },
  { id: 2, t: "Takliflar qabuli",   d: "Ishtirokchilar"      },
  { id: 3, t: "G'olibni aniqlash",  d: "Baholash, asoslash"  },
  { id: 4, t: "Shartnoma imzolash", d: "Sana, summa, muddat" },
  { id: 5, t: "Ijro nazorati",      d: "% va dalolatnoma"    },
  { id: 6, t: "Yakunlash",          d: "To'lov va arxiv"     },
];

function fmtSum(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1e12) return sign + (abs/1e12).toFixed(2) + " trln so'm";
  if (abs >= 1e9)  return sign + (abs/1e9).toFixed(1)  + " mlrd so'm";
  if (abs >= 1e6)  return sign + (abs/1e6).toFixed(0)  + " mln so'm";
  return v.toLocaleString("uz-UZ") + " so'm";
}
function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });
}

export const ContractsPage = () => {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState("all");
  const [q, setQ]                 = useState("");
  const [open, setOpen]           = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await contractsAPI.list({ page_size: 100 });
      setContracts(data.results || data);
    } finally { setLoading(false); }
  }

  const filtered = useMemo(() => {
    let arr = contracts;
    if (filter === "delayed")  arr = arr.filter(c => c.delayed);
    if (filter === "active")   arr = arr.filter(c => c.stage >= 4 && c.stage <= 5);
    if (filter === "announced") arr = arr.filter(c => c.stage <= 2);
    if (filter === "done")     arr = arr.filter(c => c.stage === 6);
    if (q.trim()) {
      const s = q.toLowerCase();
      arr = arr.filter(c =>
        c.no.toLowerCase().includes(s) ||
        c.subject.toLowerCase().includes(s) ||
        (c.executor_name || "").toLowerCase().includes(s)
      );
    }
    return arr;
  }, [contracts, filter, q]);

  const counts = useMemo(() => ({
    all:       contracts.length,
    announced: contracts.filter(c => c.stage <= 2).length,
    active:    contracts.filter(c => c.stage >= 4 && c.stage <= 5).length,
    delayed:   contracts.filter(c => c.delayed).length,
    done:      contracts.filter(c => c.stage === 6).length,
  }), [contracts]);

  const FILTERS = [
    { id: "all",       l: "Barchasi",         n: counts.all,       c: C.primary },
    { id: "announced", l: "E'lon qilingan",   n: counts.announced, c: C.cyan },
    { id: "active",    l: "Faol",             n: counts.active,    c: C.success },
    { id: "delayed",   l: "Kechikkan",        n: counts.delayed,   c: C.danger },
    { id: "done",      l: "Yakunlangan",      n: counts.done,      c: C.purple },
  ];

  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{
            fontSize: 22, fontWeight: 800, color: C.textPrimary,
            fontFamily: "'Space Grotesk',sans-serif", marginBottom: 4,
          }}>Shartnomalar va xarid bosqichlari</h1>
          <p style={{ fontSize: 12.5, color: C.textMuted }}>Davlat xaridlari — 6 bosqichli kuzatuv</p>
        </div>
        <button style={btnGhost}><Download size={14} /> Eksport</button>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {FILTERS.map(f => {
          const active = filter === f.id;
          return (
            <button key={f.id} onClick={() => setFilter(f.id)} style={{
              padding: "8px 14px", borderRadius: 8,
              background: active ? f.c : "white",
              color: active ? "white" : C.textPrimary,
              border: `1px solid ${active ? f.c : C.border}`,
              fontSize: 12, fontWeight: 600, cursor: "pointer",
              display: "inline-flex", alignItems: "center", gap: 7,
            }}>
              {f.l}
              <span style={{
                padding: "1px 7px", borderRadius: 8, fontSize: 10.5, fontWeight: 800,
                background: active ? "rgba(255,255,255,.22)" : C.bg,
                color: active ? "white" : C.textMuted,
              }}>{f.n}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <div style={{
          padding: "10px 14px",
          display: "flex", gap: 10, alignItems: "center",
        }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 7,
            padding: "6px 11px", flex: 1,
            border: `1px solid ${C.border}`, borderRadius: 7, background: C.bg,
          }}>
            <Search size={14} color={C.textMuted} />
            <input value={q} onChange={e => setQ(e.target.value)}
              placeholder="Shartnoma № yoki mavzu bo'yicha qidirish..."
              style={{ flex: 1, border: "none", outline: "none", fontSize: 12.5, background: "transparent" }} />
          </div>
        </div>
      </Card>

      <Card>
        <div style={{ overflowX: "auto" }}>
          {loading ? (
            <div style={{ padding: 50, textAlign: "center" }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 50, textAlign: "center", color: C.textMuted, fontSize: 13 }}>
              Bu kategoriyada shartnomalar yo'q
            </div>
          ) : (
            <table style={tblWrap}>
              <thead>
                <tr>
                  <th style={TH({ width: 40 })}>#</th>
                  <th style={TH()}>Shartnoma №</th>
                  <th style={TH()}>Mavzu</th>
                  <th style={TH()}>Buyurtmachi</th>
                  <th style={TH()}>Ijrochi</th>
                  <th style={TH({ textAlign: "right" })}>Summa</th>
                  <th style={TH()}>Imzolangan</th>
                  <th style={TH()}>Muddat</th>
                  <th style={TH()}>Bosqich</th>
                  <th style={THl({ minWidth: 160 })}>Ijro</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c, i) => (
                  <tr key={c.id} onClick={() => setOpen(c)}
                      style={{ cursor: "pointer" }}
                      onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                      onMouseLeave={e => (e.currentTarget.style.background = "white")}>
                    <td style={TD({ color: C.textMuted, fontWeight: 700 })}>{i + 1}</td>
                    <td style={TD({ fontFamily: "monospace", color: C.primary, fontWeight: 700 })}>{c.no}</td>
                    <td style={TD({ fontWeight: 600, maxWidth: 230, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{c.subject}</td>
                    <td style={TD({ fontSize: 11.5, color: C.textMuted, maxWidth: 160, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{c.customer_name}</td>
                    <td style={TD({ fontSize: 11.5, color: C.textMuted })}>{c.executor_name}</td>
                    <td style={TD({ textAlign: "right", fontWeight: 700 })}>{fmtSum(c.sum)}</td>
                    <td style={TD({ fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" })}>{fmtDate(c.signed_at)}</td>
                    <td style={TD({ fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" })}>{fmtDate(c.deadline)}</td>
                    <td style={TD()}>
                      <Badge s={c.delayed ? "Kechikmoqda" : c.stage === 6 ? "Yakunlangan" : c.stage <= 2 ? "Yangi" : "Jarayonda"} />
                    </td>
                    <td style={TDl({ minWidth: 160 })}><RBar v={c.progress} delayed={c.delayed} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {open && <ContractModal contractId={open.id} onClose={() => setOpen(null)} />}
    </div>
  );
};

function ContractModal({ contractId, onClose }) {
  const [c, setC] = useState(null);
  useEffect(() => { contractsAPI.detail(contractId).then(setC).catch(e => alert(e.message)); }, [contractId]);

  if (!c) return (
    <Modal onClose={onClose} maxWidth={1000}>
      <div style={{ padding: 60, textAlign: "center" }}><div className="spinner" /></div>
    </Modal>
  );

  return (
    <Modal onClose={onClose} maxWidth={1000}>
      <div style={{
        padding: "18px 22px",
        background: `linear-gradient(135deg, ${C.primary}08, ${C.cyan}05)`,
        borderBottom: `1px solid ${C.border}`,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
              <span style={{
                fontFamily: "monospace", fontSize: 11, fontWeight: 700,
                color: C.primary, background: `${C.primary}10`,
                padding: "3px 9px", borderRadius: 5,
              }}>{c.no}</span>
              <Badge s={c.delayed ? "Kechikmoqda" : c.stage === 6 ? "Yakunlangan" : c.stage <= 2 ? "Yangi" : "Jarayonda"} />
              <Badge s="Past"><span style={{ fontSize: 9 }}>Bosqich {c.stage}/6</span></Badge>
            </div>
            <h2 style={{
              fontSize: 20, fontWeight: 800, color: C.textPrimary,
              fontFamily: "'Space Grotesk',sans-serif",
            }}>{c.subject}</h2>
            {c.description && (
              <p style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.55, marginTop: 8 }}>{c.description}</p>
            )}
          </div>
          <button onClick={onClose} style={closeBtn}><X size={16} /></button>
        </div>
      </div>

      <div style={{ padding: 22, maxHeight: "70vh", overflowY: "auto" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
          <StatCard l="Summa" v={fmtSum(c.sum)} sub={c.start_price ? `Tejam: ${fmtSum(c.start_price - c.sum)}` : ""} c={C.primary} />
          <StatCard l="Bajarilgan" v={`${c.progress}%`} progress={c.progress} delayed={c.delayed} c={C.success} />
          <StatCard l="Muddat" v={fmtDate(c.deadline)}
            sub={c.days_left < 0 ? `${Math.abs(c.days_left)} kun kechikkan` : `${c.days_left} kun qoldi`}
            c={c.days_left < 0 ? C.danger : c.days_left < 30 ? C.warning : C.cyan} />
          <StatCard l="Sarflangan" v={fmtSum(c.spent)} c={C.warning} />
        </div>

        {/* Stages */}
        <SectionTitle>Xarid bosqichlari</SectionTitle>
        <div style={{
          display: "flex", alignItems: "stretch", gap: 0, padding: "8px 0",
          overflowX: "auto", marginBottom: 22,
        }}>
          {STAGES.map((st, idx) => {
            const done = c.stage > st.id;
            const active = c.stage === st.id;
            return (
              <Fragment key={st.id}>
                <div style={{
                  flex: "1 1 auto", minWidth: 130, padding: "12px 14px", borderRadius: 9,
                  background: done ? "#D1FAE5" : active ? `${C.primary}12` : C.bg,
                  border: `1.5px solid ${done ? "#6EE7B7" : active ? `${C.primary}55` : C.border}`,
                }}>
                  <div style={{
                    fontFamily: "'Space Grotesk',sans-serif",
                    fontSize: 10.5, fontWeight: 800, letterSpacing: .4,
                    color: done ? C.success : active ? C.primary : C.textMuted,
                    marginBottom: 5,
                  }}>BOSQICH {st.id}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: C.textPrimary }}>{st.t}</div>
                  <div style={{ fontSize: 10.5, color: C.textMuted, marginTop: 3 }}>{st.d}</div>
                </div>
                {idx < STAGES.length - 1 && (
                  <div style={{ display: "flex", alignItems: "center", padding: "0 4px", color: C.textLight }}>
                    <ChevronsRight size={16} />
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        {/* Timeline + Docs + Executor */}
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 22 }}>
          <div>
            <SectionTitle>Vaqt o'qi</SectionTitle>
            <div style={{ position: "relative", paddingLeft: 22 }}>
              <div style={{
                position: "absolute", left: 7, top: 6, bottom: 6,
                width: 2, background: C.borderLight,
              }} />
              {(c.milestones || []).map(m => (
                <div key={m.id} style={{ position: "relative", padding: "8px 0 8px 14px" }}>
                  <div style={{
                    position: "absolute", left: -22, top: 11,
                    width: 14, height: 14, borderRadius: "50%",
                    background: m.done ? C.success : m.is_current ? C.primary : m.delayed ? C.danger : "white",
                    border: `2px solid ${m.done ? C.success : m.is_current ? C.primary : m.delayed ? C.danger : C.border}`,
                    boxShadow: m.is_current ? `0 0 0 4px ${C.primary}30` : "none",
                  }} />
                  <div style={{ fontSize: 10.5, color: C.textMuted, fontFamily: "monospace", letterSpacing: .3 }}>{fmtDate(m.date)}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: m.done ? C.textMuted : C.textPrimary, marginTop: 2 }}>{m.title}</div>
                </div>
              ))}
              {(!c.milestones || c.milestones.length === 0) && (
                <div style={{ fontSize: 12, color: C.textMuted, padding: 10 }}>Vaqt o'qi mavjud emas</div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <SectionTitle>Hujjatlar</SectionTitle>
              {(c.documents || []).length === 0 ? (
                <div style={{ fontSize: 12, color: C.textMuted, padding: 10 }}>Hujjat yo'q</div>
              ) : (c.documents || []).map(d => {
                const ext = d.name.split(".").pop().toUpperCase();
                return (
                  <div key={d.id} style={{
                    display: "flex", alignItems: "center", gap: 9,
                    padding: "8px 12px", marginBottom: 6,
                    borderRadius: 7, background: C.bg, border: `1px solid ${C.borderLight}`,
                    cursor: "pointer",
                  }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: 7,
                      background: `${C.primary}12`, color: C.primary,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 9.5, fontWeight: 800,
                    }}>{ext.slice(0,3)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: C.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</div>
                      <div style={{ fontSize: 10.5, color: C.textMuted, fontFamily: "monospace" }}>{d.kb_size} KB</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <SectionTitle>Ijrochi</SectionTitle>
              <div style={{
                padding: 14, borderRadius: 9,
                background: `linear-gradient(135deg, ${C.primary}08, ${C.cyan}05)`,
                border: `1px solid ${C.borderLight}`,
              }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: C.textPrimary, marginBottom: 6 }}>{c.executor?.organization?.name}</div>
                <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.7 }}>
                  ★ {Number(c.executor?.rating || 0).toFixed(1)}<br />
                  📞 <span style={{ fontFamily: "monospace", color: C.textPrimary }}>{c.executor?.organization?.phone || "—"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function StatCard({ l, v, sub, c, progress, delayed }) {
  return (
    <div style={{
      padding: 14, borderRadius: 9,
      background: "white",
      border: `1px solid ${C.borderLight}`,
      boxShadow: "0 1px 2px rgba(15,23,42,.04)",
    }}>
      <div style={{
        fontSize: 10.5, fontWeight: 700, color: c, letterSpacing: .4,
        textTransform: "uppercase", marginBottom: 5,
      }}>{l}</div>
      <div style={{
        fontFamily: "'Space Grotesk',sans-serif",
        fontSize: 18, fontWeight: 800, color: C.textPrimary,
      }}>{v}</div>
      {sub && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4, fontWeight: 600 }}>{sub}</div>}
      {progress != null && <div style={{ marginTop: 6 }}><RBar v={progress} delayed={delayed} /></div>}
    </div>
  );
}

function Modal({ children, onClose, maxWidth = 720 }) {
  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{
      position: "fixed", inset: 0, zIndex: 9000,
      background: "rgba(15,23,42,.55)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 22, animation: "fadeIn .2s ease both",
    }}>
      <div style={{
        background: "white", borderRadius: 12, width: "100%", maxWidth,
        maxHeight: "92vh", display: "flex", flexDirection: "column",
        boxShadow: "0 20px 50px rgba(0,0,0,.2)", overflow: "hidden",
      }}>{children}</div>
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <h3 style={{
      fontSize: 11, fontWeight: 700, color: C.textMuted,
      letterSpacing: .5, textTransform: "uppercase", marginBottom: 10,
    }}>{children}</h3>
  );
}

const btnGhost = {
  display: "inline-flex", alignItems: "center", gap: 6,
  padding: "8px 14px",
  background: "white", color: C.textPrimary,
  border: `1px solid ${C.border}`, borderRadius: 7,
  fontSize: 12.5, fontWeight: 600, cursor: "pointer",
};
const closeBtn = {
  width: 30, height: 30, borderRadius: 7,
  background: C.bg, border: `1px solid ${C.border}`,
  cursor: "pointer", color: C.textMuted,
  display: "flex", alignItems: "center", justifyContent: "center",
};
