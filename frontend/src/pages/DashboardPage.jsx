import { useEffect, useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  TrendingUp, FileText, Building2, Brain, AlertTriangle,
  CheckCircle2, Clock, ArrowRight, Inbox, Target,
} from "lucide-react";

import { C } from "../theme/colors";
import { Card, CHead, CBody } from "../components/Card";
import { KPI } from "../components/KPI";
import { Badge, RBar, Stars } from "../components/Badge";
import { tblWrap, TH, THl, TD, TDl } from "../styles/table";

import { contractsAPI, vendorsAPI, procurementAPI, ROLES } from "../utils/api";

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
  return new Date(d).toLocaleDateString("uz-UZ", { year:"numeric", month:"short", day:"numeric" });
}

const SECTOR_LABELS = {
  build:"Qurilish", it:"IT", med:"Tibbiyot", edu:"Ta'lim",
  food:"Oziq-ovqat", trans:"Transport", office:"Ofis",
};

const SECTOR_COLORS = {
  build:"#2563EB", it:"#06B6D4", med:"#10B981", edu:"#8B5CF6",
  food:"#F59E0B", trans:"#EF4444", office:"#EC4899",
};

export const DashboardPage = ({ user, setRoute }) => {
  const [contracts, setContracts] = useState([]);
  const [vendors, setVendors]     = useState([]);
  const [requests, setRequests]   = useState([]);
  const [alerts, setAlerts]       = useState([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [c, v, a] = await Promise.all([
          contractsAPI.list({ page_size: 100 }).catch(() => ({ results: [] })),
          vendorsAPI.list({ page_size: 100 }).catch(() => ({ results: [] })),
          procurementAPI.alerts().catch(() => ({ results: [] })),
        ]);
        setContracts(c.results || c);
        setVendors(v.results || v);
        setAlerts(a.results || a);
        try {
          const r = await procurementAPI.myRequests({ page_size: 50 });
          setRequests(r.results || r);
        } catch {/* no permission */}
      } finally { setLoading(false); }
    })();
  }, []);

  const totalSum   = contracts.reduce((s, c) => s + Number(c.sum), 0);
  const activeN    = contracts.filter(c => c.stage >= 4 && c.stage <= 5).length;
  const doneN      = contracts.filter(c => c.stage === 6).length;
  const delayedN   = contracts.filter(c => c.delayed).length;
  const savings    = contracts.reduce((s, c) => s + (Number(c.start_price || 0) - Number(c.sum || 0)), 0);
  const highAlerts = alerts.filter(a => a.level === "high").length;

  // Sektor bo'yicha taqsimot
  const sectorDist = vendors.reduce((acc, v) => {
    acc[v.sector] = (acc[v.sector] || 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(sectorDist).map(([k, v]) => ({
    name: SECTOR_LABELS[k] || k,
    value: v,
    color: SECTOR_COLORS[k] || "#94A3B8",
  }));

  // Oxirgi 6 oy — shartnomalar (mock-bar)
  const monthLabels = ["Noy", "Dek", "Yan", "Fev", "Mar", "Apr"];
  const trendData = monthLabels.map((m, i) => ({
    month: m,
    contracts: Math.max(2, Math.round((contracts.length / 6) + (Math.sin(i) * 2))),
    summa: Math.round((totalSum / 1e9) / 6 * (0.6 + Math.random() * 0.8)),
  }));

  const isSeller = user?.role === ROLES.SELLER;

  return (
    <div style={{
      padding: 22, display: "flex", flexDirection: "column", gap: 16,
      minHeight: "100%",
    }}>
      {/* WELCOME ROW */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 14, flexWrap: "wrap",
      }}>
        <div>
          <h1 style={{
            fontSize: 22, fontWeight: 800, color: C.textPrimary,
            fontFamily: "'Space Grotesk',sans-serif", marginBottom: 3,
          }}>
            Xush kelibsiz, {(user?.full_name || user?.username || "").split(" ")[0]}!
          </h1>
          <p style={{ fontSize: 12.5, color: C.textMuted }}>
            Bugun: {new Date().toLocaleDateString("uz-UZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
          {!isSeller && (
            <button onClick={() => setRoute("/ai")} style={btnPrimary}>
              <Brain size={15} /> Smart so'rov yuborish
            </button>
          )}
          <button onClick={() => setRoute(isSeller ? "/sorovlar" : "/shartnomalar")} style={btnGhost}>
            <FileText size={15} /> {isSeller ? "Kiruvchi so'rovlar" : "Shartnomalar"}
          </button>
        </div>
      </div>

      {/* KPI ROW */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
        <KPI label="JAMI SHARTNOMALAR" value={contracts.length} sub={fmtSum(totalSum)}
             icon={FileText} color={C.primary} />
        <KPI label="FAOL LOYIHALAR" value={activeN} sub={`${doneN} bajarilgan`}
             icon={Target} color={C.cyan}
             pct={contracts.length > 0 ? Math.round(activeN / contracts.length * 100) : 0} />
        <KPI label="KECHIKMOQDA" value={delayedN} sub={delayedN > 0 ? "e'tibor talab qiladi" : "muammo yo'q"}
             icon={AlertTriangle} color={delayedN > 0 ? C.danger : C.success} />
        <KPI label="TEJAMKORLIK" value={fmtSum(savings)} sub="boshlang'ich narxdan"
             icon={TrendingUp} color={C.success} />
      </div>

      {/* CHARTS ROW */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14 }}>
        <Card>
          <CHead right={<span style={{ fontSize: 11, color: C.textMuted }}>Oxirgi 6 oy</span>}>
            Shartnomalar dinamikasi
          </CHead>
          <div style={{ padding: "8px 8px 12px" }}>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trendData} margin={{ top: 12, right: 14, bottom: 0, left: -12 }}>
                <defs>
                  <linearGradient id="grad-c" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={C.primary} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={C.primary} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="grad-s" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={C.cyan} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={C.cyan} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: C.textMuted }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: C.textMuted }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{
                  fontSize: 12, borderRadius: 8, border: `1px solid ${C.border}`,
                  boxShadow: "0 4px 12px rgba(0,0,0,.05)",
                }} />
                <Legend wrapperStyle={{ fontSize: 11.5 }} iconSize={10} />
                <Area type="monotone" dataKey="contracts" stroke={C.primary} fill="url(#grad-c)"
                      strokeWidth={2} name="Shartnomalar" />
                <Area type="monotone" dataKey="summa"     stroke={C.cyan} fill="url(#grad-s)"
                      strokeWidth={2} name="Summa (mlrd so'm)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CHead>Sotuvchilar — soha bo'yicha</CHead>
          <div style={{ padding: "10px 10px 0" }}>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%"
                     outerRadius={75} innerRadius={42}
                     dataKey="value" paddingAngle={2}
                     label={({ value }) => value}
                     labelLine={false}>
                  {pieData.map((e, i) => (
                    <Cell key={i} fill={e.color} stroke="white" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{
            padding: "8px 16px 14px",
            borderTop: `1px solid ${C.borderLight}`,
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 10px", fontSize: 11.5,
          }}>
            {pieData.map(p => (
              <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
                <span style={{ color: C.textMuted, flex: 1 }}>{p.name}</span>
                <b style={{ color: C.textPrimary }}>{p.value}</b>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* TABLES ROW */}
      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 14 }}>
        {/* Recent contracts */}
        <Card>
          <CHead right={
            <button onClick={() => setRoute("/shartnomalar")} style={linkBtn}>
              Barchasi <ArrowRight size={12} />
            </button>
          }>
            So'nggi shartnomalar
          </CHead>
          <div style={{ overflowX: "auto" }}>
            {loading ? <Spinner /> : contracts.length === 0 ? (
              <Empty text="Hozircha shartnoma yo'q" />
            ) : (
              <table style={tblWrap}>
                <thead>
                  <tr>
                    <th style={TH()}>№</th>
                    <th style={TH()}>Mavzu</th>
                    <th style={TH()}>Ijrochi</th>
                    <th style={TH({ textAlign:"right" })}>Summa</th>
                    <th style={TH()}>Holat</th>
                    <th style={THl()}>Ijro</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.slice(0, 6).map(c => (
                    <tr key={c.id}
                        style={{ cursor: "pointer" }}
                        onClick={() => setRoute("/shartnomalar")}
                        onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                        onMouseLeave={e => (e.currentTarget.style.background = "white")}>
                      <td style={TD({ color: C.primary, fontWeight: 700, fontFamily: "monospace", fontSize: 11 })}>{c.no}</td>
                      <td style={TD({ maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{c.subject}</td>
                      <td style={TD({ fontSize: 11.5, color: C.textMuted })}>{c.executor_name}</td>
                      <td style={TD({ textAlign: "right", fontWeight: 700 })}>{fmtSum(c.sum)}</td>
                      <td style={TD()}>
                        <Badge s={c.delayed ? "Kechikmoqda" : c.stage === 6 ? "Yakunlangan" : c.stage <= 2 ? "Yangi" : "Jarayonda"} />
                      </td>
                      <td style={TDl({ minWidth: 140 })}><RBar v={c.progress} delayed={c.delayed} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* AI alerts feed */}
        <Card>
          <CHead right={
            highAlerts > 0 && (
              <Badge s="Yuqori"><AlertTriangle size={10} />{highAlerts}</Badge>
            )
          }>
            AI ogohlantirishlar
          </CHead>
          <div style={{ padding: "10px 12px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
            {loading ? <Spinner /> : alerts.length === 0 ? (
              <Empty text="Ogohlantirishlar yo'q" />
            ) : alerts.slice(0, 5).map(a => (
              <AlertItem key={a.id} alert={a} />
            ))}
            {alerts.length > 5 && (
              <button onClick={() => setRoute("/ai")} style={{
                ...linkBtn, alignSelf: "center", marginTop: 6,
              }}>
                Hammasini ko'rish ({alerts.length}) <ArrowRight size={12} />
              </button>
            )}
          </div>
        </Card>
      </div>

      {/* MY REQUESTS / TOP VENDORS */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {!isSeller && requests.length > 0 ? (
          <Card>
            <CHead right={<span style={{ fontSize: 11, color: C.textMuted }}>{requests.length} ta</span>}>
              <Inbox size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />
              Mening so'rovlarim
            </CHead>
            <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
              {requests.slice(0, 4).map(r => (
                <div key={r.id} style={{
                  padding: "10px 12px",
                  border: `1px solid ${C.borderLight}`, borderRadius: 8,
                  background: C.bg,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 6 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 11, fontFamily: "monospace", color: C.primary, fontWeight: 700, marginBottom: 2 }}>{r.no}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>{r.product_name}</div>
                    </div>
                    <span style={{ fontSize: 10.5, color: C.textMuted }}>{fmtDate(r.created_at)}</span>
                  </div>
                  <div style={{ display: "flex", gap: 6, fontSize: 10.5, flexWrap: "wrap" }}>
                    <span style={chip(C.success, "#D1FAE5")}>✓ {r.accepted_count}</span>
                    <span style={chip(C.danger, "#FEE2E2")}>✗ {r.declined_count}</span>
                    {r.pending_count > 0 && <span style={chip(C.purple, "#EDE9FE")}>⏳ {r.pending_count}</span>}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card>
            <CHead right={
              <button onClick={() => setRoute("/sotuvchilar")} style={linkBtn}>
                Barchasi <ArrowRight size={12} />
              </button>
            }>
              <Building2 size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />
              TOP sotuvchilar
            </CHead>
            <div style={{ overflowX: "auto" }}>
              {loading ? <Spinner /> : (
                <table style={tblWrap}>
                  <thead>
                    <tr>
                      <th style={TH()}>#</th>
                      <th style={TH()}>Tashkilot</th>
                      <th style={TH()}>Soha</th>
                      <th style={TH({ textAlign: "right" })}>Reyting</th>
                      <th style={THl({ textAlign: "right" })}>Ijro %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...vendors].sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 5).map((v, i) => (
                      <tr key={v.id} style={{ cursor: "pointer" }}
                          onClick={() => setRoute("/sotuvchilar")}
                          onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                          onMouseLeave={e => (e.currentTarget.style.background = "white")}>
                        <td style={TD({ color: C.textMuted, fontWeight: 700 })}>{i + 1}</td>
                        <td style={TD({ fontWeight: 600 })}>{v.organization?.name}</td>
                        <td style={TD({ fontSize: 11, color: C.textMuted })}>{SECTOR_LABELS[v.sector]}</td>
                        <td style={TD({ textAlign: "right" })}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Stars n={v.rating} size={10} />
                            <b>{Number(v.rating).toFixed(1)}</b>
                          </div>
                        </td>
                        <td style={TDl({ textAlign: "right", color: C.success, fontWeight: 700 })}>
                          {v.completion_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        )}

        <Card>
          <CHead>Loyiha bosqichlari</CHead>
          <div style={{ padding: "14px 16px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            {[
              { l: "Yangi",        v: contracts.filter(c => c.stage <= 2).length, c: C.primary },
              { l: "Faol",         v: activeN, c: C.cyan },
              { l: "Yakunlangan",  v: doneN,   c: C.success },
            ].map(s => (
              <div key={s.l} style={{
                padding: "14px 10px",
                background: `${s.c}10`,
                border: `1px solid ${s.c}30`,
                borderRadius: 10,
                textAlign: "center",
              }}>
                <div style={{
                  fontSize: 10, color: s.c, fontWeight: 700,
                  letterSpacing: .4, marginBottom: 4, textTransform: "uppercase",
                }}>{s.l}</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: s.c, lineHeight: 1 }}>{s.v}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: "0 16px 16px" }}>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={trendData} margin={{ top: 8, right: 6, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
                <Bar dataKey="contracts" fill={C.primary} radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

function AlertItem({ alert }) {
  const map = {
    high:   { c: C.danger,  bg: "#FEE2E2", icon: AlertTriangle },
    medium: { c: C.warning, bg: "#FEF3C7", icon: Clock },
    low:    { c: C.primary, bg: "#DBEAFE", icon: CheckCircle2 },
  };
  const m = map[alert.level] || map.low;
  const Icon = m.icon;
  return (
    <div style={{
      display: "flex", gap: 10, alignItems: "flex-start",
      padding: "10px 12px", borderRadius: 8,
      background: m.bg + "60",
      border: `1px solid ${m.bg}`,
    }}>
      <div style={{
        width: 30, height: 30, borderRadius: 8,
        background: m.bg,
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
      }}>
        <Icon size={15} color={m.c} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 11, fontWeight: 700, color: m.c,
          textTransform: "uppercase", letterSpacing: .3,
          marginBottom: 2,
          display: "flex", gap: 6, alignItems: "center",
        }}>
          {alert.type_label}
          {alert.contract_no && (
            <span style={{ fontFamily: "monospace", color: C.textMuted, fontSize: 10 }}>· {alert.contract_no}</span>
          )}
        </div>
        <div style={{ fontSize: 12, color: C.textPrimary, lineHeight: 1.5 }}>{alert.text}</div>
      </div>
      <div style={{ fontSize: 10, color: C.textMuted, whiteSpace: "nowrap" }}>{fmtDate(alert.detected_at)}</div>
    </div>
  );
}

const Spinner = () => (
  <div style={{ padding: 30, textAlign: "center" }}>
    <div className="spinner" />
  </div>
);
const Empty = ({ text }) => (
  <div style={{ padding: 30, textAlign: "center", color: C.textMuted, fontSize: 12 }}>{text}</div>
);

const btnPrimary = {
  display: "inline-flex", alignItems: "center", gap: 7,
  padding: "9px 16px",
  background: `linear-gradient(135deg, ${C.primary}, ${C.cyan})`,
  color: "white", border: "none", borderRadius: 8,
  fontSize: 12.5, fontWeight: 700, cursor: "pointer",
  boxShadow: "0 3px 10px rgba(37,99,235,.25)",
};
const btnGhost = {
  display: "inline-flex", alignItems: "center", gap: 7,
  padding: "9px 16px",
  background: "white", color: C.textPrimary,
  border: `1px solid ${C.border}`, borderRadius: 8,
  fontSize: 12.5, fontWeight: 600, cursor: "pointer",
};
const linkBtn = {
  display: "inline-flex", alignItems: "center", gap: 4,
  background: "none", border: "none", color: C.primary,
  cursor: "pointer", fontSize: 11.5, fontWeight: 600,
  padding: "4px 6px", borderRadius: 4,
};
const chip = (color, bg) => ({
  padding: "2px 8px", background: bg, color, fontWeight: 700,
  borderRadius: 12, fontSize: 10.5,
});
