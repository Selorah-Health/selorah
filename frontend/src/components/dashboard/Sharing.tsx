import {
  ArrowRightIcon,
  ClockIcon,
  CreditCardIcon,
  FingerPrintIcon,
  LockClosedIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { useNavigate } from 'react-router-dom';
import type { RecentAccess } from '../../pages/Dashboard';

interface SharingProps {
  activeGrants: number;
  recentAccess: RecentAccess[];
}

export default function Sharing({ activeGrants, recentAccess }: SharingProps) {
  const navigate = useNavigate();

  const destinations = [
    {
      title: 'QR codes',
      description: 'Create a time-bound code for a provider.',
      icon: QrCodeIcon,
      path: '/dashboard/qrcodes',
    },
    {
      title: 'Selorah card',
      description: 'Your permanent emergency card and QR.',
      icon: CreditCardIcon,
      path: '/dashboard/card',
    },
    {
      title: 'Access log',
      description: 'See who opened your records and when.',
      icon: ShieldCheckIcon,
      path: '/dashboard/access-log',
    },
    {
      title: 'Family sharing',
      description: 'Invite someone you trust to your vault.',
      icon: UserGroupIcon,
      path: '/dashboard/family',
    },
    {
      title: 'Emergency access',
      description: 'Make critical details available in an emergency.',
      icon: FingerPrintIcon,
      path: '/dashboard/emergency',
    },
    {
      title: 'Privacy choices',
      description: 'Review what you share and with whom.',
      icon: LockClosedIcon,
      path: '/dashboard/security',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#101217] sm:text-3xl">Sharing</h2>
          <p className="mt-1 text-sm font-medium text-gray-400">
            Give the right people the right access, for the right amount of time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/dashboard/qrcodes')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-5 text-xs font-bold text-white shadow-lg shadow-primary/20 transition-all hover:bg-primary-hover active:scale-[0.98]"
        >
          <QrCodeIcon className="h-4 w-4" />
          Create a QR code
        </button>
      </div>

      <section className="relative overflow-hidden rounded-[32px] bg-[#101217] p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
              Consent first
            </p>
            <h3 className="mt-3 max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              You decide what leaves your vault.
            </h3>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
              Share a single record, a summary, or an emergency card. Every open is logged, and
              you can revoke access at any time.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate('/dashboard/card')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#101217]"
              >
                <CreditCardIcon className="h-5 w-5" />
                Open Selorah card
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/access-log')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
              >
                <ShieldCheckIcon className="h-5 w-5" />
                Review access log
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-4">
              <p className="text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
                Active grants
              </p>
              <p className="mt-1 text-3xl font-black tracking-tight">
                {String(activeGrants).padStart(2, '0')}
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-4">
              <p className="text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
                Recent opens
              </p>
              <p className="mt-1 text-3xl font-black tracking-tight">
                {String(recentAccess.length).padStart(2, '0')}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {destinations.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => navigate(item.path)}
            className="group flex items-start gap-3 rounded-[28px] border border-gray-100 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <item.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-[#101217]">{item.title}</span>
              <span className="mt-1 block text-xs font-medium leading-relaxed text-gray-400">
                {item.description}
              </span>
            </span>
            <ArrowRightIcon className="mt-1 h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        ))}
      </div>

      <section className="rounded-[28px] border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-[#101217]">Recent access</h3>
            <p className="text-xs font-medium text-gray-400">The latest opens across your vault.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/access-log')}
            className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
          >
            Full log
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentAccess.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-[#F8F9FE] px-4 py-8 text-center">
            <ClockIcon className="mx-auto h-7 w-7 text-gray-300" />
            <p className="mt-2 text-sm font-bold text-[#101217]">No access yet</p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-gray-400">
              When someone opens a record you shared, it appears here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {recentAccess.slice(0, 6).map((log) => (
              <div key={log.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-white shadow-sm ${log.color}`}
                />
                <p className="min-w-0 flex-1 text-[12.5px] font-semibold leading-snug text-[#101217]">
                  <span className="font-bold">{log.title}</span> {log.action}
                </p>
                <span className="whitespace-nowrap pt-0.5 text-[9px] font-black uppercase text-gray-300">
                  {log.date}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
