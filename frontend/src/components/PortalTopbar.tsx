import { useState, type FormEvent, type ReactNode } from 'react';
import {
  BellIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { PORTAL_TOGGLE_SIDEBAR } from './portalShell';
import SidebarPanelIcon from './SidebarPanelIcon';

export type PortalSearch = {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  mobilePlaceholder?: string;
};

interface PortalTopbarProps {
  title: string;
  subtitle?: string;
  onOpenMenu?: () => void;
  search?: PortalSearch;
  actions?: ReactNode;
  user?: any;
  avatarGradient?: string;
  onProfile?: () => void;
  notifications?: number;
  onNotifications?: () => void;
}

export default function PortalTopbar({
  title,
  subtitle,
  onOpenMenu,
  search,
  actions,
  user,
  avatarGradient = 'bg-gradient-to-tr from-primary to-[#14F1D9]',
  onProfile,
  notifications = 0,
  onNotifications,
}: PortalTopbarProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const toggleSidebar = () => {
    window.dispatchEvent(new Event(PORTAL_TOGGLE_SIDEBAR));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!search) return;
    search.onSubmit?.();
    setMobileSearchOpen(false);
  };

  const initial = String(
    user?.user_metadata?.first_name || user?.email || 'U'
  ).charAt(0).toUpperCase();

  return (
    <header className="portal-topbar relative z-20 flex h-[72px] shrink-0 items-center justify-between gap-3 bg-white px-4 text-[#101217] md:px-5 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#101217] md:flex"
        >
          <SidebarPanelIcon className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#101217] md:hidden"
        >
          <SidebarPanelIcon className="h-5 w-5" />
        </button>

        <div className="min-w-0 shrink-0">
          <h1 className="truncate text-sm font-semibold tracking-tight text-[#101217]">{title}</h1>
          {subtitle && (
            <p className="mt-0.5 hidden truncate text-[10px] font-medium text-gray-500 sm:block">
              {subtitle}
            </p>
          )}
        </div>

        {search && (
          <form
            onSubmit={handleSubmit}
            className="relative ml-1 hidden min-w-0 flex-1 md:block md:max-w-[420px]"
          >
            <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              placeholder={search.placeholder || 'Search'}
              className="portal-search-input h-11 w-full rounded-full bg-gray-100 py-2 pl-11 pr-4 text-sm font-medium text-[#101217] outline-none placeholder:text-gray-500 focus:ring-1 focus:ring-primary/60"
            />
          </form>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {actions}

        {search && (
          <button
            type="button"
            onClick={() => setMobileSearchOpen((value) => !value)}
            aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#101217] md:hidden"
          >
            {mobileSearchOpen ? (
              <XMarkIcon className="h-5 w-5" />
            ) : (
              <MagnifyingGlassIcon className="h-5 w-5" />
            )}
          </button>
        )}

        {onNotifications && (
          <button
            type="button"
            onClick={onNotifications}
            aria-label={
              notifications > 0 ? `${notifications} unread notifications` : 'Notifications'
            }
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#101217]"
          >
            <BellIcon className="h-5 w-5" />
            {notifications > 0 && (
              <span className="portal-badge-ring absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-white ring-2">
                {notifications > 99 ? '99+' : notifications}
              </span>
            )}
          </button>
        )}

        {user && (
          <button
            type="button"
            onClick={onProfile}
            aria-label="Open profile"
            className="relative flex h-9 w-9 items-center justify-center rounded-full p-[2px]"
            style={{
              backgroundImage: "url('/assets/custom-profile-icon-ring.png')",
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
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
                {initial}
              </span>
            )}
          </button>
        )}
      </div>

      {search && mobileSearchOpen && (
        <form
          onSubmit={handleSubmit}
          className="absolute left-0 right-0 top-full z-30 border-b border-gray-100 bg-white p-3 md:hidden"
        >
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              autoFocus
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              placeholder={search.mobilePlaceholder || search.placeholder || 'Search'}
              className="portal-search-input h-11 w-full rounded-full bg-gray-100 py-2 pl-11 pr-4 text-sm font-medium text-[#101217] outline-none placeholder:text-gray-500 focus:ring-1 focus:ring-primary/60"
            />
          </div>
        </form>
      )}
    </header>
  );
}
