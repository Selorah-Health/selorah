import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BellIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  HeartIcon,
  HomeIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { createClient } from '../../lib/supabase/client';
import PortalSidebar from '../../components/PortalSidebar';
import PortalTopbar from '../../components/PortalTopbar';
import SEOTitle from '../../components/SEOTitle';
import NewPatientModal from '../../components/NewPatientModal';
import ScanQRModal from '../../components/ScanQRModal';
import { useToast } from '../../contexts/ToastContext';

type HospitalPatient = {
  id: string;
  user_id?: string;
  name: string;
  nin?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  vitals?: {
    bloodType?: string | null;
    genotype?: string | null;
    height?: string | null;
    weight?: string | null;
  };
  allergies: string[];
  medications: string[];
  conditions: string[];
  clinicalNotes?: string | null;
  familyHistory?: string | null;
  lastVisit: string;
  lastAccessAt?: string | null;
  status: string;
  fetchedRecords?: any[] | null;
};

type AccessLogRow = {
  id: string;
  patientName: string;
  action: string;
  staffName: string;
  accessedAt: string | null;
  duration: string;
  status: string;
};

type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Doctor' | 'Nurse' | 'Front desk';
  status: 'Active' | 'Invited';
};

const TEAM_ROLES: Array<{
  role: TeamMember['role'];
  description: string;
  permissions: string;
}> = [
  {
    role: 'Admin',
    description: 'Manages the facility, staff, and compliance settings.',
    permissions: 'Full facility access, team management, audit export',
  },
  {
    role: 'Doctor',
    description: 'Opens approved records during consultations and intake.',
    permissions: 'Scan records, view clinical summary, add notes',
  },
  {
    role: 'Nurse',
    description: 'Supports intake, vitals, and patient check-in.',
    permissions: 'Scan records, view summary, check patients in',
  },
  {
    role: 'Front desk',
    description: 'Starts intake without opening the full clinical record.',
    permissions: 'Register patients, verify identity, start a scan',
  },
];

const ROLE_MATRIX = [
  ['Scan approved records', true, true, true, false],
  ['View clinical summary', true, true, true, false],
  ['Check patients in and out', true, true, true, true],
  ['Invite or remove staff', true, false, false, false],
  ['Export access log', true, false, false, false],
  ['Change facility settings', true, false, false, false],
] as const;

const DEMO_TEAM: TeamMember[] = [
  {
    id: 'current',
    name: 'You',
    email: 'Signed in provider',
    role: 'Admin',
    status: 'Active',
  },
];

function formatDate(value?: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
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

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function readTextRecord(record: any) {
  if (typeof record.file_url === 'string' && record.file_url.startsWith('data:text/plain')) {
    try {
      return decodeURIComponent(record.file_url.split(',')[1] || '');
    } catch {
      return '';
    }
  }
  return record.notes || record.ocr_text || '';
}

function buildPatientSummary(
  patient: HospitalPatient,
  records: any[]
): HospitalPatient {
  const allergies = new Set(patient.allergies || []);
  const medications = new Set(patient.medications || []);
  const conditions = new Set(patient.conditions || []);

  for (const record of records || []) {
    const title = String(record.title || record.name || record.record_type || '').toLowerCase();
    const type = String(record.record_type || '').toLowerCase();
    const text = readTextRecord(record);
    const values = String(text || record.title || '')
      .split(/[,;\n]+/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (title.includes('allerg') || type.includes('allerg')) {
      values.forEach((value) => allergies.add(value));
    }
    if (
      title.includes('medic') ||
      title.includes('prescription') ||
      title.includes('drug') ||
      type.includes('medic') ||
      type.includes('prescription')
    ) {
      values.forEach((value) => medications.add(value));
    }
    if (
      title.includes('condition') ||
      title.includes('diagnos') ||
      type.includes('condition') ||
      type.includes('diagnos')
    ) {
      values.forEach((value) => conditions.add(value));
    }
  }

  return {
    ...patient,
    allergies: Array.from(allergies),
    medications: Array.from(medications),
    conditions: Array.from(conditions),
  };
}

function PatientSummary({
  patient,
  onBack,
  onPrint,
}: {
  patient: HospitalPatient;
  onBack: () => void;
  onPrint: () => void;
}) {
  const records = patient.fetchedRecords || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-gray-400 transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrint}
            className="flex min-h-[40px] items-center gap-2 rounded-md bg-[#101217] px-4 text-xs font-bold text-white transition-colors hover:bg-black"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            Print chart
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-green-100 bg-green-50 px-4 py-3 print:hidden">
        <p className="flex items-start gap-2 text-[11px] font-semibold leading-relaxed text-green-800">
          <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
          This record was shared by the patient for this visit. Access is time-limited and every
          open is written to the access log.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm print:rounded-none print:border-none print:shadow-none">
        <div className="flex flex-col gap-5 border-b border-gray-50 p-6 sm:flex-row sm:items-center sm:justify-between print:p-0 print:pb-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary to-[#14F1D9] text-xl font-black text-white">
              {initials(patient.name)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-bold tracking-tight text-[#101217]">
                {patient.name}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-primary">
                  NIN: {patient.nin || 'Not provided'}
                </span>
                <span className="rounded-full bg-gray-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-gray-500">
                  DOB: {formatDate(patient.date_of_birth)}
                </span>
                {patient.phone && (
                  <span className="rounded-full bg-gray-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-gray-500">
                    {patient.phone}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="inline-flex rounded-full border border-green-100 bg-green-50 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-green-700">
              {patient.status}
            </span>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">
              Last access: {patient.lastVisit}
            </p>
          </div>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-3 print:grid-cols-3 print:gap-4 print:p-0 print:pt-6">
          <section>
            <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
              <HeartIcon className="h-4 w-4" />
              Vitals
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: 'Blood group', value: patient.vitals?.bloodType || 'Not provided' },
                { label: 'Genotype', value: patient.vitals?.genotype || 'Not provided' },
                { label: 'Height', value: patient.vitals?.height || 'Not provided' },
                { label: 'Weight', value: patient.vitals?.weight || 'Not provided' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-gray-100 bg-gray-50 p-3">
                  <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#101217]">{item.value}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-2">
            <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
              <ClipboardIcon />
              Clinical summary
            </h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  title: 'Allergies',
                  values: patient.allergies,
                  empty: 'No allergies on record',
                  className: 'border-red-100 bg-red-50 text-red-700',
                },
                {
                  title: 'Conditions',
                  values: patient.conditions,
                  empty: 'No conditions on record',
                  className: 'border-amber-100 bg-amber-50 text-amber-700',
                },
                {
                  title: 'Medications',
                  values: patient.medications,
                  empty: 'No medications on record',
                  className: 'border-blue-100 bg-blue-50 text-blue-700',
                },
              ].map((group) => (
                <div key={group.title} className="rounded-2xl border border-gray-100 p-4">
                  <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                    {group.title}
                  </p>
                  {group.values.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.values.slice(0, 8).map((value) => (
                        <span
                          key={value}
                          className={`rounded-full border px-2 py-1 text-[10px] font-bold ${group.className}`}
                        >
                          {value}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-gray-400">{group.empty}</p>
                  )}
                </div>
              ))}
            </div>
            {patient.clinicalNotes && (
              <div className="mt-3 rounded-2xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-[9px] font-black uppercase tracking-[0.1em] text-gray-400">
                  Clinical notes
                </p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[#4B5563]">
                  {patient.clinicalNotes}
                </p>
              </div>
            )}
          </section>
        </div>

        <div className="border-t border-gray-50 p-6 print:p-0 print:pt-6">
          <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
            <ClockIcon className="h-4 w-4" />
            Approved records and recent visits
          </h3>
          {records.length > 0 ? (
            <div className="mt-4 divide-y divide-gray-50 rounded-2xl border border-gray-100">
              {records.slice(0, 12).map((record) => (
                <div
                  key={record.id || `${record.title}-${record.created_at}`}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#101217]">
                      {record.title || record.name || record.record_type || 'Clinical record'}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-400">
                      {record.record_type || 'Document'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.08em] text-gray-400">
                    {formatDate(record.created_at || record.date)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
              <DocumentTextIcon className="mx-auto h-7 w-7 text-gray-300" />
              <p className="mt-2 text-sm font-bold text-[#101217]">No approved records yet</p>
              <p className="mt-1 text-xs font-medium text-gray-400">
                Ask the patient to share a record or a full history from their Selorah vault.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ClipboardIcon() {
  return <DocumentTextIcon className="h-4 w-4" />;
}

export default function HospitalDashboard() {
  const [user, setUser] = useState<any>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [facilityName, setFacilityName] = useState('Your facility');
  const [orgId, setOrgId] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<HospitalPatient | null>(null);
  const [dbPatients, setDbPatients] = useState<HospitalPatient[]>([]);
  const [mockPatients, setMockPatients] = useState<HospitalPatient[]>([
    {
      id: 'demo-1',
      name: 'John Olusegun Doe',
      lastVisit: 'Today, 10:45 AM',
      status: 'Checked In',
      allergies: [],
      medications: [],
      conditions: [],
      fetchedRecords: [],
    },
    {
      id: 'demo-2',
      name: 'Chioma Eze',
      lastVisit: 'May 1, 2026',
      status: 'Discharged',
      allergies: [],
      medications: [],
      conditions: [],
      fetchedRecords: [],
    },
    {
      id: 'demo-3',
      name: 'Musa Ibrahim',
      lastVisit: 'April 28, 2026',
      status: 'Discharged',
      allergies: [],
      medications: [],
      conditions: [],
      fetchedRecords: [],
    },
  ]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResultsMode, setSearchResultsMode] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState<HospitalPatient[]>([]);
  const [searching, setSearching] = useState(false);
  const [logs, setLogs] = useState<AccessLogRow[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(DEMO_TEAM);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('Doctor');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [settings, setSettings] = useState({
    facilityName: '',
    address: '',
    email: '',
    phone: '',
    logoUrl: '',
    notifyNewShare: true,
    notifyWeeklySummary: false,
  });
  const [savedSettings, setSavedSettings] = useState(false);
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const supabase = useMemo(() => createClient(), []);
  const { success, error: toastError } = useToast();

  const loadTeam = useCallback(
    async (hospitalOrgId: string, currentUserId: string, currentUserName: string, currentEmail: string) => {
      if (!hospitalOrgId) {
        setTeamMembers([
          {
            id: currentUserId,
            name: currentUserName || 'You',
            email: currentEmail || 'Signed in provider',
            role: 'Admin',
            status: 'Active',
          },
        ]);
        return;
      }

      const { data } = await supabase
        .from('hospital_profiles')
        .select('id, user_id, hospital_name, email')
        .eq('org_id', hospitalOrgId)
        .limit(50);

      const mapped: TeamMember[] = (data || []).map((row: any) => {
        const isCurrent = row.user_id === currentUserId;
        return {
          id: String(row.id || row.user_id),
          name: isCurrent
            ? currentUserName || 'You'
            : row.hospital_name || row.email || 'Hospital staff',
          email: row.email || 'No email on file',
          role: isCurrent ? 'Admin' : 'Doctor',
          status: 'Active',
        };
      });

      setTeamMembers(
        mapped.length > 0
          ? mapped
          : [
              {
                id: currentUserId,
                name: currentUserName || 'You',
                email: currentEmail || 'Signed in provider',
                role: 'Admin',
                status: 'Active',
              },
            ]
      );
    },
    [supabase]
  );

  const loadHospitalProfile = useCallback(async () => {
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    let activeUserId = currentUser?.id || '';
    let metadata = currentUser?.user_metadata || {};
    let email = currentUser?.email || '';

    if (!activeUserId) {
      const savedUser = localStorage.getItem('selorah_user');
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          activeUserId = parsed.id || 'local-provider';
          metadata = {
            first_name: parsed.first_name,
            last_name: parsed.last_name,
            organization_name: parsed.organization_name,
          };
          email = parsed.email || parsed.phone || '';
        } catch {
          activeUserId = 'local-provider';
        }
      }
    }

    if (activeUserId && activeUserId !== 'local-provider') {
      const { data } = await supabase
        .from('hospital_profiles')
        .select('*')
        .eq('user_id', activeUserId)
        .maybeSingle();

      if (data) {
        const name = data.hospital_name || metadata.organization_name || 'Your facility';
        setFacilityName(name);
        setOrgId(data.org_id || '');
        setSettings((previous) => ({
          ...previous,
          facilityName: name,
          address: data.address || previous.address,
          email: data.email || email,
          phone: data.phone || '',
          logoUrl: data.logo_url || '',
        }));
        const currentUserName = [metadata.first_name, metadata.last_name].filter(Boolean).join(' ');
        await loadTeam(data.org_id || '', activeUserId, currentUserName, email);
      }
    }

    setUser({
      email,
      user_metadata: metadata,
    });
  }, [loadTeam, supabase]);

  const fetchHospitalPatients = useCallback(async () => {
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    if (!currentUser) return;

    const { data, error } = await supabase
      .from('access_logs')
      .select('created_at, accessed_at, user_id, patient_id, provider_id')
      .eq('provider_id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(200);

    if (!data || error) return;

    const uniqueUserIds = Array.from(
      new Set(data.map((log: any) => log.user_id).filter(Boolean))
    ) as string[];

    if (uniqueUserIds.length === 0) {
      setDbPatients([]);
      return;
    }

    const { data: profiles } = await supabase
      .from('patient_profiles')
      .select('id, user_id, full_name, date_of_birth, blood_group, genotype, phone, nin')
      .in('user_id', uniqueUserIds);

    const profileByUser = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
    const lastAccessByUser = new Map<string, string>();
    data.forEach((log: any) => {
      if (log.user_id && !lastAccessByUser.has(log.user_id)) {
        lastAccessByUser.set(log.user_id, log.accessed_at || log.created_at);
      }
    });

    const uniquePatients = new Map<string, HospitalPatient>();
    data.forEach((log: any) => {
      const profile = profileByUser.get(log.user_id);
      if (!profile) return;
      const key = profile.id || profile.user_id;
      if (uniquePatients.has(key)) return;
      uniquePatients.set(key, {
        id: profile.id || profile.user_id,
        user_id: profile.user_id,
        name: profile.full_name || 'Patient',
        nin: profile.nin || null,
        phone: profile.phone || null,
        date_of_birth: profile.date_of_birth,
        vitals: {
          bloodType: profile.blood_group || null,
          genotype: profile.genotype || null,
          height: null,
          weight: null,
        },
        allergies: [],
        medications: [],
        conditions: [],
        lastVisit: formatDate(lastAccessByUser.get(log.user_id)),
        lastAccessAt: lastAccessByUser.get(log.user_id) || null,
        status: 'Shared with facility',
        fetchedRecords: null,
      });
    });

    setDbPatients(Array.from(uniquePatients.values()));
  }, [supabase]);

  const fetchAccessLogs = useCallback(async () => {
    setLoadingLogs(true);
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    if (!currentUser) {
      setLogs([]);
      setLoadingLogs(false);
      return;
    }

    const { data } = await supabase
      .from('access_logs')
      .select('*')
      .eq('provider_id', currentUser.id)
      .order('accessed_at', { ascending: false })
      .limit(100);

    if (!data) {
      setLogs([]);
      setLoadingLogs(false);
      return;
    }

    const patientIds = Array.from(new Set(data.map((row: any) => row.patient_id).filter(Boolean)));
    const patientUserIds = Array.from(new Set(data.map((row: any) => row.user_id).filter(Boolean)));
    const providerIds = Array.from(new Set(data.map((row: any) => row.provider_id).filter(Boolean)));

    const [patientById, patientByUser, providerProfiles] = await Promise.all([
      patientIds.length
        ? supabase.from('patient_profiles').select('id, full_name').in('id', patientIds)
        : Promise.resolve({ data: [] as any[] }),
      patientUserIds.length
        ? supabase.from('patient_profiles').select('user_id, full_name').in('user_id', patientUserIds)
        : Promise.resolve({ data: [] as any[] }),
      providerIds.length
        ? supabase
            .from('profiles')
            .select('id, first_name, last_name, organization_name')
            .in('id', providerIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const patientNameById = new Map(
      (patientById.data || []).map((row: any) => [row.id, row.full_name])
    );
    const patientNameByUser = new Map(
      (patientByUser.data || []).map((row: any) => [row.user_id, row.full_name])
    );
    const providerNameById = new Map(
      (providerProfiles.data || []).map((row: any) => [
        row.id,
        row.organization_name ||
          [row.first_name, row.last_name].filter(Boolean).join(' ') ||
          'Provider staff',
      ])
    );

    const mapped: AccessLogRow[] = data.map((row: any) => {
      const seconds = Number(row.duration_seconds || row.duration || 0);
      const minutes = Number(row.duration_minutes || 0);
      const duration = seconds
        ? `${Math.max(1, Math.round(seconds / 60))} min`
        : minutes
          ? `${Math.round(minutes)} min`
          : row.expires_at
            ? formatDateTime(row.expires_at)
            : 'Session logged';

      return {
        id: String(row.id),
        patientName:
          patientNameById.get(row.patient_id) ||
          patientNameByUser.get(row.user_id) ||
          'Patient record',
        action: row.action || row.access_type || 'Record accessed',
        staffName:
          providerNameById.get(row.provider_id) ||
          (row.provider_id === currentUser.id ? 'You' : 'Provider staff'),
        accessedAt: row.accessed_at || row.created_at || null,
        duration,
        status: row.status || 'active',
      };
    });

    setLogs(mapped);
    setLoadingLogs(false);
  }, [supabase]);

  useEffect(() => {
    void loadHospitalProfile();
    void fetchHospitalPatients();
    void fetchAccessLogs();
  }, [fetchAccessLogs, fetchHospitalPatients, loadHospitalProfile]);

  const openPatient = useCallback(
    async (patient: HospitalPatient) => {
      setSelectedPatient(patient);
      if (patient.fetchedRecords !== null) return;

      const { data } = await supabase
        .from('medical_records')
        .select('*')
        .eq('patient_id', patient.id)
        .order('created_at', { ascending: false });

      setSelectedPatient((previous) =>
        previous && previous.id === patient.id
          ? buildPatientSummary(previous, data || [])
          : previous
      );
    },
    [supabase]
  );

  const handleScanSuccess = (
    patientId: string,
    records: any[],
    _recordId: string | null,
    profile?: any
  ) => {
    void fetchHospitalPatients();
    void fetchAccessLogs();

    const name =
      profile?.name ||
      profile?.full_name ||
      [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') ||
      'Scanned patient';

    const base: HospitalPatient = {
      id: patientId,
      user_id: profile?.user_id,
      name,
      nin: profile?.nin || null,
      phone: profile?.phone || null,
      date_of_birth: profile?.date_of_birth || null,
      vitals: {
        bloodType: profile?.blood_group || profile?.vitals?.bloodType || null,
        genotype: profile?.genotype || null,
        height: profile?.vitals?.height || null,
        weight: profile?.vitals?.weight || null,
      },
      allergies: [],
      medications: [],
      conditions: [],
      clinicalNotes: profile?.emergency_medical_info || null,
      familyHistory: null,
      lastVisit: 'Just now',
      status: 'Consent active',
      fetchedRecords: records,
    };

    setSelectedPatient(buildPatientSummary(base, records));
    navigate('/hospital');
  };

  const handleCheckIn = (id: string) => {
    setMockPatients((previous) =>
      previous.map((patient) =>
        patient.id === id ? { ...patient, status: 'Checked In', lastVisit: 'Just now' } : patient
      )
    );
    setDbPatients((previous) =>
      previous.map((patient) =>
        patient.id === id ? { ...patient, status: 'Checked In', lastVisit: 'Just now' } : patient
      )
    );
  };

  const handleCheckOut = (id: string) => {
    setMockPatients((previous) =>
      previous.map((patient) =>
        patient.id === id ? { ...patient, status: 'Discharged', lastVisit: 'Just now' } : patient
      )
    );
    setDbPatients((previous) =>
      previous.map((patient) =>
        patient.id === id ? { ...patient, status: 'Discharged', lastVisit: 'Just now' } : patient
      )
    );
  };

  const handleSearchSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    setSelectedPatient(null);
    setSearchResultsMode(true);
    setRemoteSearchResults([]);

    const query = searchQuery.trim();
    if (!query) return;

    setSearching(true);
    try {
      const queryDigits = query.replace(/\s/g, '');
      const isLikelyNin = /^\d{8,}$/.test(queryDigits);
      let request = supabase
        .from('patient_profiles')
        .select('id, user_id, full_name, date_of_birth, blood_group, genotype, phone, nin')
        .limit(20);

      if (isLikelyNin) {
        request = request.or(`nin.eq.${queryDigits},phone.ilike.%${queryDigits}%`);
      } else {
        request = request.ilike('full_name', `%${query}%`);
      }

      const { data, error } = await request;
      if (error) {
        toastError(error.message, 'Search could not complete');
        return;
      }

      setRemoteSearchResults(
        (data || []).map((profile: any) => ({
          id: profile.id || profile.user_id,
          user_id: profile.user_id,
          name: profile.full_name || 'Patient',
          nin: profile.nin || null,
          phone: profile.phone || null,
          date_of_birth: profile.date_of_birth,
          vitals: {
            bloodType: profile.blood_group || null,
            genotype: profile.genotype || null,
            height: null,
            weight: null,
          },
          allergies: [],
          medications: [],
          conditions: [],
          lastVisit: 'Not accessed yet',
          status: 'Found in directory',
          fetchedRecords: null,
        }))
      );
    } catch (error) {
      toastError(
        error instanceof Error ? error.message : 'Search could not complete',
        'Search failed'
      );
    } finally {
      setSearching(false);
    }
  };

  const allPatients = useMemo(() => [...dbPatients, ...mockPatients], [dbPatients, mockPatients]);

  const filteredPatients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return allPatients;
    const digits = query.replace(/\s/g, '');
    const local = allPatients.filter((patient) => {
      const name = (patient.name || '').toLowerCase();
      const nin = String(patient.nin || '').toLowerCase().replace(/\s/g, '');
      const phone = String(patient.phone || '').toLowerCase().replace(/\s/g, '');
      const id = String(patient.id || '').toLowerCase().replace(/\s/g, '');
      return (
        name.includes(query) ||
        nin.includes(digits) ||
        phone.includes(digits) ||
        id.includes(digits) ||
        name.split(/\s+/).some((part) => part.startsWith(query))
      );
    });

    const seen = new Set(local.map((patient) => String(patient.id)));
    const remote = remoteSearchResults.filter((patient) => {
      const key = String(patient.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return [...local, ...remote];
  }, [allPatients, remoteSearchResults, searchQuery]);

  const checkedIn = allPatients.filter((patient) => patient.status === 'Checked In').length;
  const sharedPatients = dbPatients.length;
  const activeConsent = dbPatients.filter((patient) => patient.status === 'Consent active').length;

  const exportAccessLog = () => {
    const rows = [
      ['Patient', 'Action', 'Staff', 'Accessed at', 'Duration', 'Status'],
      ...logs.map((log) => [
        log.patientName,
        log.action,
        log.staffName,
        formatDateTime(log.accessedAt),
        log.duration,
        log.status,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `selorah-access-log-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    success('Access log exported.');
  };

  const copyInvite = async () => {
    if (!inviteEmail.trim()) {
      toastError('Add the email address of the person you want to invite.', 'Email needed');
      return;
    }

    const message = [
      `You are invited to join ${facilityName} on Selorah.`,
      `Role: ${inviteRole}`,
      orgId ? `Facility ID: ${orgId}` : '',
      'Sign in or create a staff account, then use this facility ID to join the workspace.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(message);
      setInviteCopied(true);
      setTeamMembers((previous) => [
        ...previous,
        {
          id: `invite-${Date.now()}`,
          name: inviteEmail.split('@')[0],
          email: inviteEmail,
          role: inviteRole,
          status: 'Invited',
        },
      ]);
      setInviteEmail('');
      success('Invite message copied. Send it to your colleague.');
    } catch {
      toastError('Clipboard access was blocked. Copy the invite details manually.', 'Invite not copied');
    }
  };

  const saveSettings = async () => {
    localStorage.setItem(
      'selorah_hospital_settings',
      JSON.stringify({
        address: settings.address,
        logoUrl: settings.logoUrl,
        notifyNewShare: settings.notifyNewShare,
        notifyWeeklySummary: settings.notifyWeeklySummary,
      })
    );

    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    if (currentUser) {
      const { error } = await supabase
        .from('hospital_profiles')
        .update({
          hospital_name: settings.facilityName.trim(),
          email: settings.email.trim() || null,
          phone: settings.phone.trim() || null,
        })
        .eq('user_id', currentUser.id);

      if (error) {
        toastError(error.message, 'Facility settings not saved');
        return;
      }
      setFacilityName(settings.facilityName.trim() || facilityName);
    }

    setSavedSettings(true);
    success('Facility settings saved.');
    window.setTimeout(() => setSavedSettings(false), 2400);
  };

  const menuItems = [
    { name: 'Home', icon: HomeIcon, path: '/hospital' },
    { name: 'Patients', icon: UsersIcon, path: '/hospital/patients' },
    { name: 'Scan', icon: QrCodeIcon, path: '/hospital/scan' },
    { name: 'Access', icon: ShieldCheckIcon, path: '/hospital/access-log' },
    { name: 'Settings', icon: Cog6ToothIcon, path: '/hospital/settings' },
  ];

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/hospital') return 'Dashboard';
    if (path.startsWith('/hospital/scan')) return 'Scan and intake';
    if (path.startsWith('/hospital/patients')) return 'Patients';
    if (path.startsWith('/hospital/access-log')) return 'Access log';
    if (path.startsWith('/hospital/team')) return 'Team and permissions';
    if (path.startsWith('/hospital/settings')) return 'Facility settings';
    return 'Hospital Portal';
  };

  const openScan = () => setIsScanModalOpen(true);

  return (
    <div className="flex app-shell dashboard-shell overflow-hidden bg-[#F8F9FE] font-sora selection:bg-primary/30">
      <SEOTitle title={`${getPageTitle()} | Hospital Portal`} />

      <PortalSidebar
        role="hospital"
        roleTag="Provider"
        menuItems={menuItems}
        user={user}
        sidebarBg="bg-primary"
        logoutBg="bg-[#83A0FF]"
        avatarGradient="bg-gradient-to-tr from-primary to-[#14F1D9]"
        roleDescription={facilityName}
        mobileOpen={isMobileNavOpen}
        onMobileClose={() => setIsMobileNavOpen(false)}
        profilePath="/hospital/settings"
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <PortalTopbar
          title={getPageTitle()}
          subtitle={facilityName}
          onOpenMenu={() => setIsMobileNavOpen(true)}
          user={user}
          avatarGradient="bg-gradient-to-tr from-primary to-[#14F1D9]"
          onProfile={() => navigate('/hospital/settings')}
          actions={
            <>
              <button
                type="button"
                onClick={openScan}
                className="flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-primary shadow-sm transition-colors hover:bg-blue-50"
              >
                <QrCodeIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Scan QR or enter code</span>
                <span className="sm:hidden">Scan</span>
              </button>
              <button
                type="button"
                onClick={() => setIsNewPatientModalOpen(true)}
                className="hidden min-h-[40px] items-center gap-2 rounded-full bg-primary px-4 text-xs font-bold text-white shadow-lg shadow-blue-500/20 transition-colors hover:bg-[#4E6EEF] sm:flex"
              >
                <PlusIcon className="h-4 w-4" />
                New patient
              </button>
            </>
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
                selectedPatient ? (
                  <PatientSummary
                    patient={selectedPatient}
                    onBack={() => setSelectedPatient(null)}
                    onPrint={() => window.print()}
                  />
                ) : (
                  <div className="mx-auto max-w-6xl space-y-5">
                    <section className="relative overflow-hidden rounded-lg bg-[#101217] p-6 text-white sm:p-8">
                      <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-primary/30 blur-3xl" />
                      <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                            Main daily screen
                          </p>
                          <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                            Get the full context before care starts.
                          </h2>
                          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/60">
                            Scan the patient QR code or enter their access code. You only see the
                            records they approved, for the window they allowed.
                          </p>
                          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                            <button
                              type="button"
                              onClick={openScan}
                              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover"
                            >
                              <QrCodeIcon className="h-5 w-5" />
                              Scan QR or enter code
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsNewPatientModalOpen(true)}
                              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
                            >
                              <PlusIcon className="h-5 w-5" />
                              Register patient
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { label: 'Checked in', value: String(checkedIn).padStart(2, '0') },
                            {
                              label: 'Shared with facility',
                              value: String(sharedPatients).padStart(2, '0'),
                            },
                            {
                              label: 'Active consent',
                              value: String(activeConsent).padStart(2, '0'),
                            },
                            { label: 'Access log entries', value: String(logs.length).padStart(2, '0') },
                          ].map((stat) => (
                            <div
                              key={stat.label}
                              className="rounded-2xl border border-white/10 bg-white/[0.06] p-4"
                            >
                              <p className="text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
                                {stat.label}
                              </p>
                              <p className="mt-1 text-2xl font-black tracking-tight">{stat.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>

                    <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                      <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3 className="text-lg font-bold text-[#101217]">Recent patients</h3>
                            <p className="mt-1 text-xs font-medium text-gray-400">
                              People who shared with this facility.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/hospital/patients')}
                            className="text-xs font-bold text-primary hover:underline"
                          >
                            View all
                          </button>
                        </div>

                        <div className="mt-4 divide-y divide-gray-50">
                          {allPatients.slice(0, 5).map((patient) => (
                            <button
                              key={patient.id}
                              type="button"
                              onClick={() => void openPatient(patient)}
                              className="flex w-full items-center justify-between gap-4 py-3 text-left"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">
                                  {initials(patient.name)}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-[#101217]">
                                    {patient.name}
                                  </p>
                                  <p className="truncate text-[10px] font-medium text-gray-400">
                                    {patient.lastVisit}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-gray-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-gray-500">
                                {patient.status}
                              </span>
                            </button>
                          ))}
                          {allPatients.length === 0 && (
                            <p className="py-8 text-center text-sm font-medium text-gray-400">
                              No patients yet. Scan a QR code to begin.
                            </p>
                          )}
                        </div>
                      </section>

                      <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <h3 className="text-lg font-bold text-[#101217]">How intake works</h3>
                        <div className="mt-4 space-y-4">
                          {[
                            {
                              step: '01',
                              title: 'Patient shares',
                              body: 'They create a time-limited QR code or access code.',
                            },
                            {
                              step: '02',
                              title: 'You scan',
                              body: 'The approved records open in this portal.',
                            },
                            {
                              step: '03',
                              title: 'Access is logged',
                              body: 'The patient sees who opened what, and when.',
                            },
                          ].map((item) => (
                            <div key={item.step} className="flex items-start gap-3">
                              <span className="text-[10px] font-black tracking-[0.12em] text-primary">
                                {item.step}
                              </span>
                              <div>
                                <p className="text-sm font-bold text-[#101217]">{item.title}</p>
                                <p className="mt-0.5 text-xs font-medium leading-relaxed text-gray-500">
                                  {item.body}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-5 border-t border-gray-50 pt-4">
                          <p className="flex items-start gap-2 text-[10px] font-medium leading-relaxed text-gray-400">
                            <LockClosedIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            No heavy EMR connection is required for basic record sharing.
                          </p>
                        </div>
                      </section>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => navigate('/hospital/team')}
                        className="group flex items-center gap-3 rounded-[28px] border border-gray-100 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <UserGroupIcon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-[#101217]">
                            Team and permissions
                          </span>
                          <span className="mt-1 block text-[11px] font-medium leading-relaxed text-gray-400">
                            Invite staff, assign roles, and control what each person can open.
                          </span>
                        </span>
                        <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/hospital/settings')}
                        className="group flex items-center gap-3 rounded-[28px] border border-gray-100 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <Cog6ToothIcon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-[#101217]">
                            Facility settings
                          </span>
                          <span className="mt-1 block text-[11px] font-medium leading-relaxed text-gray-400">
                            Update your facility profile and default access rules.
                          </span>
                        </span>
                        <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </button>
                    </div>
                  </div>
                )
              }
            />

            <Route
              path="scan"
              element={
                <div className="mx-auto max-w-5xl space-y-5">
                  <section className="relative overflow-hidden rounded-[32px] bg-[#101217] p-6 text-white sm:p-8">
                    <div className="absolute -right-20 -top-24 h-60 w-60 rounded-full bg-primary/30 blur-3xl" />
                    <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                          Scan and intake
                        </p>
                        <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                          Open the records a patient approved.
                        </h2>
                        <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/60">
                          Scan the QR code or enter the access code. Access stays inside the
                          window the patient set, and every open is logged.
                        </p>
                        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                          <button
                            type="button"
                            onClick={openScan}
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover"
                          >
                            <QrCodeIcon className="h-5 w-5" />
                            Scan QR or enter code
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsNewPatientModalOpen(true)}
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
                          >
                            <PlusIcon className="h-5 w-5" />
                            Register patient
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: 'Checked in', value: checkedIn },
                          { label: 'Shared with facility', value: sharedPatients },
                          { label: 'Active consent', value: activeConsent },
                          { label: 'Access log entries', value: logs.length },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="rounded-3xl border border-white/10 bg-white/[0.06] p-4"
                          >
                            <p className="text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
                              {stat.label}
                            </p>
                            <p className="mt-1 text-2xl font-black tracking-tight">
                              {String(stat.value).padStart(2, '0')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className="rounded-[28px] border border-gray-100 bg-white p-6 shadow-sm">
                    <h3 className="text-lg font-bold text-[#101217]">How intake works</h3>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                      {[
                        {
                          step: '01',
                          title: 'Patient shares',
                          body: 'They create a time-limited QR code or access code.',
                        },
                        {
                          step: '02',
                          title: 'You scan',
                          body: 'The approved records open in this portal.',
                        },
                        {
                          step: '03',
                          title: 'Access is logged',
                          body: 'The patient sees who opened what, and when.',
                        },
                      ].map((item) => (
                        <div key={item.step} className="rounded-3xl bg-[#F8F9FE] p-5">
                          <span className="text-[10px] font-black tracking-[0.12em] text-primary">
                            {item.step}
                          </span>
                          <p className="mt-2 text-sm font-bold text-[#101217]">{item.title}</p>
                          <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                            {item.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="patients"
              element={
                selectedPatient ? (
                  <PatientSummary
                    patient={selectedPatient}
                    onBack={() => setSelectedPatient(null)}
                    onPrint={() => window.print()}
                  />
                ) : (
                  <div className="mx-auto max-w-6xl">
                    <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <h2 className="text-lg font-bold text-[#101217]">Patient directory</h2>
                          <p className="mt-1 text-xs font-medium text-gray-400">
                            Search by name, NIN, or phone. The list shows people who shared with
                            this facility.
                          </p>
                        </div>
                        <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 md:w-auto">
                          <div className="relative flex-1 md:w-[320px]">
                            <MagnifyingGlassIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                              type="search"
                              value={searchQuery}
                              onChange={(event) => setSearchQuery(event.target.value)}
                              placeholder="Name, NIN, or phone"
                              className="w-full rounded-md border border-gray-200 bg-gray-50 py-2.5 pl-11 pr-4 text-sm font-medium outline-none transition-colors focus:border-primary"
                            />
                          </div>
                          <button
                            type="submit"
                            className="min-h-[42px] rounded-md bg-primary px-5 text-xs font-bold text-white"
                          >
                            {searching ? 'Searching...' : 'Search'}
                          </button>
                        </form>
                      </div>

                      {searchResultsMode && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-gray-400">
                            {filteredPatients.length} result
                            {filteredPatients.length === 1 ? '' : 's'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchResultsMode(false);
                              setRemoteSearchResults([]);
                              setSearchQuery('');
                            }}
                            className="text-xs font-bold text-primary hover:underline"
                          >
                            Clear search
                          </button>
                        </div>
                      )}

                      <div className="mt-5 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            <tr>
                              <th className="px-4 py-3">Patient</th>
                              <th className="px-4 py-3">NIN</th>
                              <th className="px-4 py-3">Phone</th>
                              <th className="px-4 py-3">Last access</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-50">
                            {(searchResultsMode ? filteredPatients : allPatients).map((patient) => (
                              <tr key={patient.id} className="hover:bg-gray-50/60">
                                <td className="px-4 py-4 font-bold text-[#101217]">
                                  {patient.name}
                                </td>
                                <td className="px-4 py-4 font-mono text-xs text-gray-500">
                                  {patient.nin || 'Not provided'}
                                </td>
                                <td className="px-4 py-4 text-xs text-gray-500">
                                  {patient.phone || 'Not provided'}
                                </td>
                                <td className="px-4 py-4 text-xs text-gray-500">
                                  {patient.lastVisit}
                                </td>
                                <td className="px-4 py-4">
                                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-gray-500">
                                    {patient.status}
                                  </span>
                                </td>
                                <td className="px-4 py-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    {patient.status === 'Discharged' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleCheckIn(patient.id)}
                                        className="rounded-md bg-primary px-3 py-1.5 text-[10px] font-bold text-white"
                                      >
                                        Check in
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleCheckOut(patient.id)}
                                        className="rounded-md bg-gray-100 px-3 py-1.5 text-[10px] font-bold text-gray-600"
                                      >
                                        Check out
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => void openPatient(patient)}
                                      className="rounded-md bg-primary/10 px-3 py-1.5 text-[10px] font-bold text-primary"
                                    >
                                      View chart
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {filteredPatients.length === 0 && (
                          <div className="py-12 text-center">
                            <UsersIcon className="mx-auto h-8 w-8 text-gray-200" />
                            <p className="mt-2 text-sm font-bold text-[#101217]">
                              No patients found
                            </p>
                            <p className="mt-1 text-xs font-medium text-gray-400">
                              Check the spelling, NIN, or phone number.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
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
                        Every record open by your facility. Use this trail for compliance reviews,
                        internal audits, and patient questions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={exportAccessLog}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#101217] px-4 text-xs font-bold text-white"
                    >
                      <ArrowDownTrayIcon className="h-4 w-4" />
                      Export CSV
                    </button>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          <tr>
                            <th className="px-5 py-4">Patient</th>
                            <th className="px-5 py-4">Action</th>
                            <th className="px-5 py-4">Staff member</th>
                            <th className="px-5 py-4">Accessed</th>
                            <th className="px-5 py-4">Duration</th>
                            <th className="px-5 py-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {logs.map((log) => (
                            <tr key={log.id} className="hover:bg-gray-50/60">
                              <td className="px-5 py-4 font-bold text-[#101217]">
                                {log.patientName}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-600">{log.action}</td>
                              <td className="px-5 py-4 text-xs font-semibold text-gray-600">
                                {log.staffName}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-500">
                                {formatDateTime(log.accessedAt)}
                              </td>
                              <td className="px-5 py-4 text-xs text-gray-500">{log.duration}</td>
                              <td className="px-5 py-4">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-green-600">
                                  <CheckCircleIcon className="h-3 w-3" />
                                  {log.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!loadingLogs && logs.length === 0 && (
                        <div className="py-16 text-center">
                          <ShieldCheckIcon className="mx-auto h-9 w-9 text-gray-200" />
                          <p className="mt-2 text-sm font-bold text-[#101217]">
                            No access entries yet
                          </p>
                          <p className="mt-1 text-xs font-medium text-gray-400">
                            After the first QR scan, every access will appear here.
                          </p>
                        </div>
                      )}
                      {loadingLogs && (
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
              path="team"
              element={
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
                    <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="text-lg font-bold text-[#101217]">Team and permissions</h2>
                          <p className="mt-1 text-xs font-medium text-gray-400">
                            Invite staff and keep access within the right role.
                          </p>
                        </div>
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-primary">
                          {teamMembers.length} member{teamMembers.length === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="mt-5 divide-y divide-gray-50">
                        {teamMembers.map((member) => (
                          <div
                            key={member.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-[#14F1D9] text-[10px] font-black text-white">
                                {initials(member.name)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-[#101217]">
                                  {member.name}
                                </p>
                                <p className="truncate text-[10px] font-medium text-gray-400">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-gray-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-gray-500">
                                {member.role}
                              </span>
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
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                      <h3 className="text-lg font-bold text-[#101217]">Invite a staff member</h3>
                      <p className="mt-1 text-xs font-medium leading-relaxed text-gray-400">
                        The invite includes your facility ID so the person joins the right workspace.
                      </p>
                      <div className="mt-4 space-y-3">
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Email address
                          </span>
                          <div className="relative">
                            <EnvelopeIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                              type="email"
                              value={inviteEmail}
                              onChange={(event) => setInviteEmail(event.target.value)}
                              placeholder="colleague@hospital.com"
                              className="w-full border border-gray-100 bg-gray-50 py-2.5 pl-10 pr-3 text-sm font-medium outline-none focus:border-primary"
                            />
                          </div>
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                            Role
                          </span>
                          <select
                            value={inviteRole}
                            onChange={(event) =>
                              setInviteRole(event.target.value as TeamMember['role'])
                            }
                            className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                          >
                            {TEAM_ROLES.map((role) => (
                              <option key={role.role} value={role.role}>
                                {role.role}
                              </option>
                            ))}
                          </select>
                        </label>
                        <p className="text-[10px] font-medium leading-relaxed text-gray-400">
                          {TEAM_ROLES.find((role) => role.role === inviteRole)?.permissions}
                        </p>
                        <button
                          type="button"
                          onClick={() => void copyInvite()}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-bold text-white"
                        >
                          {inviteCopied ? 'Invite copied' : 'Copy invite instructions'}
                        </button>
                        {orgId && (
                          <p className="text-center text-[10px] font-medium text-gray-400">
                            Facility ID: <span className="font-mono">{orgId}</span>
                          </p>
                        )}
                      </div>
                    </section>
                  </div>

                  <section className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
                    <div className="border-b border-gray-50 px-5 py-4 sm:px-6">
                      <h3 className="text-lg font-bold text-[#101217]">Role permissions</h3>
                      <p className="mt-1 text-xs font-medium text-gray-400">
                        Keep clinical access narrow. Front desk staff should not open the full
                        record.
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          <tr>
                            <th className="px-5 py-3">Permission</th>
                            <th className="px-5 py-3">Admin</th>
                            <th className="px-5 py-3">Doctor</th>
                            <th className="px-5 py-3">Nurse</th>
                            <th className="px-5 py-3">Front desk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {ROLE_MATRIX.map(([permission, ...allowed]) => (
                            <tr key={permission}>
                              <td className="px-5 py-3 text-xs font-semibold text-[#101217]">
                                {permission}
                              </td>
                              {allowed.map((value, index) => (
                                <td key={index} className="px-5 py-3">
                                  {value ? (
                                    <CheckCircleIcon className="h-4 w-4 text-green-500" />
                                  ) : (
                                    <span className="text-xs text-gray-300">-</span>
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              }
            />

            <Route
              path="settings"
              element={
                <div className="mx-auto max-w-4xl">
                  <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <BuildingOffice2Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#101217]">Facility settings</h2>
                        <p className="mt-1 text-xs font-medium text-gray-400">
                          Name, contact details, notifications, and future EMR integration.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 grid gap-5 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Facility name
                        </span>
                        <input
                          type="text"
                          value={settings.facilityName}
                          onChange={(event) =>
                            setSettings({ ...settings, facilityName: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Address
                        </span>
                        <input
                          type="text"
                          value={settings.address}
                          onChange={(event) =>
                            setSettings({ ...settings, address: event.target.value })
                          }
                          placeholder="Street, city, state"
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Contact email
                        </span>
                        <input
                          type="email"
                          value={settings.email}
                          onChange={(event) =>
                            setSettings({ ...settings, email: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Contact phone
                        </span>
                        <input
                          type="tel"
                          value={settings.phone}
                          onChange={(event) =>
                            setSettings({ ...settings, phone: event.target.value })
                          }
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[9px] font-black uppercase tracking-[0.12em] text-gray-400">
                          Logo URL
                        </span>
                        <input
                          type="url"
                          value={settings.logoUrl}
                          onChange={(event) =>
                            setSettings({ ...settings, logoUrl: event.target.value })
                          }
                          placeholder="https://"
                          className="w-full border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-primary"
                        />
                      </label>
                    </div>

                    <div className="mt-7 border-t border-gray-50 pt-6">
                      <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-gray-400">
                        <BellIcon className="h-4 w-4" />
                        Notifications
                      </h3>
                      <div className="mt-4 space-y-3">
                        {[
                          {
                            key: 'notifyNewShare' as const,
                            title: 'New patient share',
                            body: 'Alert the front desk when a patient shares records with this facility.',
                          },
                          {
                            key: 'notifyWeeklySummary' as const,
                            title: 'Weekly access summary',
                            body: 'Send a weekly digest of scans, active consent, and log activity.',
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
                              className="mt-1 h-4 w-4 accent-primary"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7 border-t border-gray-50 pt-6">
                      <button
                        type="button"
                        onClick={() => void saveSettings()}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-6 text-sm font-bold text-white shadow-lg shadow-blue-500/20"
                      >
                        {savedSettings ? (
                          <>
                            <CheckCircleIcon className="h-4 w-4" />
                            Saved
                          </>
                        ) : (
                          'Save changes'
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              }
            />

            <Route path="admissions" element={<Navigate to="/hospital" replace />} />
            <Route path="reports" element={<Navigate to="/hospital/access-log" replace />} />
            <Route
              path="*"
              element={<div className="py-20 text-center text-gray-500">This page is not available.</div>}
            />
          </Routes>
        </div>
      </main>

      <NewPatientModal
        isOpen={isNewPatientModalOpen}
        onClose={() => setIsNewPatientModalOpen(false)}
        onAdd={(newPatient) =>
          setMockPatients((previous) => [
            {
              ...newPatient,
              allergies: [],
              medications: [],
              conditions: [],
              fetchedRecords: [],
            },
            ...previous,
          ])
        }
      />
      <ScanQRModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        onSuccess={handleScanSuccess}
      />
    </div>
  );
}
