import React, { useContext, useEffect, useState } from "react";
import Header from "../components/common/header";
import Sidebar from "../components/common/sidebar";
import Footer from "../components/common/footer";
import { Outlet, useNavigate } from "react-router-dom";
import AppToast from "../components/common/AppToast";
import { clearAuthSession, SESSION_TIMEOUT_MS } from "../services/authSession";
import { ThemeContext } from "../context/ThemeContext";

const AdminLayout = () => {
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { windowWidth } = useContext(ThemeContext);
  const isMobile = (windowWidth || window.innerWidth) <= 700;
  const [toast, setToast] = useState(sessionStorage.getItem("loginToast") || "");

  useEffect(() => {
    if (toast) sessionStorage.removeItem("loginToast");
  }, [toast]);

  useEffect(() => {
    if (!isMobile || !mobileMenuOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobile, mobileMenuOpen]);

  useEffect(() => {
    const touch = () => localStorage.setItem("lastActivityAt", String(Date.now()));
    const events = ["click", "keydown", "mousemove", "scroll", "touchstart"];
    events.forEach((eventName) => window.addEventListener(eventName, touch));
    touch();

    const timer = window.setInterval(() => {
      const lastActivity = Number(localStorage.getItem("lastActivityAt") || 0);
      if (Date.now() - lastActivity >= SESSION_TIMEOUT_MS) {
        clearAuthSession();
        navigate("/", { replace: true });
      }
    }, 1000);

    return () => {
      events.forEach((eventName) => window.removeEventListener(eventName, touch));
      window.clearInterval(timer);
    };
  }, [navigate]);

  return (
    <div id="main-wrapper" className={`show rti-admin-shell ${!isMobile && sidebarCollapsed ? "rti-sidebar-collapsed" : ""} ${isMobile && mobileMenuOpen ? "rti-sidebar-open" : ""}`}>
      <AppToast show={Boolean(toast)} message={toast} onClose={() => setToast("")} />
      <Sidebar
        collapsed={!isMobile && sidebarCollapsed}
        hidden={isMobile && !mobileMenuOpen}
        onExpandGroup={() => setSidebarCollapsed(false)}
        onMobileNavigate={() => setMobileMenuOpen(false)}
      />
      {isMobile && mobileMenuOpen && (
        <div className="rti-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}
      <Header
        menuExpanded={isMobile ? mobileMenuOpen : !sidebarCollapsed}
        mobileMenuOpen={isMobile && mobileMenuOpen}
        onToggleSidebar={() => {
          if (isMobile) setMobileMenuOpen((value) => !value);
          else setSidebarCollapsed((value) => !value);
        }}
      />
      <div className="content-body">
        <div className="container-fluid">
          <Outlet />
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default AdminLayout;
