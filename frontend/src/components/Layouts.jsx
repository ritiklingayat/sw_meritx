import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  GraduationCap,
  ClipboardList,
  BarChart3,
  Trophy,
  Wallet,
  LogOut,
  Menu,
  X,
  BookOpen,
  Users,
  Settings,
  ShieldCheck,
  CreditCard,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  FileSpreadsheet,
  Video,
  ListChecks,
  Sparkles,
} from "lucide-react";
import Brand from "./Brand";
import { useAuth } from "../context/AuthContext";
import "./Layouts.css";

export const routes = {
  student: [
    ["/student", "Dashboard", LayoutDashboard],
    ["/student/browse", "Available Exams", BookOpen],
    ["/student/exams", "My Exams", ClipboardList],
    ["/student/results", "Previous Exams", BarChart3],
    ["/student/leaderboard", "Leaderboard", Trophy],
    ["/student/wallet", "Wallet", Wallet],
    ["/student/profile", "Profile", Settings],
  ],
  teacher: [
    ["/teacher", "Dashboard", LayoutDashboard],
    ["/teacher/courses", "Assigned Exams", ClipboardList],
    ["/teacher/profile", "Faculty Profile", Settings],
    ["/teacher/import", "Import Question Bank", BookOpen],
    ["/teacher/questions", "Question Bank", BookOpen],
    ["/teacher/papers", "My Papers", ClipboardList],
  ],
  admin: [
    ["/admin", "Dashboard", LayoutDashboard],
    ["/admin/students", "Students", Users],
    ["/admin/exams", "Exams", ClipboardList],
    ["/admin/question-banks", "Question Banks", BookOpen],
    ["/admin/registrations", "Registrations", ListChecks],
    ["/admin/transactions", "Wallet Transactions", Wallet],
    ["/admin/results", "Results", BarChart3],
    ["/admin/leaderboards", "Leaderboards", Trophy],
    ["/admin/proctoring", "Proctoring", Video],
    ["/admin/configuration", "Settings", Settings],
  ],
  superadmin: [
    ["/superadmin", "Finance & Master Wallet", Wallet],
    ["/admin/proctoring", "Live Proctoring", Video],
    ["/superadmin/wallets", "Student Wallets", Users],
    ["/superadmin/withdrawals", "Withdrawals Workflow", ArrowUpRight],
    ["/superadmin/reports", "Financial Reports", FileSpreadsheet],
    ["/superadmin/payments", "Transactions", CreditCard],
    ["/superadmin/audit", "Audit Log", ShieldCheck],
    ["/admin/exams", "Exam Operations", ClipboardList],
  ],
};

const examDropdownLinks = [
  { label: "All Examinations", sub: "Browse full MeritX catalog", to: "/exams" },
  { label: "JEE Main & Advanced", sub: "Physics, Chemistry & Maths", to: "/exams?type=JEE" },
  { label: "NEET UG Medical", sub: "NCERT Biology, Physics & Chem", to: "/exams?type=NEET" },
  { label: "Technical Assessments", sub: "Java, OOP & Data Structures", to: "/exams?type=Technical" },
];

export function SiteHeader() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const dropdownRef = useRef(null);

  const close = () => {
    setOpen(false);
    setDropdownOpen(false);
  };

  useEffect(() => {
    close();
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / max) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") {
        close();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <div className="site-header-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" onClick={close} className="header-brand-link">
            <Brand />
          </Link>

          <nav
            className={open ? "nav-links expanded" : "nav-links"}
            aria-label="Primary navigation"
          >
            <div className="nav-dropdown-wrap" ref={dropdownRef}>
              <button
                type="button"
                className={`nav-pill-btn ${dropdownOpen ? "active" : ""}`}
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((prev) => !prev)}
              >
                Exams <ChevronDown size={14} className={dropdownOpen ? "rotated" : ""} />
              </button>
              {dropdownOpen && (
                <div className="nav-dropdown-menu" role="menu">
                  {examDropdownLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      className="nav-dropdown-item"
                      onClick={close}
                    >
                      <strong>{item.label}</strong>
                      <small>{item.sub}</small>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <a onClick={close} href="/#offerings">
              Mock Series
            </a>
            <a onClick={close} href="/#cbt-mode">
              CBT Mode
            </a>
            <a onClick={close} href="/#features">
              What We Offer
            </a>

            <div className="nav-mobile-only-actions">
              {user ? (
                <Link className="btn btn-primary small" to={"/" + user.role} onClick={close}>
                  Open Dashboard <ArrowUpRight size={15} />
                </Link>
              ) : (
                <>
                  <Link className="btn btn-outline small" to="/login" onClick={close}>
                    Student Login
                  </Link>
                  <Link className="btn btn-primary small" to="/register" onClick={close}>
                    Enroll Now <ArrowUpRight size={15} />
                  </Link>
                </>
              )}
            </div>
          </nav>

          <div className="header-actions">
            {user ? (
              <Link className="btn btn-primary small header-cta-btn" to={"/" + user.role}>
                Dashboard <ArrowUpRight size={15} />
              </Link>
            ) : (
              <>
                <Link className="subtle-link" to="/login">
                  Login / Register
                </Link>
                <Link className="btn btn-primary small header-cta-btn" to="/exams">
                  Explore Exams <ArrowUpRight size={14} />
                </Link>
              </>
            )}
            <button
              type="button"
              className="mobile-trigger"
              aria-expanded={open}
              aria-label="Toggle navigation"
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        <div
          className="header-scroll-bar"
          style={{ width: `${scrollProgress}%` }}
          aria-hidden="true"
        />
      </header>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Brand />
            <p>
              A focused JEE, NEET, and Technical mock examination platform designed
              around real CBT practice, transparent scoring, and smart review.
            </p>
            <button
              type="button"
              className="footer-ai-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("meritx:open-chatbot"))}
            >
              <Sparkles size={14} aria-hidden="true" /> Ask Smart MeritX Assistant
            </button>
          </div>

          <div className="footer-col">
            <h4>Examinations</h4>
            <Link to="/exams">All Examinations</Link>
            <Link to="/exams?type=JEE">JEE Main & Advanced</Link>
            <Link to="/exams?type=NEET">NEET UG Medical</Link>
            <Link to="/exams?type=Technical">Technical Assessments</Link>
          </div>

          <div className="footer-col">
            <h4>Platform</h4>
            <a href="/#cbt-mode">NTA-Style CBT Mode</a>
            <a href="/#offerings">Featured Test Series</a>
            <a href="/#features">Platform Capabilities</a>
            <a href="/#contact">FAQ & Support</a>
          </div>

          <div className="footer-col">
            <h4>Portals</h4>
            <Link to="/login">Student Login</Link>
            <Link to="/register">Student Registration</Link>
            <Link to="/teacher">Faculty Portal</Link>
            <Link to="/admin">Admin Console</Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Meritx. Learn. Practice. Rise.</span>
          <span>
            Educational practice platform · Not affiliated with NTA or IITs · Demo
            wallet & illustrative pricing
          </span>
        </div>
      </div>
    </footer>
  );
}

export function Shell({ children, title, kicker, description, action }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [mobile, setMobile] = useState(false);
  const links = routes[user?.role] || routes.student;
  return (
    <div className="app-shell">
      <aside className={"app-sidebar " + (mobile ? "show" : "")}>
        <Link to="/" className="sidebar-brand">
          <Brand />
        </Link>
        <div className="sidebar-label">
          {user?.role === "superadmin"
            ? "FINANCE CONSOLE"
            : (user?.role || "student").toUpperCase() + " PORTAL"}
        </div>
        <div className="side-nav">
          {links.map(([href, name, Icon]) => (
            <NavLink
              key={href}
              to={href}
              end
              className={({ isActive }) =>
                "side-link " + (isActive ? "active" : "")
              }
              onClick={() => setMobile(false)}
            >
              <Icon size={18} />
              {name}
            </NavLink>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon">
              <GraduationCap size={20} />
            </span>
            <strong>Keep rising.</strong>
            <p>Every mock brings you one step closer.</p>
          </div>
          <button
            className="side-link logout"
            onClick={() => {
              logout();
              nav("/");
            }}
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>
      {mobile && (
        <div className="mobile-shade" onClick={() => setMobile(false)} />
      )}
      <div className="app-main">
        <header className="app-topbar">
          <button
            className="mobile-trigger"
            aria-label="Open workspace navigation"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            <Link to="/">Meritx</Link>
            <ChevronRight size={14} />
            <span>{user?.role === "superadmin" ? "Finance" : user?.role}</span>
          </div>
          <div className="topbar-right">
            <span className="demo-pill">
              <span /> Browser-local demo
            </span>
            <div className="avatar">{user?.name?.charAt(0) || "M"}</div>
            <div className="top-user">
              <strong>{user?.name}</strong>
              <small>{user?.role}</small>
            </div>
            <button
              className="btn btn-outline small topbar-signout-btn"
              onClick={() => {
                logout();
                nav("/");
              }}
              title="Sign out of your workspace"
            >
              <LogOut size={14} />
              <span className="topbar-signout-text">Sign out</span>
            </button>
          </div>
        </header>
        <main className="app-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{kicker || "YOUR WORKSPACE"}</span>
              <h1>{title}</h1>
              {description && <p>{description}</p>}
            </div>
            {action && <div className="page-action">{action}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function Stat({ icon: Icon, label, value, delta, tone = "blue" }) {
  return (
    <div className="stat-card">
      <div className={"stat-symbol " + tone}>
        <Icon size={21} />
      </div>
      <span className="muted-label">{label}</span>
      <strong>{value}</strong>
      {delta && <span className="stat-delta">{delta}</span>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="loading-state">
      <div className="spinner" />
      Loading your workspace...
    </div>
  );
}

export function Empty({
  title = "Nothing here yet",
  text = "Items will appear here as you use the platform.",
}) {
  return (
    <div className="empty-state">
      <BookOpen size={33} />
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
