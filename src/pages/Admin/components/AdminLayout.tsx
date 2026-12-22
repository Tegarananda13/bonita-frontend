import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { LuShieldCheck, LuWrench } from "react-icons/lu";
import bonitaLogo from "../../../assets/logo-bonita-official.jpg";
import "./AdminLayout.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: string[];
}

const navItems: NavItem[] = [
  {
    to: "/admin/dashboard",
    label: "Dashboard",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <rect width="7" height="9" x="3" y="3" rx="1" />
        <rect width="7" height="5" x="14" y="3" rx="1" />
        <rect width="7" height="9" x="14" y="12" rx="1" />
        <rect width="7" height="5" x="3" y="16" rx="1" />
      </svg>
    ),
  },
  {
    to: "/admin/paket",
    label: "Paket Umrah",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      </svg>
    ),
  },
  {
    to: "/admin/pendaftaran",
    label: "Pendaftaran",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: "/admin/pembayaran",
    label: "Pembayaran",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <rect width="20" height="14" x="2" y="5" rx="2" />
        <line x1="2" x2="22" y1="10" y2="10" />
      </svg>
    ),
  },
  {
    to: "/admin/dokumen",
    label: "Dokumen",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
        <path d="M10 9H8M16 13H8M16 17H8" />
      </svg>
    ),
  },
  // Administration Manager only
  {
    to: "/admin/verifikasi",
    label: "Verifikasi Pendaftaran",
    roles: ["owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    to: "/admin/manajemen-admin",
    label: "Manajemen Admin",
    roles: ["owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6M22 11h-6" />
      </svg>
    ),
  },
  {
    to: "/admin/laporan",
    label: "Laporan & Rekapitulasi",
    roles: ["owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  // Pengaduan
  {
    to: "/admin/pengaduan",
    label: "Pengaduan",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
  },
  // Ulasan Jamaah
  {
    to: "/admin/ulasan",
    label: "Ulasan Jamaah",
    roles: ["admin", "owner", "manager", "administration_manager"],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
];

// ─────────────────────────────────────────────────────────────────

const pageTitle: Record<string, string> = {
  "/admin/dashboard": "Dashboard",
  "/admin/verifikasi": "Verifikasi Pendaftaran",
  "/admin/paket": "Paket Umrah",
  "/admin/pendaftaran": "Pendaftaran",
  "/admin/pembayaran": "Pembayaran",
  "/admin/dokumen": "Dokumen",
  "/admin/manajemen-admin": "Manajemen Admin",
  "/admin/pengaduan": "Pengaduan",
  "/admin/ulasan": "Ulasan Jamaah",
  "/admin/laporan": "Laporan & Rekapitulasi",
};

const AdminLayout = () => {
  const { role, nama, logout, token } = useAuth();
  const navigate = useNavigate();
  const [badgeDokumen, setBadgeDokumen] = useState(0);
  const [badgePembayaran, setBadgePembayaran] = useState(0);
  const [badgePengaduan, setBadgePengaduan] = useState(0);
  const [badgeVerifikasi, setBadgeVerifikasi] = useState(0);

  // Fetch jumlah data menunggu untuk badge sidebar
  const fetchBadges = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/badges`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBadgeDokumen(Number(res.data?.dokumen ?? 0));
      setBadgePembayaran(Number(res.data?.pembayaran ?? 0));
      setBadgePengaduan(Number(res.data?.pengaduan ?? 0));
      setBadgeVerifikasi(Number(res.data?.verifikasi_manager ?? 0));
    } catch {
      // Fallback ke endpoint individual
      try {
        const [dokRes, bayarRes, pengRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/admin/dokumen/pending`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${API_BASE_URL}/admin/pembayaran/pending`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${API_BASE_URL}/admin/pengaduan`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        setBadgeDokumen(Number(dokRes.data?.count_menunggu ?? dokRes.data?.total ?? dokRes.data?.data?.length ?? 0));
        setBadgePembayaran(Number(bayarRes.data?.count_menunggu ?? bayarRes.data?.total ?? bayarRes.data?.data?.length ?? 0));
        setBadgePengaduan(Number(pengRes.data?.count_menunggu ?? 0));
      } catch {
        /* silent */
      }
    }
  }, [token]);

  useEffect(() => {
    fetchBadges();
    // Refresh interval setiap 30 detik
    const interval = setInterval(fetchBadges, 30000);

    const handleRefresh = () => {
      fetchBadges();
    };
    window.addEventListener("admin-badge-refresh", handleRefresh);

    return () => {
      clearInterval(interval);
      window.removeEventListener("admin-badge-refresh", handleRefresh);
    };
  }, [fetchBadges]);

  const currentPath = window.location.pathname;
  const title = Object.entries(pageTitle).find(([key]) =>
    currentPath.startsWith(key)
  )?.[1] ?? "Admin";

  const handleLogout = () => {
    logout();
    navigate("/admin/login", { replace: true });
  };

  const visibleNavItems = navItems.filter((item) =>
    role ? item.roles.includes(role) : false
  );

  const isManager = role === "owner" || role === "manager" || role === "administration_manager";
  const displayName = nama || (isManager ? "Administration Manager" : "Administrator");
  const roleLabel = isManager ? "Administration Manager" : "Admin";

  return (
    <div className="admin-layout">
      {/* ── Sidebar ── */}
      <aside className="admin-sidebar">
        {/* Brand */}
        <div className="sidebar-brand">
          <img src={bonitaLogo} alt="Bonita Umrah Logo" className="sidebar-brand-logo-img" />
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-name">Bonita Umrah</div>
            <div className="sidebar-brand-sub">Admin Portal</div>
          </div>
        </div>

        {/* Role badge */}
        <div className="sidebar-role-badge">
          <div className="sidebar-role-dot" />
          <div className="sidebar-role-info">
            <div className="sidebar-role-name" title={displayName}>
              {displayName}
            </div>
            <div className="sidebar-role-label">{roleLabel}</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          <div className="sidebar-nav-section">
            <div className="sidebar-nav-label">Menu</div>
            {visibleNavItems
              .filter((item) => item.roles.includes("admin"))
              .map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `sidebar-nav-item ${isActive ? "active" : ""}`
                  }
                >
                  <span className="sidebar-nav-icon">{item.icon}</span>
                  {item.label}
                  {item.to === "/admin/pembayaran" && badgePembayaran > 0 && (
                    <span className="sidebar-badge">{badgePembayaran}</span>
                  )}
                  {item.to === "/admin/dokumen" && badgeDokumen > 0 && (
                    <span className="sidebar-badge">{badgeDokumen}</span>
                  )}
                  {item.to === "/admin/pengaduan" && badgePengaduan > 0 && (
                    <span className="sidebar-badge sidebar-pengaduan-badge">{badgePengaduan}</span>
                  )}
                </NavLink>
              ))}
          </div>

          {/* Administration Manager section */}
          {isManager && (
            <div className="sidebar-nav-section">
              <div className="sidebar-nav-label">Administration Manager</div>
              {navItems
                .filter((item) => !item.roles.includes("admin"))
                .map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `sidebar-nav-item ${isActive ? "active" : ""}`
                    }
                  >
                    <span className="sidebar-nav-icon">{item.icon}</span>
                    {item.label}
                    {item.to === "/admin/verifikasi" && badgeVerifikasi > 0 && (
                      <span className="sidebar-badge sidebar-pengaduan-badge">{badgeVerifikasi}</span>
                    )}
                  </NavLink>
                ))}
            </div>
          )}
        </nav>

        {/* Logout */}
        <div className="sidebar-footer">
          <button className="sidebar-logout-btn" onClick={handleLogout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="admin-main">
        {/* Top bar */}
        <header className="admin-topbar">
          <span className="admin-topbar-title">{title}</span>
          <div className="admin-topbar-right">
            <div className={`admin-role-chip ${isManager ? "role-chip-owner" : "role-chip-admin"}`}>
              {isManager ? (
                <>
                  <LuShieldCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Administration Manager</span>
                </>
              ) : (
                <>
                  <LuWrench size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Admin</span>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="admin-content">
          <Outlet context={{ fetchBadges, badgeDokumen, badgePembayaran, badgePengaduan, badgeVerifikasi }} />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
