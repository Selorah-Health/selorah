import { useCallback, useEffect, useState } from 'react';
import {
  BeakerIcon,
  CloudArrowUpIcon,
  Cog6ToothIcon,
  DocumentDuplicateIcon,
  HomeIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  WalletIcon,
} from '@heroicons/react/24/outline';
import { createClient } from '../lib/supabase/client';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import SEOTitle from '../components/SEOTitle';
import PortalSidebar from '../components/PortalSidebar';
import PortalTopbar from '../components/PortalTopbar';
import { readLocalSession, writeLocalSession } from '../lib/auth/session';
import {
  fetchMedicalRecords,
  RECORDS_CHANGED_EVENT,
  type MedicalRecord,
} from '../lib/records';
import { readProState, refreshProFromProfile } from '../lib/pro';
import { fetchEarnings, formatNaira } from '../lib/earnings';
import { claimPendingReferral } from '../lib/referrals';
import { syncPushSubscription } from '../lib/push';
import type { NotificationRow } from '../lib/notifications';
import { prewarmOcr } from '../lib/ocr';
import { isOffline, readSnapshot, writeSnapshot } from '../lib/offlineSnapshot';

// Tab Components
import Home from '../components/dashboard/Home';
import Records from '../components/dashboard/Records';
import Sharing from '../components/dashboard/Sharing';
import Research from '../components/dashboard/Research';
import Earnings from '../components/dashboard/Earnings';
import Referrals from '../components/dashboard/Referrals';
import Profile from '../components/dashboard/Profile';
import AddRecordModal from '../components/dashboard/AddRecordModal';
import MobileWalkthrough from '../components/MobileWalkthrough';
import Notifications from './Notifications';
import RecordDetails from './RecordDetails';
import AccessLog from './AccessLog';
import QRCodes from './QRCodes';
import AccessLogDetails from './AccessLogDetails';
import Security from './Security';
import Billing from './Billing';
import ProUpgrade from './ProUpgrade';
import Family from './Family';
import Emergency from './Emergency';
import PeriodTracker from './PeriodTracker';
import SearchResults from './SearchResults';
import SelorahCard from './SelorahCard';
import Resilience from './Resilience';
import Rewards from './Rewards';
import Kyc from './Kyc';
import KeyboardShortcuts from '../components/KeyboardShortcuts';

export type RecentAccess = {
  id: string;
  title: string;
  action: string;
  date: string;
  color: string;
};

export type DashboardSummary = {
  activeGrants: number;
  recentAccess: RecentAccess[];
  unreadNotifications: number;
  earningsAvailable: number;
};

type DashboardUser = {
  email?: string;
  user_metadata?: {
    first_name?: string;
    last_name?: string;
    avatar_url?: string;
    is_pro?: boolean;
  };
};

const EMPTY_SUMMARY: DashboardSummary = {
  activeGrants: 0,
  recentAccess: [],
  unreadNotifications: 0,
  earningsAvailable: 0,
};

export default function Dashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [isPro, setIsPro] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const supabase = createClient();

  const loadSummary = useCallback(async () => {
    const cached = readSnapshot<DashboardSummary>('dashboard_summary');
    if (cached) setSummary(cached);

    if (isOffline()) return;

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const authUser = session?.user;
      if (!authUser) {
        if (cached) setSummary(cached);
        return;
      }

      // Link a referral saved at signup. The database rejects duplicates, so
      // this is safe to run on every dashboard load.
      void claimPendingReferral(supabase);

      const next: DashboardSummary = { ...(cached || EMPTY_SUMMARY) };

      try {
        const { data: links } = await supabase
          .from('shared_links')
          .select('id, created_at, expires_at, is_active')
          .eq('user_id', authUser.id)
          .eq('is_active', true);

        const now = Date.now();
        next.activeGrants = (links || []).filter(
          (link: { expires_at?: string | null }) =>
            !link.expires_at || new Date(link.expires_at).getTime() > now
        ).length;
      } catch {
        // Shared links are optional on older projects.
      }

      try {
        const { data: logs } = await supabase
          .from('access_logs')
          .select('*')
          .eq('user_id', authUser.id)
          .order('accessed_at', { ascending: false })
          .limit(5);

        next.recentAccess = (logs || []).map((log: Record<string, unknown>) => ({
          id: String(log.id),
          title: String(log.organization_name || log.provider_name || 'Verified provider'),
          action: String(log.action || 'Viewed your medical record'),
          date: log.accessed_at
            ? new Date(String(log.accessed_at)).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })
            : '',
          color: String(log.color || 'bg-primary'),
        }));
      } catch {
        // Access logs are optional on older projects.
      }

      try {
        const { data: notifications } = await supabase
          .from('notifications')
          .select('id, is_read')
          .eq('user_id', authUser.id);

        next.unreadNotifications = (notifications || []).filter(
          (item: { is_read?: boolean }) => !item.is_read
        ).length;
      } catch {
        // Notifications are optional on older projects.
      }

      try {
        const { data: profile } = await supabase
          .from('patient_profiles')
          .select('id')
          .eq('user_id', authUser.id)
          .maybeSingle();

        if (profile?.id) {
          const earnings = await fetchEarnings(supabase);
          next.earningsAvailable = earnings.available;
        }
      } catch {
        // Earnings are optional until the patient has a profile.
      }

      setSummary(next);
      writeSnapshot('dashboard_summary', next);
    } catch {
      if (cached) setSummary(cached);
    }
  }, [supabase]);

  const loadRecords = useCallback(async () => {
    const cached = readSnapshot<MedicalRecord[]>('medical_records');
    if (cached) setRecords(cached);

    if (isOffline()) return;

    try {
      const rows = await fetchMedicalRecords(supabase);
      setRecords(rows);
    } catch (error) {
      console.error('Failed to load records:', error);
      if (!cached) setRecords([]);
    }
  }, [supabase]);

  const refreshData = useCallback(async () => {
    await Promise.all([loadRecords(), loadSummary()]);
  }, [loadRecords, loadSummary]);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      // Never leave the dashboard on a skeleton because a mobile network is
      // slow to answer. Cached values are already painted above.
      const loadingTimer = window.setTimeout(() => {
        if (!cancelled) setLoading(false);
      }, 6000);

      const local = readLocalSession();
      if (local) {
        setUser((prev) => prev || {
          email: local.email || local.phone,
          user_metadata: {
            first_name: local.first_name || 'User',
            last_name: local.last_name || '',
            is_pro: local.is_pro || false,
          },
        });
        setIsPro(Boolean(local.is_pro));
      }

      const proState = readProState();
      if (proState.active) setIsPro(true);

      // Paint the last saved dashboard immediately. The network refresh below
      // replaces it when fresh data arrives, so a weak connection never leaves
      // the patient on a loading skeleton.
      const cachedRecords = readSnapshot<MedicalRecord[]>('medical_records');
      const cachedSummary = readSnapshot<DashboardSummary>('dashboard_summary');
      if (cachedRecords) setRecords(cachedRecords);
      if (cachedSummary) setSummary(cachedSummary);
      if (isOffline() || cachedRecords || cachedSummary) setLoading(false);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const authUser = session?.user;
        if (!authUser) {
          // A cached local session may still be usable when Supabase cannot
          // refresh its token offline. Show the last saved dashboard values.
          await Promise.all([loadRecords(), loadSummary()]);
          return;
        }
        const metaAvatar = authUser.user_metadata?.avatar_url || '';
        let avatarUrl = metaAvatar;

        if (!avatarUrl && !isOffline()) {
          try {
            const { data: profile } = await supabase
              .from('patient_profiles')
              .select('avatar_url')
              .eq('user_id', authUser.id)
              .maybeSingle();
            avatarUrl = profile?.avatar_url || '';
          } catch {
            // The cached avatar or initials are enough while offline.
          }
        }

        setUser({
          ...authUser,
          user_metadata: { ...authUser.user_metadata, avatar_url: avatarUrl },
        });

        const storedPro = readProState();
        const proFromMeta =
          Boolean(authUser.user_metadata?.is_pro) ||
          (authUser.user_metadata?.pro_expires_at
            ? new Date(authUser.user_metadata.pro_expires_at).getTime() > Date.now()
            : false);
        setIsPro(storedPro.active || proFromMeta);

        // Reconcile in the background. A server grant can exist even when the
        // local cache or auth metadata is stale, for example after a webhook.
        void refreshProFromProfile(supabase).then((serverPro) => {
          if (cancelled || !serverPro) return;
          setIsPro(serverPro.active);
          const local = readLocalSession();
          if (local) {
            writeLocalSession({ ...local, is_pro: serverPro.active });
          }
        });

        writeLocalSession({
          id: authUser.id,
          email: authUser.email,
          first_name: authUser.user_metadata?.first_name,
          last_name: authUser.user_metadata?.last_name,
          is_pro: storedPro.active || proFromMeta,
          avatar_url: avatarUrl,
        });

        if (!isOffline()) void syncPushSubscription(supabase);

        await Promise.all([loadRecords(), loadSummary()]);
      } catch (error) {
        console.error('Dashboard bootstrap failed:', error);
      } finally {
        window.clearTimeout(loadingTimer);
        if (!cancelled) setLoading(false);
      }
    };

    bootstrap();

    const handleProUpdate = () => {
      const proState = readProState();
      setIsPro(proState.active);
    };
    const handleStorage = () => {
      const local = readLocalSession();
      if (local) {
        setIsPro(Boolean(local.is_pro));
        setUser((prev) =>
          prev
            ? {
                ...prev,
                user_metadata: {
                  ...prev.user_metadata,
                  first_name: local.first_name || prev.user_metadata?.first_name,
                  last_name: local.last_name || prev.user_metadata?.last_name,
                  avatar_url: local.avatar_url || prev.user_metadata?.avatar_url,
                },
              }
            : prev
        );
      }
    };

    const handleAvatarUpdate = (event: Event) => {
      const url = (event as CustomEvent<string>).detail || '';
      setUser((prev) =>
        prev
          ? {
              ...prev,
              user_metadata: { ...prev.user_metadata, avatar_url: url },
            }
          : prev
      );
    };

    const handleFocus = () => {
      void refreshProFromProfile(supabase).then((serverPro) => {
        if (!cancelled && serverPro) setIsPro(serverPro.active);
      });
    };

    const handleRecordsChanged = () => {
      void loadRecords();
    };

    window.addEventListener('selorah:pro-updated', handleProUpdate);
    window.addEventListener('selorah:avatar-updated', handleAvatarUpdate);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    window.addEventListener(RECORDS_CHANGED_EVENT, handleRecordsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('selorah:pro-updated', handleProUpdate);
      window.removeEventListener('selorah:avatar-updated', handleAvatarUpdate);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener(RECORDS_CHANGED_EVENT, handleRecordsChanged);
    };
  }, [supabase, loadRecords, loadSummary]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PUSH_SUBSCRIPTION_CHANGED') {
        void syncPushSubscription(supabase);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, [supabase]);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void supabase.auth.getSession().then(({ data }) => {
      const authUser = data.session?.user;
      if (cancelled || !authUser) return;
      channel = supabase
        .channel(`dashboard-notifications:${authUser.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${authUser.id}`,
          },
          (payload) => {
            void loadSummary();

            const notification = (payload.new as NotificationRow | undefined) || undefined;

            // When the app is open but in the background, show the same
            // notification locally. Server push uses the same tag, so the two
            // paths do not stack duplicate alerts.
            if (
              notification?.id &&
              notification.title &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted' &&
              document.visibilityState !== 'visible' &&
              'serviceWorker' in navigator
            ) {
              void navigator.serviceWorker.ready
                .then((registration) =>
                  registration.showNotification(notification.title, {
                    body: notification.body || '',
                    icon: '/pwa-192.png',
                    badge: '/pwa-192.png',
                    tag: `selorah:${notification.id}`,
                    data: { url: notification.href || '/dashboard/notifications' },
                  })
                )
                .catch(() => undefined);
            }
          }
        )
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [supabase, loadSummary]);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSidebarOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  useEffect(() => {
    // Download the OCR engine while the patient is browsing, so the first
    // scan does not wait for a large language file.
    const timer = window.setTimeout(() => {
      void prewarmOcr();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const getFormattedDate = () => {
    const date = new Date();
    const day = date.getDate();
    const suffix = ['th', 'st', 'nd', 'rd'][
      day % 10 > 3 || Math.floor((day % 100) / 10) === 1 ? 0 : day % 10
    ];
    const weekday = date.toLocaleDateString('en-US', { weekday: 'long' });
    const month = date.toLocaleDateString('en-US', { month: 'long' });
    const year = date.getFullYear();
    return `${weekday}, ${day}${suffix} ${month} ${year}`;
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (
      location.pathname !== '/dashboard' &&
      location.pathname !== '/dashboard/records' &&
      location.pathname !== '/dashboard/search'
    ) {
      navigate('/dashboard/records');
    }
  };

  const primaryItems = [
    { name: 'Home', icon: HomeIcon, path: '/dashboard' },
    { name: 'Records', icon: DocumentDuplicateIcon, path: '/dashboard/records' },
    { name: 'Sharing', icon: ShieldCheckIcon, path: '/dashboard/sharing' },
    { name: 'Research', icon: BeakerIcon, path: '/dashboard/research' },
    { name: 'Earnings', icon: WalletIcon, path: '/dashboard/earnings' },
    { name: 'Settings', icon: Cog6ToothIcon, path: '/dashboard/profile' },
  ];

  const filteredRecords = search.trim()
    ? records.filter((record) => {
        const needle = search.trim().toLowerCase();
        return (
          record.name.toLowerCase().includes(needle) ||
          (record.record_type || '').toLowerCase().includes(needle) ||
          record.date.toLowerCase().includes(needle)
        );
      })
    : records;

  const avatarGradient = 'bg-gradient-to-tr from-[#14F1D9] to-[#3672F8]';

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/dashboard') return 'Dashboard';
    if (path.startsWith('/dashboard/records')) return 'Medical records';
    if (path === '/dashboard/sharing') return 'Sharing';
    if (path === '/dashboard/research') return 'Research';
    if (path === '/dashboard/earnings') return 'Earnings';
    if (path === '/dashboard/referrals') return 'Referrals';
    if (path === '/dashboard/profile') return 'Settings';
    if (path === '/dashboard/kyc') return 'KYC and identity';
    if (path === '/dashboard/notifications') return 'Notifications';
    if (path === '/dashboard/access-log') return 'Access log';
    if (path === '/dashboard/qrcodes') return 'QR codes';
    if (path === '/dashboard/card') return 'Selorah card';
    if (path === '/dashboard/rewards') return 'Rewards';
    if (path === '/dashboard/resilience') return 'Resilience';
    if (path === '/dashboard/search') return 'Search';
    if (path === '/dashboard/billing') return 'Billing';
    if (path === '/dashboard/upgrade') return 'Selorah Pro';
    if (path === '/dashboard/security') return 'Security';
    if (path === '/dashboard/family') return 'Family';
    return 'Dashboard';
  };

  const displayName =
    user?.user_metadata?.first_name ||
    readLocalSession()?.first_name ||
    user?.email?.split('@')[0] ||
    'there';

  return (
    <div className="flex app-shell dashboard-shell overflow-hidden bg-[#F8F9FE] font-sora selection:bg-primary/30">
      <SEOTitle title={getPageTitle()} />

      <PortalSidebar
        role="patient"
        roleTag="Patient"
        menuItems={primaryItems}
        user={user}
        sidebarBg="bg-primary"
        logoutBg="bg-white/15"
        avatarGradient={avatarGradient}
        roleDescription="Patient"
        plan={isPro ? 'pro' : 'free'}
        mobileOpen={isSidebarOpen}
        onMobileClose={() => setIsSidebarOpen(false)}
        primaryAction={{
          label: 'Add a record',
          icon: CloudArrowUpIcon,
          onClick: () => setShowAddModal(true),
        }}
        profilePath="/dashboard/profile"
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <PortalTopbar
          title={getPageTitle()}
          onOpenMenu={() => setIsSidebarOpen(true)}
          search={{
            value: search,
            onChange: handleSearchChange,
            onSubmit: () => {
              if (search.trim()) {
                navigate(`/dashboard/search?q=${encodeURIComponent(search.trim())}`);
              }
            },
            placeholder: 'Search records...',
            mobilePlaceholder: 'Search records by name or type',
          }}
          actions={
            <>
              <button
                type="button"
                onClick={() => navigate('/dashboard/earnings')}
                title="Available earnings"
                className="hidden h-10 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 text-[11px] font-bold text-[#101217] transition-colors hover:border-primary/40 hover:text-primary sm:flex"
              >
                <WalletIcon className="h-4 w-4 text-primary" />
                {formatNaira(summary.earningsAvailable)}
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/qrcodes')}
                aria-label="Open QR codes"
                className="hidden h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:border-primary/40 hover:text-primary sm:flex"
              >
                <QrCodeIcon className="h-5 w-5" />
              </button>
            </>
          }
          user={user}
          avatarGradient={avatarGradient}
          onProfile={() => navigate('/dashboard/profile')}
          notifications={summary.unreadNotifications}
          onNotifications={() => navigate('/dashboard/notifications')}
        />


        <div
          data-scroll-root
          className="flex-1 space-y-8 overflow-y-auto px-4 pb-28 pt-3 scrollbar-hide md:px-6 md:pb-10 lg:px-6"
        >
          {loading ? (
            <div className="space-y-5">
              <div className="h-24 animate-pulse rounded-[24px] bg-white" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="h-36 animate-pulse rounded-[24px] bg-white" />
                ))}
              </div>
            </div>
          ) : (
            <Routes>
              <Route
                index
                element={
                  <Home
                    user={user}
                    displayName={displayName}
                    records={filteredRecords}
                    getFormattedDate={getFormattedDate}
                    isPro={isPro}
                    summary={summary}
                    onAddRecord={() => setShowAddModal(true)}
                    searchActive={Boolean(search.trim())}
                  />
                }
              />
              <Route
                path="records"
                element={
                  <Records
                    records={filteredRecords}
                    handleUploadClick={() => setShowAddModal(true)}
                    activeGrants={summary.activeGrants}
                    recentAccess={summary.recentAccess}
                    searchActive={Boolean(search.trim())}
                  />
                }
              />
              <Route path="records/:id" element={<RecordDetails />} />
              <Route
                path="sharing"
                element={
                  <Sharing
                    activeGrants={summary.activeGrants}
                    recentAccess={summary.recentAccess}
                  />
                }
              />
              <Route path="research" element={<Research />} />
              <Route path="earnings" element={<Earnings />} />
              <Route path="referrals" element={<Referrals />} />
              <Route
                path="profile"
                element={<Profile user={user} avatarGradient={avatarGradient} isPro={isPro} />}
              />
              <Route path="notifications" element={<Notifications />} />
              <Route path="access-log" element={<AccessLog />} />
              <Route path="access-log/:id" element={<AccessLogDetails />} />
              <Route path="qrcodes" element={<QRCodes />} />
              <Route path="card" element={<SelorahCard />} />
              <Route path="rewards" element={<Rewards />} />
              <Route path="resilience" element={<Resilience />} />
              <Route path="search" element={<SearchResults />} />
              <Route path="kyc" element={<Kyc />} />
              <Route path="security" element={<Security />} />
              <Route path="billing" element={<Billing />} />
              <Route path="upgrade" element={<ProUpgrade />} />
              <Route path="family" element={<Family />} />
              <Route path="cycle" element={<PeriodTracker />} />
              <Route path="emergency" element={<Emergency />} />
            </Routes>
          )}

          <div className="py-4 text-center opacity-40">
            <p className="text-[10px] font-medium text-[#101217]">
              Copyright (c) 2026, Selorah Health Limited. All rights reserved.
            </p>
          </div>
        </div>

      </main>


      <AddRecordModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSaved={refreshData}
      />

      <KeyboardShortcuts onAddRecord={() => setShowAddModal(true)} />
      <MobileWalkthrough />
    </div>
  );
}
