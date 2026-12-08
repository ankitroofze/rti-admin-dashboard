import React, { useContext } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import { toast } from "react-toastify";
import logo from "../../assets/images/rti.png";
import { ThemeContext } from "../../context/ThemeContext.jsx";
import apiClient from "../../api/axiosClient";
import { clearAuthSession } from "../../services/authSession";

const isMissingApiRoute = (error) =>
  error.response?.status === 404 &&
  String(error.response?.data?.message || "").toLowerCase().includes("route");

const Header = ({ menuExpanded, mobileMenuOpen, onToggleSidebar }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const module = pathname.split("/").filter(Boolean)[1];
  const title = module?.replaceAll("-", " ") || "Dashboard";
  const { background, toggleBackground } = useContext(ThemeContext);
  const isDark = background.value === "dark";

  const handleLogout = async () => {
    try {
      await apiClient.post("/logout", {});
      toast.success("Logged out successfully");
    } catch (error) {
      if (!isMissingApiRoute(error)) {
        toast.error("Could not reach the server to sign out.");
      }
    } finally {
      clearAuthSession();
      navigate("/", { replace: true });
    }
  };

  return (
    <header className="header">
      <div className="header-content">
        <div className="rti-header-start">
          <Link to="/admin/dashboard" className="rti-header-brand" aria-label="RTI dashboard">
            <img src={logo} alt="" />
          </Link>
          <button
            type="button"
            className="rti-menu-toggle"
            onClick={onToggleSidebar}
            aria-label={menuExpanded ? "Collapse navigation" : "Expand navigation"}
            aria-expanded={menuExpanded}
            aria-controls="admin-navigation"
          >
            <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"}`} aria-hidden="true" />
          </button>
          <span className="rti-header-title" title={title}>{title}</span>
        </div>

        <div className="rti-header-actions">
          <button
            type="button"
            className="rti-header-action"
            onClick={toggleBackground}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
          >
            <i className={`fa-solid ${isDark ? "fa-sun" : "fa-moon"}`} aria-hidden="true" />
          </button>
          <Dropdown>
            <Dropdown.Toggle variant="" className="rti-header-account" aria-label="Account menu">
              <span className="rti-header-avatar"><i className="fa-solid fa-user" aria-hidden="true" /></span>
              <span className="rti-header-account-label">Account</span>
            </Dropdown.Toggle>
            <Dropdown.Menu align="end" className="rti-header-dropdown">
              <Dropdown.Item as={Link} to="/forgot-password">
                <i className="fa-solid fa-key" aria-hidden="true" />
                Forgot password
              </Dropdown.Item>
              <Dropdown.Item as="button" onClick={handleLogout}>
                <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
                Log out
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      </div>
    </header>
  );
};

export default Header;
