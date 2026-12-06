import Link from 'next/link';
import { loginAction } from '../mutations';

const messages: Record<string, string> = {
  credentials: 'Username or password is incorrect.',
  pending: 'Your account is awaiting administrator approval.',
  inactive: 'This account is not active. Contact an administrator.',
  database: 'The login service could not access the database. The administrator should check the server logs and Supabase key permissions.',
  session: 'Your credentials were accepted, but a secure session could not be created. Please try again later.',
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const message = params.error ? messages[params.error] : undefined;

  return (
    <main className="grid min-h-screen place-items-center grid-bg px-5">
      <div className="panel w-full max-w-md p-8">
        <div className="eyebrow text-cyan">COBBLEASIA · PLAYER ACCESS</div>
        <h1 className="mt-3 text-3xl font-black">Welcome back.</h1>
        <p className="muted mt-2 text-sm">Sign in to enter the Champion&apos;s Draft.</p>
        {params.registered === '1' && (
          <p role="status" className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
            Registration received. Your account will be available after admin approval.
          </p>
        )}
        {message && (
          <p role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {message}
          </p>
        )}
        <form action={loginAction} className="mt-8 space-y-4">
          <label className="block text-sm font-semibold">Username
            <input className="field mt-2" name="username" required minLength={3} maxLength={20} autoComplete="username" />
          </label>
          <label className="block text-sm font-semibold">Password
            <input className="field mt-2" name="password" type="password" required autoComplete="current-password" />
          </label>
          <button className="btn btn-primary w-full" type="submit">Sign in</button>
        </form>
        <p className="muted mt-6 text-sm">New player? <Link className="text-cyan" href="/register">Request an account</Link></p>
        <Link className="mt-5 inline-block text-xs text-slate-500" href="/">← Back to event page</Link>
      </div>
    </main>
  );
}
