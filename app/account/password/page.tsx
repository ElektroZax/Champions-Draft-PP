import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { changePasswordAction } from '@/app/mutations';

const messages: Record<string, string> = {
  password: 'Use at least 10 characters with uppercase, lowercase, and a number.',
  same: 'Choose a password different from your current password.',
  current: 'Your current password is incorrect.',
  database: 'The password could not be updated. Please try again later.',
};

export default async function Password({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect('/login');
  const params = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 grid-bg">
      <section className="panel w-full max-w-md p-8">
        <div className="eyebrow text-cyan">ACCOUNT SECURITY</div>
        <h1 className="mt-3 text-2xl font-black">Change your password</h1>
        <p className="muted mt-2 text-sm">A password update is required before continuing.</p>
        {params.error && messages[params.error] && (
          <p role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{messages[params.error]}</p>
        )}
        <form action={changePasswordAction} className="mt-6 space-y-4">
          <input className="field" type="password" name="oldPassword" placeholder="Current password" autoComplete="current-password" required />
          <input className="field" type="password" name="newPassword" placeholder="New password" minLength={10} maxLength={128} autoComplete="new-password" required />
          <button className="btn btn-primary w-full">Update password</button>
        </form>
      </section>
    </main>
  );
}
