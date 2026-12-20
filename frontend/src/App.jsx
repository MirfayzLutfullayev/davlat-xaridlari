import { useEffect, useState } from "react";
import { C } from "./theme/colors";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { PAGES, HOME_BY_ROLE } from "./data/menu";

import LoginPage from "./LoginPage";
import { DashboardPage }       from "./pages/DashboardPage";
import { ProfilePage }         from "./pages/ProfilePage";
import { VendorsPage }         from "./pages/VendorsPage";
import { ContractsPage }       from "./pages/ContractsPage";
import { AIPage }              from "./pages/AIPage";
import { IncomingRequestsPage } from "./pages/IncomingRequestsPage";
import { AlertsPage }          from "./pages/AlertsPage";

import { isLoggedIn, getUser, logout, refreshMe } from "./utils/auth";

export default function App() {
  const [user, setUser]       = useState(() => isLoggedIn() ? getUser() : null);
  const [route, setRoute]     = useState(() => {
    const u = isLoggedIn() ? getUser() : null;
    return u ? (HOME_BY_ROLE[u.role] || "/") : "/";
  });
  const [sidebarOpen, setOpen] = useState(true);

  useEffect(() => {
    if (isLoggedIn() && !user) {
      refreshMe().then(setUser).catch(() => { logout(); setUser(null); });
    }
  }, [user]);

  const handleLogin  = (u) => { setUser(u); setRoute(HOME_BY_ROLE[u.role] || "/"); };
  const handleLogout = ()  => { logout(); setUser(null); setRoute("/"); };

  if (!user) return <LoginPage onLogin={handleLogin} />;

  const renderPage = () => {
    const props = { user, setRoute };
    if (route === PAGES.dashboard.key)  return <DashboardPage {...props} />;
    if (route === PAGES.profile.key)    return <ProfilePage {...props} />;
    if (route === PAGES.vendors.key)    return <VendorsPage {...props} />;
    if (route === PAGES.contracts.key)  return <ContractsPage {...props} />;
    if (route === PAGES.ai.key)         return <AIPage {...props} />;
    if (route === PAGES.incoming.key)   return <IncomingRequestsPage {...props} />;
    if (route === PAGES.alerts.key || route === PAGES.monitor.key) return <AlertsPage {...props} />;
    return <DashboardPage {...props} />;
  };

  return (
    <div style={{
      display: "flex", height: "100vh",
      background: C.bg,
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      overflow: "hidden",
    }}>
      {sidebarOpen && (
        <Sidebar
          route={route}
          setRoute={setRoute}
          user={user}
          onLogout={handleLogout}
        />
      )}
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        overflow: "hidden", minWidth: 0,
      }}>
        <Header
          route={route}
          onToggle={() => setOpen(p => !p)}
          user={user}
        />
        <div style={{ flex: 1, overflowY: "auto" }} className="fade-in">
          {renderPage()}
        </div>
      </div>
    </div>
  );
}
