import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownTrayIcon,
  ArrowRightIcon,
  BeakerIcon,
  ChartBarIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CircleStackIcon,
  ClockIcon,
  Cog6ToothIcon,
  CurrencyDollarIcon,
  DocumentChartBarIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  FunnelIcon,
  HomeIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ShieldCheckIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { createClient } from '../../lib/supabase/client';
import { writeLocalSession } from '../../lib/auth/session';
import { useToast } from '../../contexts/ToastContext';
import PortalSidebar from '../../components/PortalSidebar';
import PortalTopbar from '../../components/PortalTopbar';
import SEOTitle from '../../components/SEOTitle';
import NewStudyModal from '../../components/NewStudyModal';
import {
  formatNaira,
  normalizeOptions,
  normalizeSurveyReward,
  pointsToNaira,
  type Survey,
  type SurveyQuestion,
  type SurveyStats,
} from '../../lib/surveys';

type Identity = {
  name: string;
  email: string;
  initials: string;
  institution: string;
  irb: string;
  orgId: string;
  isPro: boolean;
  verified: boolean;
};

type DataRequestStatus = 'Pending review' | 'Approved' | 'Rejected' | 'Withdrawn';

type DataRequest = {
  id: string;
  title: string;
  purpose: string;
  dataTypes: string[];
  condition: string;
  ageRange: string;
  location: string;
  ethicsReference: string;
  accessWindow: string;
  createdAt: string;
  status: DataRequestStatus;
};

type CohortFilters = {
  condition: string;
  ageMin: string;
  ageMax: string;
  location: string;
  dataTypes: string[];
};

type CohortProfile = {
  id: string;
  date_of_birth: string | null;
};

type CohortRecord = {
  patient_id: string | null;
  title: string | null;
  record_type: string | null;
};

type RequestDraft = {
  title: string;
  purpose: string;
  condition: string;
  ageRange: string;
  location: string;
  ethicsReference: string;
  dataTypes: string[];
  accessWindow: string;
};

const REQUESTS_KEY = 'selorah_researcher_requests_v1';
const SETTINGS_KEY = 'selorah_researcher_settings_v1';

const CONSENT_LANGUAGE =
  'I agree that my de-identified medical records and survey answers may be used for this research study. I understand that I can withdraw at any time. When I withdraw, access to my data stops automatically. My name and contact details are not included in the dataset unless a separate consent explicitly allows it.';

const DATA_TYPES = [
  'Clinical records',
  'Survey responses',
  'Profile and vitals',
  'Facility and visit metadata',
];

const DEFAULT_FILTERS: CohortFilters = {
  condition: '',
  ageMin: '',
  ageMax: '',
  location: '',
  dataTypes: ['Clinical records', 'Survey responses'],
};

const DEFAULT_DRAFT: RequestDraft = {
  title: '',
  purpose: '',
  condition: '',
  ageRange: '',
  location: '',
  ethicsReference: '',
  dataTypes: ['Clinical records', 'Survey responses'],
  accessWindow: '90 days',
};

function initialsOf(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email[0] || 'R').toUpperCase();
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    first: parts[0] || '',
    last: parts.slice(1).join(' '),
  };
}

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

function ageFromDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const monthDiff = today.getMonth() - date.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) age -= 1;
  return age;
}

function readRequests(): DataRequest[] {
  try {
    const raw = localStorage.getItem(REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRequests(requests: DataRequest[]) {
  localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests));
}

function statusClass(status: DataRequestStatus) {
  if (status === 'Approved') return 'bg-green-50 text-green-600';
  if (status === 'Rejected') return 'bg-red-50 text-red-500';
  if (status === 'Withdrawn') return 'bg-gray-100 text-gray-500';
  return 'bg-amber-50 text-amber-600';
}

function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: typeof BeakerIcon;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F9FE] text-gray-300">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-bold text-[#101217]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-gray-400">
        {body}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export default function ResearcherDashboard() {
  const [user, setUser] = useState<any>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [identity, setIdentity] = useState<Identity>({
    name: 'Researcher',
    email: '',
    initials: 'R',
    institution: 'Independent researcher',
    irb: '',
    orgId: '',
    isPro: false,
    verified: false,
  });
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [stats, setStats] = useState<Record<string, SurveyStats>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSurvey, setActiveSurvey] = useState<Survey | null>(null);
  const [isNewSurveyOpen, setIsNewSurveyOpen] = useState(false);
  const [dbStats, setDbStats] = useState({ patients: 0, records: 0 });
  const [cohortProfiles, setCohortProfiles] = useState<CohortProfile[]>([]);
  const [cohortRecords, setCohortRecords] = useState<CohortRecord[]>([]);
  const [cohortLimited, setCohortLimited] = useState(false);
  const [filters, setFilters] = useState<CohortFilters>(DEFAULT_FILTERS);
  const [cohortPreview, setCohortPreview] = useState<{ count: number; note: string } | null>(null);
  const [requests, setRequests] = useState<DataRequest[]>(() => readRequests());
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [requestDraft, setRequestDraft] = useState<RequestDraft>(DEFAULT_DRAFT);
  const [settings, setSettings] = useState({
    full_name: '',
    institution: '',
    irb_number: '',
    project_code: '',
    notifyRequests: true,
    notifyWithdrawals: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const supabase = useMemo(() => createClient(), []);
  const { success, error: toastError } = useToast();

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        navigate('/login', { replace: true });
        return;
      }

      const [userRes, researcherRes, surveyRes, statsRes] = await Promise.all([
        supabase
          .from('users')
          .select('role, email, verification_status')
          .eq('id', authUser.id)
          .maybeSingle(),
        supabase
          .from('researcher_profiles')
          .select('full_name, institution, irb_number, org_id')
          .eq('user_id', authUser.id)
          .maybeSingle(),
        supabase
          .from('surveys')
          .select('*')
          .eq('researcher_id', authUser.id)
          .order('created_at', { ascending: false }),
        supabase.rpc('survey_stats'),
      ]);

      if (surveyRes.error) throw surveyRes.error;

      const researcher = researcherRes.data;
      const meta = authUser.user_metadata || {};
      const displayName =
        researcher?.full_name ||
        [meta.first_name, meta.last_name].filter(Boolean).join(' ') ||
        authUser.email?.split('@')[0] ||
        'Researcher';
      const institution = researcher?.institution || meta.organization_name || 'Independent researcher';
      const isPro =
        meta.is_pro === true ||
        Boolean(meta.pro_expires_at && new Date(meta.pro_expires_at).getTime() > Date.now());
      const verified = userRes.data?.verification_status === 'verified';
      const nameParts = splitName(displayName);

      setIdentity({
        name: displayName,
        email: authUser.email || '',
        initials: initialsOf(displayName, authUser.email || ''),
        institution,
        irb: researcher?.irb_number || '',
        orgId: researcher?.org_id || '',
        isPro,
        verified,
      });

      setUser({
        email: authUser.email,
        user_metadata: {
          first_name: nameParts.first,
          last_name: nameParts.last,
          organization_name: institution,
          is_pro: isPro,
        },
      });

      writeLocalSession({
        id: authUser.id,
        email: authUser.email,
        first_name: nameParts.first,
        last_name: nameParts.last,
        role: 'researcher',
        org_id: researcher?.org_id || undefined,
        is_pro: isPro,
      });

      setSettings((previous) => ({
        ...previous,
        full_name: displayName,
        institution,
        irb_number: researcher?.irb_number || '',
        project_code:
          JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')?.project_code ||
          researcher?.org_id ||
          '',
      }));

      const rows = (surveyRes.data || []) as Survey[];
      const ids = rows.map((row) => row.id);

      let questionRows: SurveyQuestion[] = [];
      if (ids.length > 0) {
        const { data } = await supabase
          .from('survey_questions')
          .select('id, survey_id, position, prompt, question_type, options, required')
          .in('survey_id', ids)
          .order('position', { ascending: true });

        questionRows = ((data || []) as SurveyQuestion[]).map((question) => ({
          ...question,
          options: normalizeOptions(question.options),
        }));
      }

      const grouped = new Map<string, SurveyQuestion[]>();
      for (const question of questionRows) {
        const list = grouped.get(question.survey_id) || [];
        list.push(question);
        grouped.set(question.survey_id, list);
      }

      setSurveys(
        rows.map((row) => ({
          ...row,
          questions: grouped.get(row.id) || [],
        }))
      );

      const surveyById = new Map(rows.map((row) => [row.id, row]));
      const statMap: Record<string, SurveyStats> = {};
      for (const row of (statsRes.data || []) as SurveyStats[]) {
        statMap[row.survey_id] = {
          survey_id: row.survey_id,
          responses: Number(row.responses || 0),
          points_awarded: Number(row.points_awarded || 0),
          reward_naira: normalizeSurveyReward(
            {
              points_awarded: row.points_awarded,
              reward_naira: row.reward_naira,
            },
            surveyById.get(row.survey_id)?.points
          ),
        };
      }
      setStats(statMap);
    } catch (error) {
      console.error('Researcher portal failed to load:', error);
      setLoadError(
        error instanceof Error ? error.message : 'The researcher portal could not be loaded.'
      );
    } finally {
      setLoading(false);
    }
  }, [navigate, supabase]);

  const loadDataCounts = useCallback(async () => {
    try {
      const [
        { count: patientCount },
        { count: recordCount },
        { data: profiles, error: profileError },
        { data: records, error: recordError },
      ] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'patient'),
        supabase.from('medical_records').select('*', { count: 'exact', head: true }),
        supabase
          .from('patient_profiles')
          .select('id, date_of_birth')
          .limit(1000),
        supabase
          .from('medical_records')
          .select('patient_id, title, record_type')
          .limit(1500),
      ]);

      setDbStats({
        patients: patientCount || 0,
        records: recordCount || 0,
      });

      if (profileError || recordError) {
        setCohortLimited(true);
        setCohortProfiles([]);
        setCohortRecords([]);
      } else {
        setCohortLimited(false);
        setCohortProfiles((profiles || []) as CohortProfile[]);
        setCohortRecords((records || []) as CohortRecord[]);
      }
    } catch (error) {
      console.error('Failed to fetch cohort counts:', error);
      setCohortLimited(true);
    }
  }, [supabase]);

  useEffect(() => {
    void loadPortal();
    void loadDataCounts();
  }, [loadDataCounts, loadPortal]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('selorah_user');
    navigate('/login');
  };

  const menuItems = [
    { name: 'Home', icon: HomeIcon, path: '/researcher' },
    { name: 'Discover', icon: MagnifyingGlassIcon, path: '/researcher/discover' },
    { name: 'Requests', icon: DocumentTextIcon, path: '/researcher/requests' },
    { name: 'Datasets', icon: CircleStackIcon, path: '/researcher/datasets' },
    { name: 'Settings', icon: Cog6ToothIcon, path: '/researcher/settings' },
  ];

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/researcher') return 'Dashboard';
    if (path.startsWith('/researcher/discover')) return 'Discover and cohorts';
    if (path.startsWith('/researcher/requests')) return 'Requests';
    if (path.startsWith('/researcher/datasets')) return 'Datasets';
    if (path.startsWith('/researcher/consent')) return 'Consent and ethics';
    if (path.startsWith('/researcher/settings')) return 'Settings';
    return 'Researcher Portal';
  };

  const totals = useMemo(() => {
    const rows = Object.values(stats);
    return {
      responses: rows.reduce((sum, row) => sum + Number(row.responses || 0), 0),
      points: rows.reduce((sum, row) => sum + Number(row.points_awarded || 0), 0),
      rewards: rows.reduce((sum, row) => sum + Number(row.reward_naira || 0), 0),
      open: surveys.filter((survey) => survey.is_active).length,
    };
  }, [stats, surveys]);

  const openRequestModal = (prefill?: Partial<RequestDraft>) => {
    setRequestDraft({
      ...DEFAULT_DRAFT,
      condition: filters.condition,
      ageRange:
        filters.ageMin || filters.ageMax
          ? `${filters.ageMin || 'Any'} to ${filters.ageMax || 'Any'}`
          : '',
      location: filters.location,
      dataTypes: filters.dataTypes,
      ...prefill,
    });
    setIsRequestOpen(true);
  };

  const previewCohort = () => {
    if (cohortLimited) {
      setCohortPreview({
        count: 0,
        note: 'Live patient-level preview needs verified research access. You can still send a request and our team will calculate the cohort.',
      });
      return;
    }

    const min = filters.ageMin ? Number(filters.ageMin) : null;
    const max = filters.ageMax ? Number(filters.ageMax) : null;
    const condition = filters.condition.trim().toLowerCase();

    let matching = cohortProfiles.filter((profile) => {
      const age = ageFromDate(profile.date_of_birth);
      if (min !== null && (age === null || age < min)) return false;
      if (max !== null && (age === null || age > max)) return false;
      return true;
    });

    if (condition) {
      const matchingIds = new Set(
        cohortRecords
          .filter((record) =>
            `${record.title || ''} ${record.record_type || ''}`.toLowerCase().includes(condition)
          )
          .map((record) => record.patient_id)
          .filter(Boolean)
      );
      matching = matching.filter((profile) => matchingIds.has(profile.id));
    }

    setCohortPreview({
      count: matching.length,
      note:
        matching.length === 0
          ? 'No matching patients in the live preview. Try a broader condition or age range, or send a request so the research team can review availability.'
          : 'This is an aggregate count only. No names, contact details, or raw records are shown.',
    });
  };

  const submitRequest = () => {
    if (requestDraft.title.trim().length < 4) {
      toastError('Add a clear study title.', 'Request not sent');
      return;
    }
    if (requestDraft.purpose.trim().length < 20) {
      toastError('Describe the research question and how the data will be used.', 'Request not sent');
      return;
    }
    if (requestDraft.dataTypes.length === 0) {
      toastError('Select at least one data type.', 'Request not sent');
      return;
    }

    const next: DataRequest = {
      id: `REQ-${Date.now().toString().slice(-6)}`,
      title: requestDraft.title.trim(),
      purpose: requestDraft.purpose.trim(),
      dataTypes: requestDraft.dataTypes,
      condition: requestDraft.condition.trim(),
      ageRange: requestDraft.ageRange.trim(),
      location: requestDraft.location.trim(),
      ethicsReference: requestDraft.ethicsReference.trim(),
      accessWindow: requestDraft.accessWindow,
      createdAt: new Date().toISOString(),
      status: 'Pending review',
    };

    const updated = [next, ...requests];
    setRequests(updated);
    writeRequests(updated);
    setIsRequestOpen(false);
    success('Data request sent for ethics and availability review.', 'Request created');
    navigate('/researcher/requests');
  };

  const withdrawRequest = (id: string) => {
    const updated = requests.map((request) =>
      request.id === id ? { ...request, status: 'Withdrawn' as const } : request
    );
    setRequests(updated);
    writeRequests(updated);
    success('Request withdrawn. No dataset access will be granted.');
  };

  const handleSurveyCreated = (survey: Survey) => {
    setSurveys((previous) => [survey, ...previous]);
    setStats((previous) => ({
      ...previous,
      [survey.id]: {
        survey_id: survey.id,
        responses: 0,
        points_awarded: 0,
        reward_naira: 0,
      },
    }));
    setIsNewSurveyOpen(false);
    success('Survey published. It is now open for participants.', 'Survey created');
  };

  const toggleSurvey = async (survey: Survey) => {
    const next = !survey.is_active;
    const { error } = await supabase
      .from('surveys')
      .update({ is_active: next, updated_at: new Date().toISOString() })
      .eq('id', survey.id);

    if (error) {
      toastError(error.message, 'Survey not updated');
      return;
    }

    setSurveys((previous) =>
      previous.map((row) => (row.id === survey.id ? { ...row, is_active: next } : row))
    );
    setActiveSurvey((previous) =>
      previous && previous.id === survey.id ? { ...previous, is_active: next } : previous
    );
    success(next ? 'The survey is open for responses.' : 'The survey is paused.', 'Survey updated');
  };

  const saveSettings = async () => {
    if (!settings.full_name.trim() || !settings.institution.trim()) {
      toastError('Add your full name and institution.', 'Profile not saved');
      return;
    }

    setSavingSettings(true);

    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) throw new Error('Sign in again to update your profile.');

      const { error } = await supabase.from('researcher_profiles').upsert(
        {
          user_id: authUser.id,
          full_name: settings.full_name.trim(),
          institution: settings.institution.trim(),
          irb_number: settings.irb_number.trim() || null,
        },
        { onConflict: 'user_id' }
      );

      if (error) throw error;

      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          project_code: settings.project_code,
          notifyRequests: settings.notifyRequests,
          notifyWithdrawals: settings.notifyWithdrawals,
        })
      );

      const nameParts = splitName(settings.full_name.trim());
      setIdentity((previous) => ({
        ...previous,
        name: settings.full_name.trim(),
        initials: initialsOf(settings.full_name.trim(), previous.email),
        institution: settings.institution.trim(),
        irb: settings.irb_number.trim(),
      }));
      setUser((previous: any) => ({
        ...previous,
        user_metadata: {
          ...previous?.user_metadata,
          first_name: nameParts.first,
          last_name: nameParts.last,
          organization_name: settings.institution.trim(),
        },
      }));
      writeLocalSession({
        first_name: nameParts.first,
        last_name: nameParts.last,
        org_id: identity.orgId || undefined,
      });

      success('Researcher identity updated.', 'Saved');
    } catch (error) {
      toastError(
        error instanceof Error ? error.message : 'The profile could not be saved.',
        'Profile not saved'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const exportEthicsPack = () => {
    const lines = [
      'SELORAH RESEARCH ETHICS PACK',
      '============================',
      `Researcher: ${identity.name}`,
      `Institution: ${identity.institution}`,
      `Email: ${identity.email}`,
      `IRB reference: ${identity.irb || 'Not provided'}`,
      `Organisation ID: ${identity.orgId || 'Not provided'}`,
      '',
      'CONSENT LANGUAGE PATIENTS SEE',
      CONSENT_LANGUAGE,
      '',
      'WITHDRAWAL POLICY',
      'A patient can withdraw consent at any time. Access to the dataset stops automatically when consent is withdrawn.',
      '',
      'ACTIVE DATA REQUESTS',
      ...(requests.length
        ? requests.map(
            (request) =>
              `${request.id} | ${request.title} | ${request.status} | ${request.dataTypes.join(', ')}`
          )
        : ['No data requests created yet.']),
      '',
      'SURVEY AGGREGATES',
      ...(surveys.length
        ? surveys.map(
            (survey) =>
              `${survey.title} | ${stats[survey.id]?.responses || 0} responses | ${survey.is_active ? 'Open' : 'Paused'}`
          )
        : ['No surveys created yet.']),
      '',
      `Generated: ${new Date().toLocaleString()}`,
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'selorah-ethics-pack.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    success('Ethics pack downloaded.');
  };

  const downloadSurveyAggregate = (survey: Survey) => {
    const stat = stats[survey.id];
    const rows = [
      ['Survey', survey.title],
      ['Category', survey.category],
      ['Responses', String(stat?.responses || 0)],
      ['Points awarded', String(stat?.points_awarded || 0)],
      ['Rewards paid', formatNaira(Number(stat?.reward_naira || 0))],
      ['Questions', String(survey.questions?.length || 0)],
      ['Generated', new Date().toISOString()],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `survey-aggregate-${survey.id.slice(0, 8)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    success('Aggregate dataset downloaded.');
  };

  const approvedRequests = requests.filter((request) => request.status === 'Approved');
  const activeSurveys = surveys.filter((survey) => survey.is_active).length;
  const surveyDetailStats = activeSurvey ? stats[activeSurvey.id] : undefined;

  const updateDraftType = (type: string) => {
    setRequestDraft((previous) => ({
      ...previous,
      dataTypes: previous.dataTypes.includes(type)
        ? previous.dataTypes.filter((item) => item !== type)
        : [...previous.dataTypes, type],
    }));
  };

  const updateFilterType = (type: string) => {
    setFilters((previous) => ({
      ...previous,
      dataTypes: previous.dataTypes.includes(type)
        ? previous.dataTypes.filter((item) => item !== type)
        : [...previous.dataTypes, type],
    }));
  };

  return (
    <div className="flex app-shell dashboard-shell overflow-hidden bg-[#F8F9FE] font-sora selection:bg-primary/30">
      <SEOTitle title={`${getPageTitle()} | Researcher Portal`} />

      <PortalSidebar
        role="researcher"
        roleTag="Researcher"
        menuItems={menuItems}
        user={user}
        sidebarBg="bg-[#050038]"
        logoutBg="bg-[#1A1B2E]"
        avatarGradient="bg-gradient-to-tr from-[#050038] to-primary"
        roleDescription={identity.verified ? 'Verified researcher' : 'Researcher'}
        plan={identity.isPro ? 'pro' : 'free'}
        mobileOpen={isMobileNavOpen}
        onMobileClose={() => setIsMobileNavOpen(false)}
        profilePath="/researcher/settings"
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <PortalTopbar
          title={getPageTitle()}
          subtitle={identity.institution}
          onOpenMenu={() => setIsMobileNavOpen(true)}
          user={user}
          avatarGradient="bg-gradient-to-tr from-[#050038] to-primary"
          onProfile={() => navigate('/researcher/settings')}
          actions={
            <button
              type="button"
              onClick={() => openRequestModal()}
              className="flex min-h-[40px] items-center gap-2 rounded-full bg-[#050038] px-4 text-xs font-bold text-white shadow-lg transition-colors hover:bg-black"
            >
              <PlusIcon className="h-4 w-4" />
              <span className="hidden sm:inline">New data request</span>
              <span className="sm:hidden">Request</span>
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
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-2xl font-bold tracking-tight text-[#101217] sm:text-3xl">
                          Welcome back, {identity.name || 'researcher'}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.1em] ${
                            identity.verified
                              ? 'bg-green-50 text-green-600'
                              : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          <CheckBadgeIcon className="h-3 w-3" />
                          {identity.verified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-gray-400">
                        {identity.institution} · consent-first research workspace
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openRequestModal()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#050038] px-5 text-xs font-bold text-white shadow-lg shadow-[#050038]/20 transition-all hover:bg-black active:scale-[0.98]"
                    >
                      <PlusIcon className="h-4 w-4" />
                      New data request
                    </button>
                  </div>

                  <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: 'Patients', value: dbStats.patients, icon: UsersIcon },
                      { label: 'Records', value: dbStats.records, icon: DocumentTextIcon },
                      { label: 'Surveys', value: surveys.length, icon: ChartBarIcon },
                      { label: 'Requests', value: requests.length, icon: CircleStackIcon },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-[28px] border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            {item.label}
                          </p>
                          <item.icon className="h-4 w-4 text-[#050038]" />
                        </div>
                        <p className="mt-2 text-3xl font-black tracking-tight text-[#101217]">
                          {item.value.toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </section>

                  <section className="relative overflow-hidden rounded-[32px] bg-[#050038] p-6 text-white sm:p-8">
                    <div className="absolute -right-20 -top-24 h-60 w-60 rounded-full bg-primary/30 blur-3xl" />
                    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                          Consent first
                        </p>
                        <h3 className="mt-2 max-w-xl text-2xl font-bold leading-tight sm:text-3xl">
                          Research with consent built in.
                        </h3>
                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
                          Build aggregate cohorts, request only the data you need, and keep patient
                          identity out of the dataset by default.
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                        <button
                          type="button"
                          onClick={() => navigate('/researcher/discover')}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#050038]"
                        >
                          Discover cohorts
                          <ArrowRightIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/researcher/consent')}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-xs font-bold text-white"
                        >
                          Consent and ethics
                          <ArrowRightIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        title: 'Discover',
                        body: 'Build a cohort from aggregate data.',
                        icon: MagnifyingGlassIcon,
                        path: '/researcher/discover',
                      },
                      {
                        title: 'Requests',
                        body: 'Track every data request and its status.',
                        icon: DocumentTextIcon,
                        path: '/researcher/requests',
                      },
                      {
                        title: 'Datasets',
                        body: 'Open the datasets you have access to.',
                        icon: CircleStackIcon,
                        path: '/researcher/datasets',
                      },
                      {
                        title: 'Consent and ethics',
                        body: 'Review consent language and ethics packs.',
                        icon: ShieldCheckIcon,
                        path: '/researcher/consent',
                      },
                    ].map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => navigate(item.path)}
                        className="group flex items-start gap-3 rounded-[28px] border border-gray-100 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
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
                          Active requests
                        </h3>
                        <p className="text-xs font-medium text-gray-400">
                          Your latest data requests and their status.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/researcher/requests')}
                        className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                      >
                        See all
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {requests.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-gray-200 bg-[#F8F9FE] px-4 py-8 text-center">
                        <DocumentTextIcon className="mx-auto h-7 w-7 text-gray-300" />
                        <p className="mt-2 text-sm font-bold text-[#101217]">No requests yet</p>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          Start with a cohort and request the data you need.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {requests.slice(0, 4).map((request) => (
                          <button
                            key={request.id}
                            type="button"
                            onClick={() => navigate('/researcher/requests')}
                            className="flex w-full items-center justify-between gap-3 py-3 text-left first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#101217]">
                                {request.title}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] font-medium text-gray-400">
                                {request.dataTypes.join(' · ')}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-primary">
                              {request.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              }
            />

            <Route
              path="discover"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <section className="relative overflow-hidden rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
                    <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#050038] to-primary text-lg font-black text-white">
                          {identity.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="truncate text-xl font-bold tracking-tight text-[#101217]">
                              {identity.name}
                            </h2>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] ${
                                identity.verified
                                  ? 'bg-green-50 text-green-600'
                                  : 'bg-amber-50 text-amber-600'
                              }`}
                            >
                              <CheckBadgeIcon className="h-3 w-3" />
                              {identity.verified ? 'Verified' : 'Pending'}
                            </span>
                          </div>
                          <p className="truncate text-xs font-medium text-gray-400">
                            {identity.institution} · {identity.email || 'Signed in account'}
                          </p>
                          <p className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-gray-500">
                            <ShieldCheckIcon className="h-3.5 w-3.5 text-primary" />
                            Consent-first access. Patient identity stays out of datasets by default.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[360px]">
                        {[
                          { label: 'Patients', value: dbStats.patients },
                          { label: 'Records', value: dbStats.records },
                          { label: 'Surveys', value: surveys.length },
                          { label: 'Requests', value: requests.length },
                        ].map((item) => (
                          <div key={item.label} className="rounded-xl bg-[#F8F9FE] px-3 py-2.5">
                            <p className="text-[8px] font-black uppercase tracking-[0.12em] text-gray-400">
                              {item.label}
                            </p>
                            <p className="mt-0.5 text-lg font-black text-[#101217]">
                              {item.value.toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                    <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-bold text-[#101217]">Build a cohort</h2>
                          <p className="mt-1 text-xs font-medium text-gray-400">
                            Filter on structured data. The preview shows aggregate counts only.
                          </p>
                        </div>
                        <FunnelIcon className="h-5 w-5 text-gray-300" />
                      </div>

                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="block sm:col-span-2">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Condition or clinical focus
                          </span>
                          <div className="relative">
                            <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                              type="text"
                              value={filters.condition}
                              onChange={(event) =>
                                setFilters({ ...filters, condition: event.target.value })
                              }
                              placeholder="e.g. hypertension, diabetes, malaria"
                              className="w-full border border-gray-100 bg-gray-50 py-2.5 pl-10 pr-3 text-sm font-medium outline-none focus:border-primary"
                            />
                          </div>
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Age from
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={filters.ageMin}
                            onChange={(event) =>
                              setFilters({ ...filters, ageMin: event.target.value })
                            }
                            placeholder="18"
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Age to
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={filters.ageMax}
                            onChange={(event) =>
                              setFilters({ ...filters, ageMax: event.target.value })
                            }
                            placeholder="65"
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Location
                          </span>
                          <select
                            value={filters.location}
                            onChange={(event) =>
                              setFilters({ ...filters, location: event.target.value })
                            }
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                          >
                            <option value="">Any location</option>
                            <option>Lagos</option>
                            <option>Abuja</option>
                            <option>Port Harcourt</option>
                            <option>Kano</option>
                            <option>Ibadan</option>
                          </select>
                        </label>
                      </div>

                      <div className="mt-4">
                        <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Data types
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {DATA_TYPES.map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => updateFilterType(type)}
                              className={`rounded-md border px-3 py-1.5 text-[10px] font-bold transition-colors ${
                                filters.dataTypes.includes(type)
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-gray-200 bg-white text-gray-500'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={previewCohort}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-primary px-5 text-xs font-bold text-white"
                        >
                          Preview cohort
                          <ArrowRightIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openRequestModal()}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-gray-200 bg-white px-5 text-xs font-bold text-[#101217]"
                        >
                          Request data
                        </button>
                      </div>

                      {cohortPreview && (
                        <div className="mt-4 rounded-lg border border-blue-100 bg-primary/5 p-4">
                          <p className="text-[9px] font-black uppercase tracking-[0.12em] text-primary">
                            Aggregate preview
                          </p>
                          <p className="mt-1 text-3xl font-black tracking-tight text-[#101217]">
                            {cohortPreview.count.toLocaleString()}
                          </p>
                          <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                            {cohortPreview.note}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              openRequestModal({
                                condition: filters.condition,
                                ageRange:
                                  filters.ageMin || filters.ageMax
                                    ? `${filters.ageMin || 'Any'} to ${filters.ageMax || 'Any'}`
                                    : '',
                                location: filters.location,
                                dataTypes: filters.dataTypes,
                              })
                            }
                            className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-primary"
                          >
                            Request this cohort
                            <ArrowRightIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </section>

                    <section className="space-y-4">
                      <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <h3 className="text-lg font-bold text-[#101217]">Available data</h3>
                        <div className="mt-4 space-y-3">
                          {[
                            {
                              title: 'Clinical records',
                              body: 'Record type, facility, and document metadata without identity.',
                              icon: DocumentTextIcon,
                            },
                            {
                              title: 'Survey aggregates',
                              body: 'Response counts, points awarded, and reward totals for your studies.',
                              icon: ChartBarIcon,
                            },
                            {
                              title: 'Profile and vitals',
                              body: 'Age range, sex, blood group, and genotype when consented.',
                              icon: UsersIcon,
                            },
                          ].map((item) => (
                            <div key={item.title} className="flex items-start gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <item.icon className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-bold text-[#101217]">{item.title}</p>
                                <p className="mt-0.5 text-[10px] font-medium leading-relaxed text-gray-500">
                                  {item.body}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#050038]/10 bg-[#050038] p-5 text-white sm:p-6">
                        <ShieldCheckIcon className="h-6 w-6 text-[#5FFAB0]" />
                        <h3 className="mt-3 text-base font-bold">Consent is the product.</h3>
                        <p className="mt-2 text-xs leading-relaxed text-white/60">
                          A withdrawal removes access automatically. We never show raw identifiable
                          data by default, even when a cohort is large.
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('/researcher/consent')}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#5FFAB0]"
                        >
                          Review consent and ethics
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </section>
                  </div>

                  {loadError && (
                    <div className="rounded-lg border border-amber-100 bg-amber-50 px-5 py-4">
                      <p className="text-sm font-bold text-amber-800">Portal data did not load</p>
                      <p className="mt-1 text-xs font-medium leading-relaxed text-amber-700">
                        {loadError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadPortal()}
                        className="mt-3 min-h-[38px] rounded-md bg-amber-500 px-4 text-[11px] font-bold text-white"
                      >
                        Try again
                      </button>
                    </div>
                  )}
                </div>
              }
            />

            <Route
              path="requests"
              element={
                <div className="mx-auto max-w-6xl space-y-6">
                  <section>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">Data access requests</h2>
                        <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-400">
                          Every request states the research question, the fields you need, and how
                          the data will be protected. Patients stay in control.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openRequestModal()}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-primary px-5 text-xs font-bold text-white"
                      >
                        <PlusIcon className="h-4 w-4" />
                        New data request
                      </button>
                    </div>

                    <div className="mt-5 space-y-3">
                      {requests.map((request) => (
                        <article
                          key={request.id}
                          className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] font-bold text-gray-400">
                                  {request.id}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${statusClass(request.status)}`}
                                >
                                  {request.status}
                                </span>
                              </div>
                              <h3 className="mt-2 text-base font-bold text-[#101217]">
                                {request.title}
                              </h3>
                              <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-500">
                                {request.purpose}
                              </p>
                            </div>
                            <span className="text-[10px] font-medium text-gray-400">
                              {formatDateTime(request.createdAt)}
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            {request.dataTypes.map((type) => (
                              <span
                                key={type}
                                className="rounded-full bg-[#F8F9FE] px-2.5 py-1 text-[9px] font-bold text-gray-500"
                              >
                                {type}
                              </span>
                            ))}
                            {request.condition && (
                              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-bold text-primary">
                                {request.condition}
                              </span>
                            )}
                            {request.accessWindow && (
                              <span className="rounded-full bg-[#F8F9FE] px-2.5 py-1 text-[9px] font-bold text-gray-500">
                                {request.accessWindow}
                              </span>
                            )}
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-50 pt-3">
                            <p className="text-[10px] font-medium text-gray-400">
                              Ethics reference: {request.ethicsReference || 'Not provided'}
                            </p>
                            {request.status === 'Pending review' && (
                              <button
                                type="button"
                                onClick={() => withdrawRequest(request.id)}
                                className="text-[10px] font-bold text-red-500 hover:underline"
                              >
                                Withdraw request
                              </button>
                            )}
                          </div>
                        </article>
                      ))}

                      {requests.length === 0 && (
                        <EmptyState
                          icon={DocumentTextIcon}
                          title="No data requests yet"
                          body="Start with a clear research question. The team reviews availability, ethics, and consent before any dataset is released."
                          action={
                            <button
                              type="button"
                              onClick={() => openRequestModal()}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-primary px-5 text-xs font-bold text-white"
                            >
                              <PlusIcon className="h-4 w-4" />
                              Create a request
                            </button>
                          }
                        />
                      )}
                    </div>
                  </section>

                  <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">
                          Patient surveys and studies
                        </h2>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          Ask consented questions and see aggregate counts only. Participant
                          identity stays out of the results.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsNewSurveyOpen(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#050038] px-4 text-xs font-bold text-white"
                      >
                        <PlusIcon className="h-4 w-4" />
                        New survey
                      </button>
                    </div>

                    {loading ? (
                      <div className="mt-5 grid gap-3 md:grid-cols-2">
                        {[0, 1].map((item) => (
                          <div key={item} className="h-40 animate-pulse rounded-2xl bg-gray-50" />
                        ))}
                      </div>
                    ) : surveys.length === 0 ? (
                      <div className="mt-5">
                        <EmptyState
                          icon={BeakerIcon}
                          title="No surveys yet"
                          body="Create a survey to collect consented answers. Participants see the reward and every question before they start."
                          action={
                            <button
                              type="button"
                              onClick={() => setIsNewSurveyOpen(true)}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[#050038] px-5 text-xs font-bold text-white"
                            >
                              <PlusIcon className="h-4 w-4" />
                              Create a survey
                            </button>
                          }
                        />
                      </div>
                    ) : (
                      <div className="mt-5 grid gap-3 md:grid-cols-2">
                        {surveys.map((survey) => {
                          const stat = stats[survey.id];
                          return (
                            <article
                              key={survey.id}
                              className="flex flex-col rounded-lg border border-gray-100 p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${
                                    survey.is_active
                                      ? 'bg-green-50 text-green-600'
                                      : 'bg-amber-50 text-amber-600'
                                  }`}
                                >
                                  {survey.is_active ? 'Open' : 'Paused'}
                                </span>
                                <span className="text-[10px] font-semibold text-gray-400">
                                  {survey.category}
                                </span>
                              </div>
                              <h3 className="mt-2 text-sm font-bold leading-snug text-[#101217]">
                                {survey.title}
                              </h3>
                              <p className="mt-1 line-clamp-2 text-xs font-medium leading-relaxed text-gray-500">
                                {survey.summary}
                              </p>
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FE] px-2.5 py-1 text-[9px] font-semibold text-gray-500">
                                  <UsersIcon className="h-3 w-3" />
                                  {Number(stat?.responses || 0)} responses
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FE] px-2.5 py-1 text-[9px] font-semibold text-gray-500">
                                  <ClockIcon className="h-3 w-3" />
                                  {survey.estimated_minutes} min
                                </span>
                              </div>
                              <div className="mt-4 flex items-end justify-between gap-3 border-t border-gray-50 pt-3">
                                <div>
                                  <p className="text-base font-black text-[#101217]">
                                    {formatNaira(pointsToNaira(survey.points))}
                                  </p>
                                  <p className="text-[8px] font-black uppercase tracking-[0.1em] text-gray-400">
                                    Reward per response
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveSurvey(survey)}
                                  className="min-h-[36px] rounded-md bg-primary/10 px-4 text-[10px] font-bold text-primary"
                                >
                                  Manage
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              }
            />

            <Route
              path="datasets"
              element={
                <div className="mx-auto max-w-6xl space-y-6">
                  <section>
                    <div>
                      <h2 className="text-lg font-bold text-[#101217]">My datasets</h2>
                      <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-400">
                        Approved access, remaining windows, and aggregate survey downloads. Every
                        dataset stays tied to the consent that created it.
                      </p>
                    </div>

                    <div className="mt-5 space-y-3">
                      {approvedRequests.map((request) => (
                        <article
                          key={request.id}
                          className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <span className="rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                                Active access
                              </span>
                              <h3 className="mt-2 text-base font-bold text-[#101217]">
                                {request.title}
                              </h3>
                              <p className="mt-1 text-xs font-medium text-gray-500">
                                {request.dataTypes.join(', ')}
                              </p>
                            </div>
                            <span className="rounded-full bg-[#F8F9FE] px-2.5 py-1 text-[9px] font-bold text-gray-500">
                              {request.accessWindow}
                            </span>
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-50 pt-3">
                            <button
                              type="button"
                              onClick={() => success('Dataset access is ready for your approved request.')}
                              className="inline-flex min-h-[38px] items-center gap-2 rounded-md bg-primary px-4 text-[10px] font-bold text-white"
                            >
                              <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                              Download
                            </button>
                            <button
                              type="button"
                              onClick={() => success('API access is provisioned after the ethics review.')}
                              className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-gray-200 bg-white px-4 text-[10px] font-bold text-[#101217]"
                            >
                              API access
                            </button>
                          </div>
                        </article>
                      ))}

                      {approvedRequests.length === 0 && (
                        <EmptyState
                          icon={CircleStackIcon}
                          title="No approved record datasets yet"
                          body="When a data request is approved and the ethics review is complete, the dataset and its remaining access window appear here."
                          action={
                            <button
                              type="button"
                              onClick={() => openRequestModal()}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-primary px-5 text-xs font-bold text-white"
                            >
                              Request data
                            </button>
                          }
                        />
                      )}
                    </div>
                  </section>

                  <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <h3 className="text-lg font-bold text-[#101217]">Survey aggregate datasets</h3>
                    <p className="mt-1 text-xs font-medium text-gray-400">
                      Counts and reward totals from your surveys. No respondent identity or raw
                      answers are included.
                    </p>
                    <div className="mt-4 space-y-3">
                      {surveys.map((survey) => (
                        <div
                          key={survey.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 px-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#101217]">{survey.title}</p>
                            <p className="mt-0.5 text-[10px] font-medium text-gray-400">
                              {Number(stats[survey.id]?.responses || 0)} responses ·{' '}
                              {formatNaira(Number(stats[survey.id]?.reward_naira || 0))} rewards
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => downloadSurveyAggregate(survey)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-gray-50 px-3 text-[10px] font-bold text-[#101217]"
                          >
                            <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                            Download
                          </button>
                        </div>
                      ))}
                      {surveys.length === 0 && (
                        <p className="rounded-lg bg-gray-50 px-4 py-8 text-center text-xs font-medium text-gray-400">
                          No survey aggregates yet.
                        </p>
                      )}
                    </div>
                  </section>

                  <section className="rounded-lg border border-blue-100 bg-primary/5 p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <LockClosedIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      <div>
                        <h3 className="text-sm font-bold text-[#101217]">
                          Withdrawal stops access automatically
                        </h3>
                        <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-500">
                          If a patient withdraws consent, the dataset entry is removed from active
                          access and future exports. You do not need to request a manual removal.
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="consent"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        label: 'Active surveys',
                        value: activeSurveys,
                        note: 'Consent shown before answers',
                      },
                      {
                        label: 'Recorded withdrawals',
                        value: 0,
                        note: 'Access stops automatically',
                      },
                      {
                        label: 'IRB reference',
                        value: identity.irb ? 'On file' : 'Pending',
                        note: identity.irb || 'Add it in Settings',
                      },
                      {
                        label: 'Verification',
                        value: identity.verified ? 'Verified' : 'Pending',
                        note: identity.institution,
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm"
                      >
                        <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xl font-black text-[#101217]">{item.value}</p>
                        <p className="mt-1 text-[10px] font-medium text-gray-400">{item.note}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                    <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-bold text-[#101217]">
                            Consent language patients see
                          </h2>
                          <p className="mt-1 text-xs font-medium text-gray-400">
                            Plain language, visible before a patient takes part.
                          </p>
                        </div>
                        <ShieldCheckIcon className="h-5 w-5 text-primary" />
                      </div>
                      <blockquote className="mt-4 rounded-lg border border-primary/15 bg-primary/5 p-4 text-sm font-medium leading-relaxed text-[#101217]">
                        {CONSENT_LANGUAGE}
                      </blockquote>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                          Withdrawal supported
                        </span>
                        <span className="rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                          Identity excluded by default
                        </span>
                        <span className="rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                          NDPR aligned
                        </span>
                      </div>
                    </section>

                    <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <h2 className="text-lg font-bold text-[#101217]">Ethics documentation</h2>
                      <div className="mt-4 space-y-3">
                        {[
                          {
                            title: 'IRB or ethics approval',
                            value: identity.irb || 'Add your reference in Settings',
                          },
                          {
                            title: 'Consent template',
                            value: 'Current version on file',
                          },
                          {
                            title: 'Data request register',
                            value: `${requests.length} request${requests.length === 1 ? '' : 's'}`,
                          },
                          {
                            title: 'Access log',
                            value: 'Available for every dataset',
                          },
                        ].map((item) => (
                          <div key={item.title} className="rounded-xl bg-[#F8F9FE] px-3 py-2.5">
                            <p className="text-[8px] font-black uppercase tracking-[0.1em] text-gray-400">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs font-bold text-[#101217]">{item.value}</p>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={exportEthicsPack}
                        className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-[#050038] px-4 text-xs font-bold text-white"
                      >
                        <ArrowDownTrayIcon className="h-4 w-4" />
                        Download ethics pack
                      </button>
                    </section>
                  </div>

                  <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex items-start gap-3">
                      <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                      <div>
                        <h3 className="text-sm font-bold text-[#101217]">
                          Withdrawal and dataset integrity
                        </h3>
                        <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-gray-500">
                          A withdrawal changes the dataset immediately. Existing exports are logged,
                          and the next export excludes the withdrawn records. This is how consent
                          stays meaningful after the first download.
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="settings"
              element={
                <div className="mx-auto max-w-3xl">
                  <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#050038] to-primary text-sm font-black text-white">
                        {identity.initials}
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">Organisation and project</h2>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          This is the name and institution participants see on your studies.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 space-y-5">
                      <label className="block">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Full name
                        </span>
                        <input
                          type="text"
                          value={settings.full_name}
                          onChange={(event) =>
                            setSettings({ ...settings, full_name: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Institution or university
                        </span>
                        <input
                          type="text"
                          value={settings.institution}
                          onChange={(event) =>
                            setSettings({ ...settings, institution: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            IRB approval ID
                          </span>
                          <input
                            type="text"
                            value={settings.irb_number}
                            onChange={(event) =>
                              setSettings({ ...settings, irb_number: event.target.value })
                            }
                            placeholder="Reference if issued"
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 font-mono text-sm font-medium outline-none focus:border-primary"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Project code
                          </span>
                          <input
                            type="text"
                            value={settings.project_code}
                            onChange={(event) =>
                              setSettings({ ...settings, project_code: event.target.value })
                            }
                            placeholder="e.g. HYP-2026-01"
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 font-mono text-sm font-medium outline-none focus:border-primary"
                          />
                        </label>
                      </div>

                      <div className="rounded-lg bg-[#F8F9FE] px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.1em] ${
                              identity.verified
                                ? 'bg-green-50 text-green-600'
                                : 'bg-amber-50 text-amber-600'
                            }`}
                          >
                            <CheckBadgeIcon className="h-3 w-3" />
                            {identity.verified ? 'Verified account' : 'Verification pending'}
                          </span>
                          <span className="text-[10px] font-medium text-gray-400">
                            {identity.email}
                          </span>
                        </div>
                        <p className="mt-2 text-[10px] font-medium text-gray-400">
                          Organisation ID: <span className="font-mono">{identity.orgId || 'Not assigned'}</span>
                        </p>
                      </div>

                      <div className="border-t border-gray-50 pt-5">
                        <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-gray-400">
                          Notifications
                        </h3>
                        <div className="mt-3 space-y-2">
                          {[
                            {
                              key: 'notifyRequests' as const,
                              title: 'Request status updates',
                              body: 'Tell me when a data request is approved or needs more detail.',
                            },
                            {
                              key: 'notifyWithdrawals' as const,
                              title: 'Consent withdrawals',
                              body: 'Tell me when a withdrawal changes an active dataset.',
                            },
                          ].map((item) => (
                            <label
                              key={item.key}
                              className="flex items-start justify-between gap-4 rounded-xl bg-gray-50 p-3"
                            >
                              <span>
                                <span className="block text-xs font-bold text-[#101217]">
                                  {item.title}
                                </span>
                                <span className="mt-0.5 block text-[10px] font-medium leading-relaxed text-gray-500">
                                  {item.body}
                                </span>
                              </span>
                              <input
                                type="checkbox"
                                checked={settings[item.key]}
                                onChange={(event) =>
                                  setSettings({ ...settings, [item.key]: event.target.checked })
                                }
                                className="mt-0.5 h-4 w-4 accent-primary"
                              />
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-gray-50 pt-5">
                        <button
                          type="button"
                          onClick={() => void saveSettings()}
                          disabled={savingSettings}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#050038] px-7 text-sm font-bold text-white disabled:opacity-60"
                        >
                          {savingSettings ? (
                            <>
                              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                              Saving...
                            </>
                          ) : (
                            'Save settings'
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              }
            />

            <Route path="cohorts" element={<Navigate to="/researcher" replace />} />
            <Route path="checkout" element={<Navigate to="/researcher/datasets" replace />} />
            <Route
              path="*"
              element={<div className="py-20 text-center text-gray-500">This page is not available.</div>}
            />
          </Routes>
        </div>
      </main>

      <NewStudyModal
        isOpen={isNewSurveyOpen}
        onClose={() => setIsNewSurveyOpen(false)}
        onCreated={handleSurveyCreated}
      />

      {isRequestOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-[#05081A]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="data-request-title"
        >
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7 sm:py-5">
              <div>
                <h2 id="data-request-title" className="text-lg font-black tracking-tight text-[#101217]">
                  New data request
                </h2>
                <p className="mt-1 text-xs font-medium text-gray-500">
                  State the question, the fields, and the ethics basis. We review every request.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRequestOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-5 py-5 sm:px-7 sm:py-6">
              <label className="block">
                <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                  Study title
                </span>
                <input
                  type="text"
                  value={requestDraft.title}
                  onChange={(event) =>
                    setRequestDraft({ ...requestDraft, title: event.target.value })
                  }
                  placeholder="e.g. Hypertension follow-up outcomes in Lagos"
                  className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                  Research question and use
                </span>
                <textarea
                  rows={4}
                  value={requestDraft.purpose}
                  onChange={(event) =>
                    setRequestDraft({ ...requestDraft, purpose: event.target.value })
                  }
                  placeholder="What are you studying, and how will the data be stored and protected?"
                  className="w-full resize-none border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium leading-relaxed outline-none focus:border-primary"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Condition or focus
                  </span>
                  <input
                    type="text"
                    value={requestDraft.condition}
                    onChange={(event) =>
                      setRequestDraft({ ...requestDraft, condition: event.target.value })
                    }
                    placeholder="e.g. diabetes"
                    className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Age range
                  </span>
                  <input
                    type="text"
                    value={requestDraft.ageRange}
                    onChange={(event) =>
                      setRequestDraft({ ...requestDraft, ageRange: event.target.value })
                    }
                    placeholder="e.g. 18 to 65"
                    className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Location
                  </span>
                  <input
                    type="text"
                    value={requestDraft.location}
                    onChange={(event) =>
                      setRequestDraft({ ...requestDraft, location: event.target.value })
                    }
                    placeholder="e.g. Lagos"
                    className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Ethics reference
                  </span>
                  <input
                    type="text"
                    value={requestDraft.ethicsReference}
                    onChange={(event) =>
                      setRequestDraft({ ...requestDraft, ethicsReference: event.target.value })
                    }
                    placeholder="IRB or ethics approval"
                    className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 font-mono text-sm font-medium outline-none focus:border-primary"
                  />
                </label>
              </div>

              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                  Data types
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DATA_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => updateDraftType(type)}
                      className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${
                        requestDraft.dataTypes.includes(type)
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-gray-200 bg-white text-gray-500'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                  Access window
                </span>
                <select
                  value={requestDraft.accessWindow}
                  onChange={(event) =>
                    setRequestDraft({ ...requestDraft, accessWindow: event.target.value })
                  }
                  className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                >
                  <option>30 days</option>
                  <option>60 days</option>
                  <option>90 days</option>
                  <option>180 days</option>
                </select>
              </label>

              <p className="flex items-start gap-2 rounded-xl bg-[#F8F9FE] px-4 py-3 text-[10px] font-medium leading-relaxed text-gray-500">
                <ShieldCheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                We only release data after consent, ethics, and availability review. A patient
                withdrawal stops access automatically.
              </p>
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-gray-100 bg-white/95 px-5 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-end sm:px-7">
              <button
                type="button"
                onClick={() => setIsRequestOpen(false)}
                className="min-h-[44px] border border-gray-200 px-5 text-xs font-bold text-gray-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitRequest}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-primary px-6 text-sm font-bold text-white"
              >
                Send request
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSurvey && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-[#05081A]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-survey-title"
        >
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7 sm:py-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-primary">
                    {activeSurvey.category}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.1em] ${
                      activeSurvey.is_active
                        ? 'bg-green-50 text-green-600'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {activeSurvey.is_active ? 'Open' : 'Paused'}
                  </span>
                </div>
                <h2
                  id="manage-survey-title"
                  className="mt-2 text-lg font-black leading-snug tracking-tight text-[#0A0B14] sm:text-xl"
                >
                  {activeSurvey.title}
                </h2>
                <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                  {activeSurvey.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSurvey(null)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-5 py-5 sm:px-7 sm:py-6">
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    label: 'Responses',
                    value: String(Number(surveyDetailStats?.responses || 0)),
                  },
                  {
                    label: 'Points awarded',
                    value: String(Number(surveyDetailStats?.points_awarded || 0)),
                  },
                  {
                    label: 'Rewards paid',
                    value: formatNaira(Number(surveyDetailStats?.reward_naira || 0)),
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-[#F8F9FE] px-3 py-3">
                    <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                      {item.label}
                    </p>
                    <p className="mt-1 truncate text-lg font-black text-[#101217]">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-gray-100 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Reward per response
                  </p>
                  <p className="text-sm font-black text-[#101217]">
                    {activeSurvey.points} points ({formatNaira(pointsToNaira(activeSurvey.points))})
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400">
                    Estimated time
                  </p>
                  <p className="text-sm font-bold text-[#101217]">
                    {activeSurvey.estimated_minutes} minutes
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400">
                  Questions
                </p>
                <div className="mt-2 space-y-2">
                  {(activeSurvey.questions || []).map((question, index) => (
                    <div
                      key={question.id}
                      className="rounded-xl border border-gray-100 bg-[#FCFDFF] px-4 py-3"
                    >
                      <p className="text-xs font-bold leading-relaxed text-[#101217]">
                        {index + 1}. {question.prompt}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-gray-400">
                        {question.question_type === 'single_choice'
                          ? 'Single choice'
                          : question.question_type === 'multi_choice'
                            ? 'Multiple choice'
                            : question.question_type === 'scale'
                              ? 'Rating scale 1 to 5'
                              : 'Short answer'}
                        {question.required ? ' - required' : ' - optional'}
                      </p>
                      {question.options.length > 0 && (
                        <p className="mt-1 text-[10px] font-medium text-gray-400">
                          {question.options.join(' / ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <p className="flex items-start gap-2 rounded-xl bg-[#F8F9FE] px-4 py-3 text-[10px] font-medium leading-relaxed text-gray-500">
                <ShieldCheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                Answers are stored without the participant name or contact details. You can see
                counts and reward totals only.
              </p>
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-gray-100 bg-white/95 px-5 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <button
                type="button"
                onClick={() => setActiveSurvey(null)}
                className="min-h-[44px] border border-gray-200 px-5 text-xs font-bold text-gray-600"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void toggleSurvey(activeSurvey)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 px-6 text-sm font-bold text-white ${
                  activeSurvey.is_active ? 'bg-[#101217]' : 'bg-primary'
                }`}
              >
                {activeSurvey.is_active ? 'Pause survey' : 'Reopen survey'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
