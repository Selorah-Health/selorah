import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowRightOnRectangleIcon,
  MoonIcon,
  SunIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { createClient } from '../lib/supabase/client';
import { applyTheme, listenForTheme, readTheme, type Theme } from '../lib/theme';
import { PORTAL_TOGGLE_SIDEBAR } from './portalShell';

interface MenuItem {
  name: string;
  icon: ComponentType<{ className?: string }>;
  path: string;
}

interface PortalAction {
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
}

interface PortalSidebarProps {
  role: 'hospital' | 'researcher' | 'insurer' | 'patient' | 'qa';
  roleTag: string;
  menuItems: MenuItem[];
  user: any;
  sidebarBg: string;
  logoutBg: string;
  avatarGradient: string;
  roleDescription?: string;
  plan?: 'pro' | 'free';
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  primaryAction?: PortalAction;
  profilePath?: string;
}

export default function PortalSidebar({
  role,
  roleTag,
  menuItems,
  user,
  avatarGradient,
  roleDescription = 'Verified Provider',
  plan,
  mobileOpen = false,
  onMobileClose,
  primaryAction,
  profilePath,
}: PortalSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const navigate = useNavigate();
  const supabase = createClient();
  const homePath = role === 'patient' ? '/dashboard' : `/${role}`;
  const tagline = role === 'patient' ? 'Your health vault' : `${roleTag} workspace`;
  const settingsItem = menuItems.find((item) => item.name === 'Settings');
  const mainItems = menuItems.filter((item) => item.name !== 'Settings');

  useEffect(() => listenForTheme(setTheme), []);

  useEffect(() => {
    const toggle = () => setIsCollapsed((value) => !value);
    window.addEventListener(PORTAL_TOGGLE_SIDEBAR, toggle);
    return () => window.removeEventListener(PORTAL_TOGGLE_SIDEBAR, toggle);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    onMobileClose?.();
    await supabase.auth.signOut();
    localStorage.removeItem('selorah_user');
    navigate('/login');
  };

  const renderMenu = (
    items: MenuItem[],
    collapsed: boolean,
    onNavigate?: () => void
  ) => (
    <div className="space-y-1">
      {items.map((item) => (
        <NavLink
          key={item.name}
          to={item.path}
          end={item.path === homePath}
          title={item.name}
          onClick={onNavigate}
          className={({ isActive }) =>
            `group flex w-full items-center rounded-xl transition-colors ${
              isActive
                ? 'bg-gray-100 font-semibold text-[#101217]'
                : 'text-gray-500 hover:bg-gray-50 hover:text-[#101217]'
            } ${collapsed ? 'justify-center px-0 py-3' : 'gap-3 px-4 py-3'}`
          }
        >
          {({ isActive }) => (
            <>
              <item.icon
                className={`h-5 w-5 shrink-0 ${
                  isActive ? 'text-primary' : 'text-gray-400 group-hover:text-[#101217]'
                }`}
              />
              {!collapsed && (
                <span className="truncate text-sm tracking-tight">{item.name}</span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </div>
  );

  const renderThemeSwitch = (collapsed: boolean) => {
    if (collapsed) {
      return (
        <div className="mt-3 flex flex-col items-center gap-1">
          {(['light', 'dark'] as Theme[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => applyTheme(value)}
              aria-label={value === 'light' ? 'Light mode' : 'Dark mode'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                theme === value
                  ? 'bg-gray-200 text-[#101217]'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-[#101217]'
              }`}
            >
              {value === 'light' ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
          ))}
        </div>
      );
    }

    return (
      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
        {(['light', 'dark'] as Theme[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => applyTheme(value)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[10px] font-semibold transition-colors ${
              theme === value
                ? 'bg-white text-[#101217] shadow-sm'
                : 'text-gray-500 hover:text-[#101217]'
            }`}
          >
            {value === 'light' ? (
              <SunIcon className="h-3.5 w-3.5" />
            ) : (
              <MoonIcon className="h-3.5 w-3.5" />
            )}
            {value === 'light' ? 'Light' : 'Dark'}
          </button>
        ))}
      </div>
    );
  };

  const renderSettings = (collapsed: boolean, onNavigate?: () => void) =>
    settingsItem ? renderMenu([settingsItem], collapsed, onNavigate) : null;

  const renderUser = (collapsed: boolean, onNavigate?: () => void) => (
    <div
      className={`mt-3 flex items-center rounded-xl bg-gray-50 ${
        collapsed ? 'flex-col gap-2 p-2' : 'gap-2.5 p-2.5'
      }`}
    >
      <NavLink
        to={profilePath || homePath}
        onClick={onNavigate}
        className={`flex min-w-0 flex-1 items-center ${
          collapsed ? 'justify-center' : 'gap-2.5'
        }`}
      >
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-200 p-[2px]">
          {user?.user_metadata?.avatar_url ? (
            <img
              src={user.user_metadata.avatar_url}
              alt=""
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            <span
              className={`flex h-full w-full items-center justify-center rounded-full ${avatarGradient} text-[11px] font-black text-white`}
            >
              {String(user?.user_metadata?.first_name || user?.email || 'U')
                .charAt(0)
                .toUpperCase()}
            </span>
          )}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold leading-tight text-[#101217]">
              {user?.user_metadata?.first_name || 'Your account'}
            </span>
            <span className="mt-0.5 block truncate text-[9px] font-medium text-gray-500">
              {user?.email || roleDescription}
            </span>
          </span>
        )}
      </NavLink>
      <button
        type="button"
        onClick={handleLogout}
        title="Log out"
        aria-label="Log out"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#101217]"
      >
        <ArrowRightOnRectangleIcon className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <>
      <aside
        className={`portal-sidebar m-2 mr-0 hidden h-[calc(100%-1rem)] shrink-0 flex-col overflow-hidden rounded-[16px] border border-gray-100 text-[#101217] shadow-[0_24px_70px_-40px_rgba(16,18,23,0.22)] transition-all duration-300 md:flex ${
          isCollapsed ? 'w-[80px]' : 'w-[256px] xl:w-[272px]'
        }`}
      >
        <div className={`pb-5 pt-6 ${isCollapsed ? 'px-3' : 'px-5'}`}>
          <NavLink
            to={homePath}
            className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}
          >
            <img src="/logo-192.webp" alt="" className="h-9 w-9 shrink-0 object-contain" />
            {!isCollapsed && (
              <span className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[17px] font-bold tracking-tight">
                    Selorah Health
                  </span>
                  {plan && (
                    <span className="shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary">
                      {plan.toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 truncate text-[11px] font-medium text-gray-500">
                  {tagline}
                </span>
              </span>
            )}
          </NavLink>
        </div>

        {primaryAction && (
          <div className={`pb-3 ${isCollapsed ? 'px-3' : 'px-4'}`}>
            <button
              type="button"
              onClick={primaryAction.onClick}
              title={primaryAction.label}
              className={`flex w-full items-center justify-center rounded-xl bg-primary py-3 text-sm font-bold text-white transition-colors hover:bg-primary-hover ${
                isCollapsed ? 'px-0' : 'gap-2.5'
              }`}
            >
              <primaryAction.icon className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span>{primaryAction.label}</span>}
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-2 scrollbar-hide">
          {renderMenu(mainItems, isCollapsed)}
        </nav>

        <div className="border-t border-gray-100 p-3">
          {renderSettings(isCollapsed)}
          {renderThemeSwitch(isCollapsed)}
          {renderUser(isCollapsed)}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[100] md:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Portal navigation"
            className="portal-sidebar absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] flex-col text-[#101217] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5">
              <NavLink to={homePath} onClick={onMobileClose} className="flex items-center gap-3">
                <img src="/logo-192.webp" alt="" className="h-9 w-9 object-contain" />
                <span className="flex flex-col">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-lg font-bold tracking-tight">
                      Selorah Health
                    </span>
                    {plan && (
                      <span className="shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary">
                        {plan.toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium text-gray-500">{tagline}</span>
                </span>
              </NavLink>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-500"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4">
              {primaryAction && (
                <button
                  type="button"
                  onClick={() => {
                    onMobileClose?.();
                    primaryAction.onClick();
                  }}
                  className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white"
                >
                  <primaryAction.icon className="h-5 w-5" />
                  {primaryAction.label}
                </button>
              )}
              {renderMenu(mainItems, false, onMobileClose)}
              <div className="mt-5 border-t border-gray-100 pt-4">
                {renderSettings(false, onMobileClose)}
              </div>
            </div>

            <div className="border-t border-gray-100 p-4">
              {renderThemeSwitch(false)}
              {renderUser(false, onMobileClose)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
