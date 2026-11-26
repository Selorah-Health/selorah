import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  HomeIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  UsersIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { createClient } from '../../lib/supabase/client';
import PortalSidebar from '../../components/PortalSidebar';
import PortalTopbar from '../../components/PortalTopbar';
import SEOTitle from '../../components/SEOTitle';
import { useToast } from '../../contexts/ToastContext';

type Claim = {
  id: string;
  policy: string;
  member: string;
  facility: string;
  procedure: string;
  amount: string;
  status: 'Pending' | 'Approved' | 'Denied';
  consent: 'Authorised' | 'Not requested' | 'Expired';
  requestedAt?: string;
};

type AuthorisedRecord = {
  id: string;
  patientName: string;
  shared: string;
  expiry: string;
  status: string;
  accessedAt: string | null;
};

type AuditEntry = {
  id: string;
  patientName: string;
  action: string;
  staffName: string;
  accessedAt: string | null;
  duration: string;
  status: string;
};

type NetworkProvider = {
  id: string;
  name: string;
  location: string;
  accessEvents: number;
  lastAccess: string | null;
};

const SAMPLE_CLAIMS: Claim[] = [
  {
    id: 'CLM-2026-904',
    policy: 'POL-00192',
    member: 'C. Eze',
    facility: 'St. Nicholas Hospital',
    procedure: 'Inpatient surgery',
    amount: '₦450,000',
    status: 'Pending',
    consent: 'Not requested',
  },
  {
    id: 'CLM-2026-903',
    policy: 'POL-00193',
    member: 'J. Doe',
    facility: 'Reddington Hospital',
    procedure: 'Consultation',
    amount: '₦25,000',
    status: 'Approved',
    consent: 'Authorised',
    requestedAt: 'May 16, 2026',
  },
  {
    id: 'CLM-2026-902',
    policy: 'POL-00194',
    member: 'M. Ibrahim',
    facility: 'Igando General Hospital',
    procedure: 'Uncovered medication',
    amount: '₦120,000',
    status: 'Denied',
    consent: 'Not requested',
  },
  {
    id: 'CLM-2026-901',
    policy: 'POL-00195',
    member: 'S. Johnson',
    facility: 'Avon Medical Center',
    procedure: 'Diagnostic imaging',
    amount: '₦85,000',
    status: 'Approved',
    consent: 'Authorised',
    requestedAt: 'May 10, 2026',
  },
];

const SAMPLE_TEAM = [
  { name: 'You', role: 'Compliance admin', status: 'Active' },
  { name: 'Claims desk', role: 'Claims reviewer', status: 'Active' },
  { name: 'Medical review', role: 'Clinical reviewer', status: 'Invited' },
];

function formatDateTime(value?: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function EmptyState({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof ShieldCheckIcon;
  title: string;
  body: string;
}) {
  return (
    <div className="px-6 py-16 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F9FE] text-gray-300">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-bold text-[#101217]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-gray-400">
        {body}
      </p>
    </div>
  );
}

export default function InsurerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [claims, setClaims] = useState<Claim[]>(SAMPLE_CLAIMS);
  const [claimQuery, setClaimQuery] = useState('');
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [records, setRecords] = useState<AuthorisedRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [network, setNetwork] = useState<NetworkProvider[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [loadingAudit, setLoadingAudit] = useState(true);
  const [loadingNetwork, setLoadingNetwork] = useState(true);
  const [organisation, setOrganisation] = useState('Your organisation');
  const [settings, setSettings] = useState({
    organisation: '',
    contactEmail: '',
    retention: '7 years',
    autoExpire: true,
    restrictToConsent: true,
    logDownloads: true,
  });
  const [saved, setSaved] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const supabase = useMemo(() => createClient(), []);
  const { success, error: toastError } = useToast();

  useEffect(() => {
    const savedUser = localStorage.getItem('selorah_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        const name = parsed.organization_name || 'Your organisation';
        setOrganisation(name);
        setSettings((previous) => ({
          ...previous,
          organisation: name,
          contactEmail: parsed.email || '',
        }));
        setUser({
          email: parsed.email || parsed.phone,
          user_metadata: {
            first_name: parsed.first_name,
            last_name: parsed.last_name,
            organization_name: name,
          },
        });
      } catch {
        setUser({ email: 'claims@insurer.com', user_metadata: { first_name: 'Claims' } });
      }
    }
  }, []);

  const loadAuthorisedRecords = useCallback(async () => {
    setLoadingRecords(true);
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      setRecords([]);
      setLoadingRecords(false);
      return;
    }

    const { data: logs } = await supabase
      .from('access_logs')
      .select('*')
      .eq('provider_id', authUser.id)
      .order('accessed_at', { ascending: false })
      .limit(100);

    if (!logs || logs.length === 0) {
      setRecords([]);
      setLoadingRecords(false);
      return;
    }

    const patientIds = Array.from(new Set(logs.map((row: any) => row.patient_id).filter(Boolean)));
    const userIds = Array.from(new Set(logs.map((row: any) => row.user_id).filter(Boolean)));
    const tokens = Array.from(
      new Set(logs.map((row: any) => row.qr_token_used).filter(Boolean))
    ) as string[];

    const [byId, byUser, links] = await Promise.all([
      patientIds.length
        ? supabase.from('patient_profiles').select('id, full_name').in('id', patientIds)
        : Promise.resolve({ data: [] as any[] }),
      userIds.length
        ? supabase.from('patient_profiles').select('user_id, full_name').in('user_id', userIds)
        : Promise.resolve({ data: [] as any[] }),
      tokens.length
        ? supabase.from('shared_links').select('token, expires_at').in('token', tokens)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const nameById = new Map((byId.data || []).map((row: any) => [row.id, row.full_name]));
    const nameByUser = new Map((byUser.data || []).map((row: any) => [row.user_id, row.full_name]));
    const expiryByToken = new Map(
      (links.data || []).map((row: any) => [String(row.token), row.expires_at])
    );

    const seen = new Set<string>();
    const mapped: AuthorisedRecord[] = [];
    logs.forEach((row: any) => {
      const key = String(row.patient_id || row.user_id || row.id);
      if (seen.has(key)) return;
      seen.add(key);
      mapped.push({
        id: String(row.id),
        patientName:
          nameById.get(row.patient_id) || nameByUser.get(row.user_id) || 'Consenting member',
        shared: row.action || row.access_type || 'Approved medical records',
        expiry: formatDateTime(expiryByToken.get(String(row.qr_token_used)) || null),
        status: row.status || 'active',
        accessedAt: row.accessed_at || row.created_at || null,
      });
    });

    setRecords(mapped);
    setLoadingRecords(false);
  }, [supabase]);

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      setAuditEntries([]);
      setLoadingAudit(false);
      return;
    }

    const { data: logs } = await supabase
      .from('access_logs')
      .select('*')
      .eq('provider_id', authUser.id)
      .order('accessed_at', { ascending: false })
      .limit(100);

    if (!logs) {
      setAuditEntries([]);
      setLoadingAudit(false);
      return;
    }

    const patientIds = Array.from(new Set(logs.map((row: any) => row.patient_id).filter(Boolean)));
    const userIds = Array.from(new Set(logs.map((row: any) => row.user_id).filter(Boolean)));

    const [byId, byUser] = await Promise.all([
      patientIds.length
        ? supabase.from('patient_profiles').select('id, full_name').in('id', patientIds)
        : Promise.resolve({ data: [] as any[] }),
      userIds.length
        ? supabase.from('patient_profiles').select('user_id, full_name').in('user_id', userIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const nameById = new Map((byId.data || []).map((row: any) => [row.id, row.full_name]));
    const nameByUser = new Map((byUser.data || []).map((row: any) => [row.user_id, row.full_name]));

    setAuditEntries(
      logs.map((row: any) => {
        const seconds = Number(row.duration_seconds || row.duration || 0);
        const minutes = Number(row.duration_minutes || 0);
        return {
          id: String(row.id),
          patientName:
            nameById.get(row.patient_id) || nameByUser.get(row.user_id) || 'Member record',
          action: row.action || row.access_type || 'Record accessed',
          staffName: row.provider_id === authUser.id ? 'You' : 'Authorised staff',
          accessedAt: row.accessed_at || row.created_at || null,
          duration: seconds
            ? `${Math.max(1, Math.round(seconds / 60))} min`
            : minutes
              ? `${Math.round(minutes)} min`
              : row.expires_at
                ? formatDateTime(row.expires_at)
                : 'Session logged',
          status: row.status || 'active',
        };
      })
    );
    setLoadingAudit(false);
  }, [supabase]);

  const loadNetwork = useCallback(async () => {
    setLoadingNetwork(true);
    const { data: providers } = await supabase
      .from('hospital_profiles')
      .select('id, hospital_name, org_id, email, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    const { data: logs } = await supabase
      .from('access_logs')
      .select('hospital_name, accessed_at')
      .order('accessed_at', { ascending: false })
      .limit(200);

    const eventCount = new Map<string, number>();
    const lastAccess = new Map<string, string>();
    (logs || []).forEach((row: any) => {
      if (!row.hospital_name) return;
      eventCount.set(row.hospital_name, (eventCount.get(row.hospital_name) || 0) + 1);
      if (!lastAccess.has(row.hospital_name)) lastAccess.set(row.hospital_name, row.accessed_at);
    });

    setNetwork(
      (providers || []).map((provider: any) => {
        const name = provider.hospital_name || provider.email || 'Provider facility';
        return {
          id: String(provider.id || provider.org_id),
          name,
          location: provider.org_id || 'Provider network',
          accessEvents: eventCount.get(name) || 0,
          lastAccess: lastAccess.get(name) || null,
        };
      })
    );
    setLoadingNetwork(false);
  }, [supabase]);

  useEffect(() => {
    void loadAuthorisedRecords();
    void loadAudit();
    void loadNetwork();
  }, [loadAudit, loadAuthorisedRecords, loadNetwork]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('selorah_user');
    navigate('/login');
  };

  const menuItems = [
    { name: 'Home', icon: HomeIcon, path: '/insurer' },
    { name: 'Claims', icon: DocumentTextIcon, path: '/insurer/claims' },
    { name: 'Records', icon: ShieldCheckIcon, path: '/insurer/records' },
    { name: 'Network', icon: BuildingOffice2Icon, path: '/insurer/providers' },
    { name: 'Settings', icon: Cog6ToothIcon, path: '/insurer/settings' },
  ];

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/insurer') return 'Dashboard';
    if (path.startsWith('/insurer/claims')) return 'Claims support';
    if (path.startsWith('/insurer/records')) return 'Authorised records';
    if (path.startsWith('/insurer/access-log')) return 'Access log';
    if (path.startsWith('/insurer/providers')) return 'Providers network';
    if (path.startsWith('/insurer/settings')) return 'Settings and compliance';
    return 'Insurer Portal';
  };

  const filteredClaims = useMemo(() => {
    const query = claimQuery.trim().toLowerCase();
    if (!query) return claims;
    return claims.filter(
      (claim) =>
        claim.id.toLowerCase().includes(query) ||
        claim.policy.toLowerCase().includes(query) ||
        claim.member.toLowerCase().includes(query)
    );
  }, [claims, claimQuery]);

  const requestRecords = (claim: Claim) => {
    setClaims((previous) =>
      previous.map((row) =>
        row.id === claim.id
          ? { ...row, consent: 'Authorised', requestedAt: new Date().toLocaleDateString() }
          : row
      )
    );
    setSelectedClaim(null);
    success(`Record request sent for ${claim.id}. The member will see the request in Selorah.`);
  };

  const exportAudit = () => {
    const rows = [
      ['Member', 'Action', 'Staff', 'Accessed at', 'Duration', 'Status'],
      ...auditEntries.map((entry) => [
        entry.patientName,
        entry.action,
        entry.staffName,
        formatDateTime(entry.accessedAt),
        entry.duration,
        entry.status,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `selorah-insurer-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    success('Access report downloaded.');
  };

  const saveSettings = () => {
    if (!settings.organisation.trim() || !settings.contactEmail.trim()) {
      toastError('Add the organisation name and compliance contact email.', 'Details needed');
      return;
    }
    localStorage.setItem('selorah_insurer_settings', JSON.stringify(settings));
    setOrganisation(settings.organisation.trim());
    setSaved(true);
    success('Compliance settings saved.');
    window.setTimeout(() => setSaved(false), 2400);
  };

  const stats = {
    claims: claims.length,
    pending: claims.filter((claim) => claim.status === 'Pending').length,
    authorised: records.length,
    audit: auditEntries.length,
  };

  return (
    <div className="flex app-shell dashboard-shell overflow-hidden bg-[#F8F9FE] font-sora selection:bg-primary/30">
      <SEOTitle title={`${getPageTitle()} | Insurer Portal`} />

      <PortalSidebar
        role="insurer"
        roleTag="Insurer"
        menuItems={menuItems}
        user={user}
        sidebarBg="bg-[#1A4D2E]"
        logoutBg="bg-[#4F6F52]"
        avatarGradient="bg-gradient-to-tr from-[#1A4D2E] to-[#4F6F52]"
        roleDescription={organisation}
        mobileOpen={isMobileNavOpen}
        onMobileClose={() => setIsMobileNavOpen(false)}
        profilePath="/insurer/settings"
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <PortalTopbar
          title={getPageTitle()}
          subtitle={organisation}
          onOpenMenu={() => setIsMobileNavOpen(true)}
          user={user}
          avatarGradient="bg-gradient-to-tr from-[#1A4D2E] to-[#4F6F52]"
          onProfile={() => navigate('/insurer/settings')}
          actions={
            <button
              type="button"
              onClick={() => navigate('/insurer/access-log')}
              className="flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#1A4D2E] shadow-sm transition-colors hover:bg-green-50"
            >
              <ShieldCheckIcon className="h-4 w-4" />
              <span className="hidden sm:inline">View audit trail</span>
              <span className="sm:hidden">Audit</span>
            </button>
          }
        />

        <div
          data-scroll-root
          className="flex-1 overflow-y-auto p-4 pb-28 pt-4 md:p-5 md:pb-8 lg:p-6 lg:pb-12"
        >
          <Routes>
            <Route
              index
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight text-[#101217] sm:text-3xl">
                        Welcome back, {user?.user_metadata?.first_name || 'there'}
                      </h2>
                      <p className="mt-1 text-sm font-medium text-gray-400">
                        {organisation} · consent-first claims workspace
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/insurer/claims')}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#1A4D2E] px-5 text-xs font-bold text-white shadow-lg shadow-[#1A4D2E]/20 transition-all hover:bg-[#143d24] active:scale-[0.98]"
                    >
                      <DocumentTextIcon className="h-4 w-4" />
                      Open claims
                    </button>
                  </div>

                  <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: 'Claims in view', value: stats.claims, icon: DocumentTextIcon },
                      { label: 'Pending review', value: stats.pending, icon: ClockIcon },
                      { label: 'Authorised records', value: stats.authorised, icon: ShieldCheckIcon },
                      { label: 'Audit entries', value: stats.audit, icon: ClipboardDocumentCheckIcon },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-[28px] border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            {stat.label}
                          </p>
                          <stat.icon className="h-4 w-4 text-[#1A4D2E]" />
                        </div>
                        <p className="mt-2 text-3xl font-black tracking-tight text-[#101217]">
                          {String(stat.value).padStart(2, '0')}
                        </p>
                      </div>
                    ))}
                  </section>

                  <section className="relative overflow-hidden rounded-[32px] bg-[#1A4D2E] p-6 text-white sm:p-8">
                    <div className="absolute -right-20 -top-24 h-60 w-60 rounded-full bg-[#5FFAB0]/15 blur-3xl" />
                    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#5FFAB0]">
                          Consent first
                        </p>
                        <h3 className="mt-2 max-w-xl text-2xl font-bold leading-tight sm:text-3xl">
                          Cleaner claims start with authorised context.
                        </h3>
                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
                          Request only the records a member approved, see exactly when access
                          expires, and keep every open in the audit trail.
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                        <button
                          type="button"
                          onClick={() => navigate('/insurer/records')}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#1A4D2E]"
                        >
                          Authorised records
                          <ChevronRightIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/insurer/access-log')}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-xs font-bold text-white"
                        >
                          View audit trail
                          <ChevronRightIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        title: 'Claims support',
                        body: 'Review claims and request member-approved records.',
                        icon: DocumentTextIcon,
                        path: '/insurer/claims',
                      },
                      {
                        title: 'Authorised records',
                        body: 'See what members shared and when access ends.',
                        icon: ShieldCheckIcon,
                        path: '/insurer/records',
                      },
                      {
                        title: 'Providers network',
                        body: 'Check facilities and network coverage.',
                        icon: BuildingOffice2Icon,
                        path: '/insurer/providers',
                      },
                      {
                        title: 'Access log',
                        body: 'Audit every record open across your team.',
                        icon: ClipboardDocumentCheckIcon,
                        path: '/insurer/access-log',
                      },
                    ].map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => navigate(item.path)}
                        className="group flex items-start gap-3 rounded-[28px] border border-gray-100 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#1A4D2E]/25 hover:shadow-md"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1A4D2E]/10 text-[#1A4D2E]">
                          <item.icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-[#101217]">
                            {item.title}
                          </span>
                          <span className="mt-1 block text-[11px] font-medium leading-relaxed text-gray-400">
                            {item.body}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>

                  <section className="rounded-[28px] border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold tracking-tight text-[#101217]">
                          Recent claims
                        </h3>
                        <p className="text-xs font-medium text-gray-400">
                          The claims your team is working on now.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/insurer/claims')}
                        className="flex items-center gap-1 text-xs font-bold text-[#1A4D2E] hover:underline"
                      >
                        See all
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {claims.slice(0, 4).map((claim) => (
                        <button
                          key={claim.id}
                          type="button"
                          onClick={() => navigate('/insurer/claims')}
                          className="flex w-full items-center justify-between gap-3 py-3 text-left first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs font-bold text-[#101217]">
                              {claim.id}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] font-medium text-gray-400">
                              {claim.member} · {claim.facility}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-[#1A4D2E]/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-[#1A4D2E]">
                              {claim.consent}
                            </span>
                            <span className="rounded-full bg-gray-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-gray-500">
                              {claim.status}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="claims"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: 'Claims in view', value: stats.claims, icon: DocumentTextIcon },
                      { label: 'Pending review', value: stats.pending, icon: ClockIcon },
                      { label: 'Authorised records', value: stats.authorised, icon: ShieldCheckIcon },
                      { label: 'Audit entries', value: stats.audit, icon: ClipboardDocumentCheckIcon },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            {stat.label}
                          </p>
                          <stat.icon className="h-4 w-4 text-[#1A4D2E]" />
                        </div>
                        <p className="mt-2 text-3xl font-black tracking-tight text-[#101217]">
                          {String(stat.value).padStart(2, '0')}
                        </p>
                      </div>
                    ))}
                  </section>

                  <section className="rounded-lg border border-gray-100 bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-gray-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">Claims support</h2>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          Search a claim or policy number to request the member-approved records
                          needed to review it.
                        </p>
                      </div>
                      <div className="relative w-full sm:w-[300px]">
                        <MagnifyingGlassIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                          type="search"
                          value={claimQuery}
                          onChange={(event) => setClaimQuery(event.target.value)}
                          placeholder="Claim or policy number"
                          className="w-full rounded-md border border-gray-200 bg-gray-50 py-2.5 pl-11 pr-4 text-sm font-medium outline-none focus:border-[#1A4D2E]"
                        />
                      </div>
                    </div>

                    <div className="border-b border-amber-100 bg-amber-50 px-5 py-2.5 sm:px-6">
                      <p className="text-[10px] font-semibold text-amber-800">
                        Sample claims for workflow review. Connect your claims system for live claim
                        data.
                      </p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          <tr>
                            <th className="px-5 py-3">Claim</th>
                            <th className="px-5 py-3">Member</th>
                            <th className="px-5 py-3">Facility</th>
                            <th className="px-5 py-3">Procedure</th>
                            <th className="px-5 py-3">Amount</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3">Consent</th>
                            <th className="px-5 py-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {filteredClaims.map((claim) => (
                            <tr key={claim.id} className="hover:bg-gray-50/60">
                              <td className="px-5 py-4 font-mono text-xs font-bold text-[#101217]">
                                {claim.id}
                              </td>
                              <td className="px-5 py-4">
                                <p className="text-xs font-bold text-[#101217]">{claim.member}</p>
                                <p className="font-mono text-[10px] text-gray-400">{claim.policy}</p>
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-600">{claim.facility}</td>
                              <td className="px-5 py-4 text-xs text-gray-600">{claim.procedure}</td>
                              <td className="px-5 py-4 text-xs font-black text-[#101217]">
                                {claim.amount}
                              </td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${
                                    claim.status === 'Approved'
                                      ? 'bg-green-50 text-green-600'
                                      : claim.status === 'Denied'
                                        ? 'bg-red-50 text-red-500'
                                        : 'bg-amber-50 text-amber-600'
                                  }`}
                                >
                                  {claim.status}
                                </span>
                              </td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${
                                    claim.consent === 'Authorised'
                                      ? 'bg-green-50 text-green-600'
                                      : 'bg-gray-50 text-gray-400'
                                  }`}
                                >
                                  {claim.consent === 'Authorised' ? (
                                    <CheckCircleIcon className="h-3 w-3" />
                                  ) : (
                                    <LockClosedIcon className="h-3 w-3" />
                                  )}
                                  {claim.consent}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedClaim(claim)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1A4D2E] hover:underline"
                                >
                                  {claim.consent === 'Authorised' ? 'View context' : 'Request records'}
                                  <ChevronRightIcon className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredClaims.length === 0 && (
                        <EmptyState
                          icon={DocumentTextIcon}
                          title="No matching claims"
                          body="Check the claim or policy number, or clear the search to see the full workspace."
                        />
                      )}
                    </div>
                  </section>

                  <section className="rounded-lg border border-[#1A4D2E]/10 bg-[#1A4D2E] p-6 text-white sm:p-7">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <p className="text-[9px] font-black uppercase tracking-[0.16em] text-green-300">
                          Consent first
                        </p>
                        <h2 className="mt-2 text-xl font-bold">Cleaner claims start with authorised context.</h2>
                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
                          Never request a full medical history when a claim needs one procedure.
                          Selorah scopes the request to the consent the member gives.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/insurer/records')}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-bold text-[#1A4D2E]"
                      >
                        Open authorised records
                        <ArrowRightIcon />
                      </button>
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="records"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-[#101217]">Authorised records</h2>
                      <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-400">
                        Members who granted your organisation access, what they shared, and when the
                        access window ends. A withdrawal stops access automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void loadAuthorisedRecords();
                        success('Authorised records refreshed.');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-gray-200 bg-white px-4 text-xs font-bold text-[#1A4D2E]"
                    >
                      <ArrowPathIcon className="h-4 w-4" />
                      Refresh
                    </button>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          <tr>
                            <th className="px-5 py-4">Member</th>
                            <th className="px-5 py-4">What was shared</th>
                            <th className="px-5 py-4">Access window</th>
                            <th className="px-5 py-4">Last open</th>
                            <th className="px-5 py-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {records.map((record) => (
                            <tr key={record.id} className="hover:bg-gray-50/60">
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1A4D2E]/10 text-[10px] font-black text-[#1A4D2E]">
                                    {initials(record.patientName)}
                                  </div>
                                  <span className="text-xs font-bold text-[#101217]">
                                    {record.patientName}
                                  </span>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-600">{record.shared}</td>
                              <td className="px-5 py-4 text-xs text-gray-500">{record.expiry}</td>
                              <td className="px-5 py-4 text-xs text-gray-500">
                                {formatDateTime(record.accessedAt)}
                              </td>
                              <td className="px-5 py-4">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                                  <CheckCircleIcon className="h-3 w-3" />
                                  {record.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!loadingRecords && records.length === 0 && (
                        <EmptyState
                          icon={ShieldCheckIcon}
                          title="No authorised records yet"
                          body="When a member approves a record request, the approved context appears here with its access window and audit trail."
                        />
                      )}
                      {loadingRecords && (
                        <div className="space-y-2 p-5">
                          {[0, 1, 2].map((item) => (
                            <div key={item} className="h-14 animate-pulse rounded-xl bg-gray-50" />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {[
                      {
                        title: 'Only what was approved',
                        body: 'A member can share one procedure, one visit, or a specific date range.',
                        icon: LockClosedIcon,
                      },
                      {
                        title: 'No blanket history',
                        body: 'Claims access is scoped to the purpose the member agreed to.',
                        icon: ShieldCheckIcon,
                      },
                      {
                        title: 'Withdrawal is immediate',
                        body: 'When consent is withdrawn, the record view stops automatically.',
                        icon: XCircleIcon,
                      },
                    ].map((item) => (
                      <div
                        key={item.title}
                        className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <item.icon className="h-5 w-5 text-[#1A4D2E]" />
                        <h3 className="mt-3 text-sm font-bold text-[#101217]">{item.title}</h3>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                          {item.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              }
            />

            <Route
              path="access-log"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-[#101217]">Access log</h2>
                      <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-400">
                        The full trail for claims disputes and internal review. Download a report
                        when a member, auditor, or regulator asks for it.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={exportAudit}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#1A4D2E] px-4 text-xs font-bold text-white"
                    >
                      <ArrowDownTrayIcon className="h-4 w-4" />
                      Download report
                    </button>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          <tr>
                            <th className="px-5 py-4">Member</th>
                            <th className="px-5 py-4">Action</th>
                            <th className="px-5 py-4">Staff</th>
                            <th className="px-5 py-4">When</th>
                            <th className="px-5 py-4">Duration</th>
                            <th className="px-5 py-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {auditEntries.map((entry) => (
                            <tr key={entry.id} className="hover:bg-gray-50/60">
                              <td className="px-5 py-4 text-xs font-bold text-[#101217]">
                                {entry.patientName}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-600">{entry.action}</td>
                              <td className="px-5 py-4 text-xs font-semibold text-gray-600">
                                {entry.staffName}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-500">
                                {formatDateTime(entry.accessedAt)}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-500">{entry.duration}</td>
                              <td className="px-5 py-4">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                                  <CheckCircleIcon className="h-3 w-3" />
                                  {entry.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!loadingAudit && auditEntries.length === 0 && (
                        <EmptyState
                          icon={ClipboardDocumentCheckIcon}
                          title="No access entries yet"
                          body="Every authorised record open will appear here with the member, staff member, time, and session length."
                        />
                      )}
                      {loadingAudit && (
                        <div className="space-y-2 p-5">
                          {[0, 1, 2].map((item) => (
                            <div key={item} className="h-12 animate-pulse rounded-xl bg-gray-50" />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              }
            />

            <Route
              path="providers"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#101217]">Providers network</h2>
                    <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-400">
                      Hospitals and clinics active on Selorah, with the access events your
                      organisation can see. Use this view to understand where claims context is
                      coming from.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {network.map((provider) => (
                      <div
                        key={provider.id}
                        className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1A4D2E]/10 text-[#1A4D2E]">
                            <BuildingOffice2Icon className="h-5 w-5" />
                          </div>
                          <span className="rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                            Active
                          </span>
                        </div>
                        <h3 className="mt-4 text-sm font-bold leading-snug text-[#101217]">
                          {provider.name}
                        </h3>
                        <p className="mt-1 text-[10px] font-medium text-gray-400">
                          {provider.location}
                        </p>
                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-[#F8F9FE] px-3 py-2">
                            <p className="text-[8px] font-black uppercase tracking-[0.1em] text-gray-400">
                              Access events
                            </p>
                            <p className="mt-0.5 text-lg font-black text-[#101217]">
                              {provider.accessEvents}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#F8F9FE] px-3 py-2">
                            <p className="text-[8px] font-black uppercase tracking-[0.1em] text-gray-400">
                              Last event
                            </p>
                            <p className="mt-0.5 truncate text-[10px] font-bold text-[#101217]">
                              {provider.lastAccess ? formatDateTime(provider.lastAccess) : 'None yet'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!loadingNetwork && network.length === 0 && (
                    <div className="rounded-lg border border-gray-100 bg-white shadow-sm">
                      <EmptyState
                        icon={BuildingOffice2Icon}
                        title="No provider network data yet"
                        body="Once hospitals and clinics join Selorah, their facilities and access events will appear here."
                      />
                    </div>
                  )}

                  <div className="rounded-lg border border-blue-100 bg-primary/5 p-6">
                    <div className="flex items-start gap-3">
                      <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      <div>
                        <h3 className="text-sm font-bold text-[#101217]">Performance metrics are next</h3>
                        <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-500">
                          Response time, missing-document rates, and claim turnaround will layer on
                          top of the same consent and audit foundation. No provider data is shared
                          without a member-approved purpose.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              }
            />

            <Route
              path="settings"
              element={
                <div className="mx-auto max-w-4xl space-y-5">
                  <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1A4D2E]/10 text-[#1A4D2E]">
                        <Cog6ToothIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">
                          Organisation and compliance
                        </h2>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          Keep access narrow, retention clear, and a named compliance contact on
                          file.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 grid gap-5 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Organisation name
                        </span>
                        <input
                          type="text"
                          value={settings.organisation}
                          onChange={(event) =>
                            setSettings({ ...settings, organisation: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#1A4D2E]"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Compliance contact email
                        </span>
                        <input
                          type="email"
                          value={settings.contactEmail}
                          onChange={(event) =>
                            setSettings({ ...settings, contactEmail: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#1A4D2E]"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Audit retention
                        </span>
                        <select
                          value={settings.retention}
                          onChange={(event) =>
                            setSettings({ ...settings, retention: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#1A4D2E]"
                        >
                          <option>3 years</option>
                          <option>5 years</option>
                          <option>7 years</option>
                          <option>10 years</option>
                        </select>
                      </label>
                      <div className="rounded-xl bg-[#F8F9FE] p-4">
                        <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Named contact
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#101217]">{organisation}</p>
                        <p className="mt-0.5 text-xs font-medium text-gray-500">
                          {settings.contactEmail || 'Add a contact email'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 border-t border-gray-50 pt-6">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-gray-400">
                        Access controls
                      </h3>
                      <div className="mt-4 space-y-3">
                        {[
                          {
                            key: 'restrictToConsent' as const,
                            title: 'Require member consent for every record view',
                            body: 'No staff member can open a medical record without an approved request.',
                          },
                          {
                            key: 'autoExpire' as const,
                            title: 'Expire access automatically',
                            body: 'Close the record view when the approved window ends.',
                          },
                          {
                            key: 'logDownloads' as const,
                            title: 'Log every export',
                            body: 'Record who downloaded a report and when.',
                          },
                        ].map((item) => (
                          <label
                            key={item.key}
                            className="flex items-start justify-between gap-4 rounded-2xl bg-gray-50 p-4"
                          >
                            <span>
                              <span className="block text-sm font-bold text-[#101217]">
                                {item.title}
                              </span>
                              <span className="mt-0.5 block text-xs font-medium leading-relaxed text-gray-500">
                                {item.body}
                              </span>
                            </span>
                            <input
                              type="checkbox"
                              checked={settings[item.key]}
                              onChange={(event) =>
                                setSettings({ ...settings, [item.key]: event.target.checked })
                              }
                              className="mt-1 h-4 w-4 accent-[#1A4D2E]"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7 border-t border-gray-50 pt-6">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-gray-400">
                        Authorised staff
                      </h3>
                      <div className="mt-3 divide-y divide-gray-50">
                        {SAMPLE_TEAM.map((member) => (
                          <div
                            key={member.name}
                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                          >
                            <div>
                              <p className="text-xs font-bold text-[#101217]">{member.name}</p>
                              <p className="text-[10px] font-medium text-gray-400">{member.role}</p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${
                                member.status === 'Active'
                                  ? 'bg-green-50 text-green-600'
                                  : 'bg-amber-50 text-amber-600'
                              }`}
                            >
                              {member.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7 border-t border-gray-50 pt-6">
                      <button
                        type="button"
                        onClick={saveSettings}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1A4D2E] px-6 text-sm font-bold text-white"
                      >
                        {saved ? (
                          <>
                            <CheckCircleIcon className="h-4 w-4" />
                            Saved
                          </>
                        ) : (
                          'Save compliance settings'
                        )}
                      </button>
                      <p className="mt-3 max-w-xl text-[10px] font-medium leading-relaxed text-gray-400">
                        Selorah provides NDPR compliance support, audit exports, and a named
                        onboarding contact for every institutional plan.
                      </p>
                    </div>
                  </div>
                </div>
              }
            />

            <Route path="policyholders" element={<Navigate to="/insurer/records" replace />} />
            <Route path="analytics" element={<Navigate to="/insurer/providers" replace />} />
            <Route
              path="*"
              element={<div className="py-20 text-center text-gray-500">This page is not available.</div>}
            />
          </Routes>
        </div>
      </main>

      {selectedClaim && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-[#05081A]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-detail-title"
        >
          <div className="w-full max-w-lg rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]">
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-5 sm:p-6">
              <div>
                <p className="font-mono text-[10px] font-bold text-gray-400">{selectedClaim.id}</p>
                <h2 id="claim-detail-title" className="mt-1 text-lg font-bold text-[#101217]">
                  {selectedClaim.procedure}
                </h2>
                <p className="mt-1 text-xs font-medium text-gray-400">
                  {selectedClaim.member} · {selectedClaim.facility}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClaim(null)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F8F9FE] p-3">
                  <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                    Amount
                  </p>
                  <p className="mt-1 text-lg font-black text-[#101217]">{selectedClaim.amount}</p>
                </div>
                <div className="rounded-xl bg-[#F8F9FE] p-3">
                  <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                    Policy
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-[#101217]">
                    {selectedClaim.policy}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-green-100 bg-green-50 p-4">
                <p className="flex items-start gap-2 text-xs font-medium leading-relaxed text-green-800">
                  <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  The member sees the exact records requested, the purpose, and the access window
                  before approving. Withdrawal stops access immediately.
                </p>
              </div>

              {selectedClaim.consent === 'Authorised' ? (
                <div>
                  <h3 className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Authorised context
                  </h3>
                  <div className="mt-2 space-y-2">
                    {[
                      'Discharge summary',
                      'Procedure note',
                      'Itemised billing',
                    ].map((item) => (
                      <div
                        key={item}
                        className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2.5"
                      >
                        <span className="text-xs font-semibold text-[#101217]">{item}</span>
                        <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                          <CheckCircleIcon className="h-3 w-3" />
                          Shared
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-200 p-4">
                  <p className="text-sm font-bold text-[#101217]">No records requested yet</p>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                    Ask for only what this claim needs. The member can approve, decline, or share a
                    narrower record.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  selectedClaim.consent === 'Authorised'
                    ? navigate('/insurer/records')
                    : requestRecords(selectedClaim)
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#1A4D2E] px-5 text-sm font-bold text-white"
              >
                {selectedClaim.consent === 'Authorised'
                  ? 'Open authorised records'
                  : 'Send consent request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ArrowRightIcon() {
  return <ChevronRightIcon className="h-4 w-4" />;
}
