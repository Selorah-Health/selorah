import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createClient } from '../lib/supabase/client';
import SEOTitle from '../components/SEOTitle';

type Status = 'idle' | 'submitting' | 'success' | 'error';

export default function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<Status>(() => (token ? 'idle' : 'error'));
  const [message, setMessage] = useState(() =>
    token ? '' : 'This unsubscribe link is incomplete. Open the link from the email again.'
  );

  const submit = async () => {
    if (!token) {
      setStatus('error');
      setMessage(
        'This unsubscribe link is incomplete. Open the link from the email again, or contact support.'
      );
      return;
    }

    setStatus('submitting');
    setMessage('');

    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke('unsubscribe', {
        body: { token },
      });

      if (error) throw error;
      if (!data?.ok) throw new Error(data?.message || 'We could not save your preference.');

      setStatus('success');
      setMessage(data?.message || 'You have been unsubscribed.');
    } catch (error) {
      let detail =
        error instanceof Error
          ? error.message
          : 'We could not save your preference. Try again in a moment.';

      // functions.invoke throws a FunctionsHttpError for non-2xx responses.
      // Read our JSON message so an invalid link explains what happened.
      const response = (error as { context?: Response }).context;
      if (response && typeof response.json === 'function') {
        try {
          const payload = await response.json();
          if (typeof payload?.message === 'string' && payload.message) {
            detail = payload.message;
          }
        } catch {
          // Keep the original message when the body is not JSON.
        }
      }

      setStatus('error');
      setMessage(detail);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-12">
      <SEOTitle title="Email preferences" />
      <div className="w-full max-w-md rounded-[20px] border border-gray-100 bg-white p-7 shadow-sm sm:p-9">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <img src="/logo-192.webp" alt="" className="h-9 w-9 object-contain" />
          <span className="text-base font-bold tracking-tight text-[#101217]">Selorah Health</span>
        </Link>

        {status === 'success' ? (
          <div className="mt-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Email preferences
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101217]">
              You are unsubscribed
            </h1>
            <p className="mt-3 text-sm font-medium leading-relaxed text-gray-500">
              {message} We will stop sending product and update email to the address in this link.
              Account, payment, and security messages may still be sent when required.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 text-xs font-bold text-white transition-colors hover:bg-primary-hover"
            >
              Back to Selorah
            </Link>
          </div>
        ) : (
          <div className="mt-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Email preferences
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101217]">
              Unsubscribe from Selorah email
            </h1>
            <p className="mt-3 text-sm font-medium leading-relaxed text-gray-500">
              We will stop sending product updates, waitlist notes, and other non-essential email
              to the address in this link.
            </p>
            <p className="mt-3 text-[11px] font-medium leading-relaxed text-gray-400">
              Account, payment, and security messages may still be sent when they are required to
              keep your account safe. The link never contains your email address in the URL.
            </p>

            {status === 'error' && (
              <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-3 text-xs font-semibold leading-relaxed text-red-600">
                {message}
              </p>
            )}

            <button
              type="button"
              onClick={() => void submit()}
              disabled={!token || status === 'submitting'}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === 'submitting' ? 'Saving...' : 'Unsubscribe me'}
            </button>

            <p className="mt-3 text-center text-[10px] font-medium text-gray-400">
              Changed your mind?{' '}
              <Link to="/contact" className="font-bold text-primary hover:underline">
                Contact support
              </Link>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
