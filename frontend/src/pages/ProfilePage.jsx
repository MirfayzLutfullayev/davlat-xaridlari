import { useEffect, useState } from "react";
import {
  Building2, Phone, Mail, MapPin, User, Award, Package,
  CheckCircle2, FileText, TrendingUp, AlertTriangle, Briefcase,
  Inbox, Calendar,
} from "lucide-react";

import { C } from "../theme/colors";
import { Card, CHead } from "../components/Card";
import { KPI } from "../components/KPI";
import { Badge, RBar, Stars } from "../components/Badge";
import { tblWrap, TH, THl, TD, TDl } from "../styles/table";
import { vendorsAPI, contractsAPI, procurementAPI, ROLES } from "../utils/api";

function fmtSum(n) {
  const v = Number(n) || 0;
  if (v >= 1e12) return (v/1e12).toFixed(2) + " trln";
  if (v >= 1e9)  return (v/1e9).toFixed(2)  + " mlrd";
  if (v >= 1e6)  return (v/1e6).toFixed(0)  + " mln";
  return v.toLocaleString("uz-UZ");
}
function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });
}

export const ProfilePage = ({ user, setRoute }) => {
  if (user?.role === ROLES.SELLER) return <SellerProfile user={user} setRoute={setRoute} />;
  return <BuyerProfile user={user} setRoute={setRoute} />;
};

/* ───── BUYER ───── */
function BuyerProfile({ user, setRoute }) {
  const [contracts, setContracts] = useState([]);
  const [requests, setRequests]   = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      contractsAPI.list({ page_size: 100 }).then(d => d.results || d).catch(() => []),
      procurementAPI.myRequests({ page_size: 50 }).then(d => d.results || d).catch(() => []),
    ]).then(([c, r]) => {
      setContracts(c);
      setRequests(r);
    }).finally(() => setLoading(false));
  }, []);

  const org = user?.organization;
  const totalSum = contracts.reduce((s, c) => s + Number(c.sum), 0);
  const active   = contracts.filter(c => c.stage >= 4 && c.stage <= 5).length;
  const done     = contracts.filter(c => c.stage === 6).length;
  const delayed  = contracts.filter(c => c.delayed).length;

  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 14,
          background: `linear-gradient(135deg, ${C.primary}, ${C.cyan})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "white", boxShadow: `0 4px 14px ${C.primary}40`,
        }}><Building2 size={26} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{
            fontSize: 22, fontWeight: 800, color: C.textPrimary,
            fontFamily: "'Space Grotesk',sans-serif",
          }}>{org?.name || "Tashkilot biriktirilmagan"}</h1>
          {org && <p style={{ fontSize: 12.5, color: C.textMuted, marginTop: 4 }}>
            {org.legal_type} · {org.address}
          </p>}
        </div>
        <Badge s="Past"><span style={{ fontSize: 9 }}>Buyurtmachi</span></Badge>
      </div>

      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        <KPI label="JAMI SHARTNOMALAR" value={contracts.length} sub={fmtSum(totalSum) + " so'm"}
             icon={FileText} color={C.primary} />
        <KPI label="FAOL LOYIHALAR" value={active} sub={`${done} yakunlangan`}
             icon={Briefcase} color={C.cyan}
             pct={contracts.length ? Math.round(active / contracts.length * 100) : 0} />
        <KPI label="YAKUNLANGAN" value={done} sub="muvaffaqiyatli"
             icon={CheckCircle2} color={C.success} />
        <KPI label="KECHIKMOQDA" value={delayed}
             sub={delayed > 0 ? "e'tibor talab" : "muammo yo'q"}
             icon={AlertTriangle} color={delayed > 0 ? C.danger : C.success} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: 14, alignItems: "flex-start" }}>
        {/* Org details */}
        <Card>
          <CHead>Rekvizitlar</CHead>
          <div style={{ padding: 16 }}>
            {org ? <>
              <Row icon={Building2}  k="Tashkilot"  v={org.name} />
              <Row                   k="STIR"        v={org.stir} mono />
              <Row icon={Briefcase}  k="Maqomi"      v={org.legal_type} />
              <Row icon={MapPin}     k="Manzil"      v={org.address} />
              <Row                   k="Hudud"       v={org.region} />
              <Row icon={Phone}      k="Telefon"     v={org.phone || "—"} />
              <Row icon={Mail}       k="Email"       v={org.email || "—"} />
              <Row                   k="Veb-sayt"    v={org.website || "—"} />
              <Row icon={User}       k="Rahbar"      v={org.director} />

              <div style={{ height: 1, background: C.borderLight, margin: "14px 0" }} />
              <SectionTitle>Joriy foydalanuvchi</SectionTitle>
              <Row k="F.I.SH"  v={user?.full_name || user?.username} />
              <Row k="Lavozim" v={user?.position || "—"} />
              <Row k="Email"   v={user?.email} />
            </> : (
              <div style={{ padding: 30, textAlign: "center", color: C.textMuted, fontSize: 12.5 }}>
                Tashkilot biriktirilmagan. Admin orqali qo'shing.
              </div>
            )}
          </div>
        </Card>

        {/* Right column: Contracts + Requests */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card>
            <CHead right={
              contracts.length > 5 && (
                <button onClick={() => setRoute("/shartnomalar")} style={linkBtn}>
                  Barchasi →
                </button>
              )
            }>Mening shartnomalarim</CHead>
            {loading ? (
              <div style={{ padding: 40, textAlign: "center" }}><div className="spinner" /></div>
            ) : contracts.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", color: C.textMuted, fontSize: 12.5 }}>
                Hali shartnoma yo'q
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tblWrap}>
                  <thead>
                    <tr>
                      <th style={TH()}>№</th>
                      <th style={TH()}>Mavzu</th>
                      <th style={TH()}>Ijrochi</th>
                      <th style={TH({ textAlign: "right" })}>Summa</th>
                      <th style={TH()}>Holat</th>
                      <th style={THl({ minWidth: 130 })}>Ijro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contracts.slice(0, 8).map(c => (
                      <tr key={c.id}
                          onClick={() => setRoute("/shartnomalar")}
                          style={{ cursor: "pointer" }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                          onMouseLeave={e => (e.currentTarget.style.background = "white")}>
                        <td style={TD({ fontFamily: "monospace", color: C.primary, fontWeight: 700 })}>{c.no}</td>
                        <td style={TD({ fontWeight: 600, maxWidth: 200, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{c.subject}</td>
                        <td style={TD({ fontSize: 11.5, color: C.textMuted })}>{c.executor_name}</td>
                        <td style={TD({ textAlign: "right", fontWeight: 700 })}>{fmtSum(c.sum)}</td>
                        <td style={TD()}>
                          <Badge s={c.delayed ? "Kechikmoqda" : c.stage === 6 ? "Yakunlangan" : c.stage <= 2 ? "Yangi" : "Jarayonda"} />
                        </td>
                        <td style={TDl({ minWidth: 130 })}><RBar v={c.progress} delayed={c.delayed} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Umumiy tovar so'rovlari */}
          <Card>
            <CHead right={
              <button onClick={() => setRoute("/ai")} style={linkBtn}>
                Yangi so'rov +
              </button>
            }>
              <Inbox size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />
              Umumiy tovarlar bo'yicha so'rovlar
            </CHead>
            {loading ? (
              <div style={{ padding: 40, textAlign: "center" }}><div className="spinner" /></div>
            ) : requests.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", color: C.textMuted, fontSize: 12.5 }}>
                Hali so'rov yuborilmagan. <br />
                <button onClick={() => setRoute("/ai")} style={{ ...linkBtn, marginTop: 6 }}>
                  Birinchi so'rovni yarating →
                </button>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tblWrap}>
                  <thead>
                    <tr>
                      <th style={TH()}>So'rov №</th>
                      <th style={TH()}>Tovar/Xizmat</th>
                      <th style={TH({ textAlign: "right" })}>Miqdor</th>
                      <th style={TH({ textAlign: "right" })}>Byudjet</th>
                      <th style={TH()}>Muddat</th>
                      <th style={TH()}>Shoshilinch</th>
                      <th style={THl()}>Holat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.slice(0, 8).map(r => (
                      <tr key={r.id}
                          onClick={() => setRoute("/ai")}
                          style={{ cursor: "pointer" }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                          onMouseLeave={e => (e.currentTarget.style.background = "white")}>
                        <td style={TD({ fontFamily: "monospace", color: C.primary, fontWeight: 700, fontSize: 11.5 })}>{r.no}</td>
                        <td style={TD({ fontWeight: 600, maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{r.product_name}</td>
                        <td style={TD({ textAlign: "right", fontSize: 11.5 })}>{r.qty} {r.unit}</td>
                        <td style={TD({ textAlign: "right", fontWeight: 700, fontSize: 11.5 })}>
                          {fmtSum(r.budget_min)}–{fmtSum(r.budget_max)}
                        </td>
                        <td style={TD({ fontSize: 11.5, color: C.textMuted, whiteSpace: "nowrap" })}>
                          <Calendar size={11} style={{ display: "inline", marginRight: 4, verticalAlign: -1 }} />
                          {fmtDate(r.deadline)}
                        </td>
                        <td style={TD()}><UrgencyBadge u={r.urgency} /></td>
                        <td style={TDl()}>
                          <StatusBadge s={r.status} accepted={r.accepted_count} pending={r.pending_count} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ───── SELLER ───── */
function SellerProfile({ user }) {
  const [vendor, setVendor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    vendorsAPI.list({ search: user?.organization?.stir || "" })
      .then(d => {
        const list = d.results || d;
        const my = list.find(v => v.organization?.id === user?.organization?.id);
        if (my) return vendorsAPI.detail(my.id).then(setVendor);
        setErr("Sotuvchi profili topilmadi");
      })
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return (
    <div style={{ padding: 80, textAlign: "center" }}><div className="spinner" /></div>
  );

  if (err || !vendor) return (
    <div style={{ padding: 30 }}>
      <Card>
        <div style={{ padding: 40, textAlign: "center" }}>
          <AlertTriangle size={40} color={C.danger} style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>{err || "Profil topilmadi"}</div>
        </div>
      </Card>
    </div>
  );

  const r = Number(vendor.rating);

  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 14,
          background: `linear-gradient(135deg, ${C.success}, ${C.cyan})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "white", boxShadow: `0 4px 14px ${C.success}40`,
        }}><Building2 size={26} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{
            fontSize: 22, fontWeight: 800, color: C.textPrimary,
            fontFamily: "'Space Grotesk',sans-serif",
          }}>{vendor.organization.name}</h1>
          <p style={{ fontSize: 12.5, color: C.textMuted, marginTop: 4 }}>
            STIR: {vendor.organization.stir} · {vendor.organization.region}
          </p>
        </div>
        <Badge s="Bajarilgan"><span style={{ fontSize: 9 }}>Sotuvchi</span></Badge>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        <KPI label="REYTING" value={r.toFixed(1) + " ★"} sub="AI baholash" icon={Award} color={C.warning} />
        <KPI label="SHARTNOMALAR" value={vendor.contracts_done} sub="bajarilgan" icon={FileText} color={C.primary} />
        <KPI label="O'Z VAQTIDA" value={vendor.completion_rate + "%"} sub="ijro foizi"
             icon={CheckCircle2} color={C.success} pct={vendor.completion_rate} />
        <KPI label="SIFAT" value={Number(vendor.quality_score).toFixed(1)} sub="5 ballik tizim"
             icon={TrendingUp} color={C.cyan} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 14, alignItems: "flex-start" }}>
        <Card>
          <CHead>Tashkilot ma'lumotlari</CHead>
          <div style={{ padding: 16 }}>
            <Row icon={Building2} k="Nomi"     v={vendor.organization.name} />
            <Row                   k="STIR"     v={vendor.organization.stir} mono />
            <Row icon={MapPin}     k="Manzil"   v={vendor.organization.address} />
            <Row                   k="Hudud"    v={vendor.organization.region} />
            <Row icon={Phone}      k="Telefon"  v={vendor.organization.phone} />
            <Row icon={User}       k="Rahbar"   v={vendor.organization.director} />
          </div>
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card>
            <CHead right={<span style={{ fontSize: 11, color: C.textMuted }}>{vendor.products?.length || 0} ta</span>}>
              <Package size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />
              Tovar/xizmatlar katalogi
            </CHead>
            <div style={{ padding: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
              {(vendor.products || []).map(p => (
                <div key={p.id} style={{
                  padding: "12px 14px", borderRadius: 8,
                  background: C.bg, border: `1px solid ${C.borderLight}`,
                }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary }}>{p.name}</div>
                  <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 3 }}>
                    Narx: <b style={{ color: C.primary }}>{p.price_range || "—"}</b>
                  </div>
                </div>
              ))}
              {(vendor.products || []).length === 0 && <div style={{ gridColumn: "1/-1", padding: 30, textAlign: "center", color: C.textMuted, fontSize: 12 }}>Tovar yo'q</div>}
            </div>
          </Card>

          <Card>
            <CHead right={<span style={{ fontSize: 11, color: C.textMuted }}>{vendor.reviews?.length || 0} ta</span>}>
              Mijozlar sharhlari
            </CHead>
            <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}>
              {(vendor.reviews || []).length === 0 ? (
                <div style={{ padding: 30, textAlign: "center", color: C.textMuted, fontSize: 12 }}>Hali sharhlar yo'q</div>
              ) : (vendor.reviews || []).map(rev => (
                <div key={rev.id} style={{
                  padding: "11px 14px", borderRadius: 8,
                  background: C.bg, border: `1px solid ${C.borderLight}`,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: C.textPrimary }}>{rev.author}</span>
                    <Stars n={rev.stars} size={11} />
                  </div>
                  <div style={{ fontSize: 10.5, color: C.textMuted, marginBottom: 6, fontFamily: "monospace" }}>{fmtDate(rev.date)}</div>
                  <p style={{ fontSize: 12, color: C.textPrimary, lineHeight: 1.55 }}>{rev.text}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ icon: Icon, k, v, mono }) {
  return (
    <div style={{
      display: "flex", gap: 11, padding: "8px 0", fontSize: 12.5,
      borderBottom: `1px dashed ${C.borderLight}`,
      alignItems: "center",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, flex: "0 0 130px" }}>
        {Icon && <Icon size={13} color={C.textLight} />}
        <span style={{ color: C.textMuted, fontWeight: 600 }}>{k}</span>
      </div>
      <div style={{
        flex: 1, color: C.textPrimary, fontWeight: 500,
        fontFamily: mono ? "monospace" : "inherit",
      }}>{v}</div>
    </div>
  );
}

function StatusBadge({ s, accepted = 0, pending = 0 }) {
  const map = {
    draft:     { c: C.textMuted, t: "Loyiha" },
    sent:      { c: C.primary,   t: "Yuborildi" },
    in_review: { c: C.warning,   t: "Ko'rib chiqilmoqda" },
    awarded:   { c: C.success,   t: "G'olib aniqlandi" },
    cancelled: { c: C.danger,    t: "Bekor qilingan" },
  };
  const { c, t } = map[s] || map.draft;
  const sub = s === "sent" || s === "in_review"
    ? ` · ${accepted}✓ ${pending}…`
    : "";
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, color: c,
      background: c + "18", padding: "3px 8px", borderRadius: 6,
      whiteSpace: "nowrap",
    }}>{t}{sub}</span>
  );
}

function UrgencyBadge({ u }) {
  const map = {
    urgent: { c: C.danger,  t: "Shoshilinch" },
    high:   { c: C.warning, t: "Yuqori" },
    normal: { c: C.primary, t: "Oddiy" },
    low:    { c: C.textMuted, t: "Past" },
  };
  const { c, t } = map[u] || map.normal;
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, color: c,
      background: c + "18", padding: "3px 8px", borderRadius: 6,
      whiteSpace: "nowrap",
    }}>{t}</span>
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

const linkBtn = {
  background: "none", border: "none",
  color: C.primary, cursor: "pointer",
  fontSize: 11.5, fontWeight: 600, padding: 4,
};
