import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Building2,
  Users,
  Wrench,
  Bell,
  Settings,
  LogOut,
  Droplets,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Commerce',
    items: [
      { to: '/orders', label: 'Orders', icon: ShoppingCart },
      { to: '/products', label: 'Products', icon: Package },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    label: 'Network & Service',
    items: [
      { to: '/dealers', label: 'Dealers', icon: Building2 },
      { to: '/services', label: 'Service Desk', icon: Wrench },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items);

function SidebarContent({ collapsed, onToggleCollapse, onCloseMobile, onLogout }) {
  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200 select-none">
      {/* Brand Bar */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-gray-200 shrink-0">
        <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'mx-auto' : ''}`}>
          <div className="w-8 h-8 rounded-lg bg-[#0F3D5E] text-white flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-semibold text-gray-900 leading-tight truncate">
                AquaPure
              </div>
              <div className="text-[11px] text-gray-500 leading-tight">Operations</div>
            </div>
          )}
        </div>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-gray-500 hover:bg-gray-100"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {collapsed && !onCloseMobile && (
        <div className="px-2 pt-2.5 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group, idx) => (
          <div key={group.label}>
            {!collapsed ? (
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-gray-400 tracking-wide">
                {group.label}
              </div>
            ) : (
              idx > 0 && <div className="mx-2 my-2 border-t border-gray-100" />
            )}
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={onCloseMobile}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] transition-colors ${
                      collapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-slate-100 text-[#0F3D5E] font-semibold'
                        : 'text-gray-600 font-medium hover:bg-gray-50 hover:text-gray-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && !collapsed && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#0F3D5E]" />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#0F3D5E]' : 'text-gray-500'
                        }`}
                        strokeWidth={1.85}
                      />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Logout */}
      <div className="p-2.5 border-t border-gray-200">
        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? 'Logout' : undefined}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium text-gray-600 hover:bg-rose-50 hover:text-rose-700 transition-colors ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.85} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ap_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const { profile, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const currentNav = ALL_NAV_ITEMS.find(item => location.pathname.startsWith(item.to));
  const pageTitle = currentNav?.label || 'Dashboard';

  const handleToggleCollapse = () => {
    setCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('ap_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Signed out', 'info');
      navigate('/login', { replace: true });
    } catch (err) {
      showToast(err.message || 'Logout failed', 'error');
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8FA]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 fixed inset-y-0 left-0 z-30 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-50">
            <SidebarContent
              collapsed={false}
              onCloseMobile={() => setSidebarOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-60'
        }`}
      >
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-base font-semibold text-gray-900 truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/notifications"
              className="p-2 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
            </Link>

            <div className="h-5 w-px bg-gray-200 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#0F3D5E] text-white font-semibold text-xs flex items-center justify-center shrink-0">
                {(profile?.name || profile?.email || 'A').charAt(0).toUpperCase()}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-gray-900">
                  {profile?.name || 'Administrator'}
                </div>
                <div className="text-[11px] text-gray-500">{profile?.email}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
