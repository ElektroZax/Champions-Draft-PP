import Link from 'next/link';
import { registerAction } from '../mutations';

const messages: Record<string, string> = {
  username: 'Use a username containing 3–20 letters, numbers, or underscores.',
  password: 'Password must be 10–128 characters and include uppercase, lowercase, and a number.',
  password_mismatch: 'The passwords do not match.',
  username_taken: 'That username is already registered. Choose another.',
  database: 'Registration could not be completed because the database rejected the request. Please contact the administrator.',
};

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const message = params.error ? messages[params.error] : undefined;

  return (
    <main className="grid min-h-screen place-items-center grid-bg px-5">
      <div className="panel w-full max-w-md p-8">
        <div className="eyebrow text-cyan">PLAYER REGISTRATION</div>
        <h1 className="mt-3 text-3xl font-black">Join the draft.</h1>
        <p className="muted mt-2 text-sm">Your account will be available after admin approval.</p>
        {message && <p role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{message}</p>}
        <form action={registerAction} className="mt-8 space-y-4">
          <label className="block text-sm font-semibold">Username
            <input className="field mt-2" name="username" required minLength={3} maxLength={20} autoComplete="username" />
          </label>
          <label className="block text-sm font-semibold">Password
            <input className="field mt-2" type="password" name="password" required minLength={10} maxLength={128} autoComplete="new-password" />
            <span className="muted mt-1 block text-xs">At least 10 characters, including uppercase, lowercase and a number.</span>
          </label>
          <label className="block text-sm font-semibold">Confirm password
            <input className="field mt-2" type="password" name="confirm" required maxLength={128} autoComplete="new-password" />
          </label>
          <button className="btn btn-primary w-full" type="submit">Submit registration</button>
        </form>
        <p className="muted mt-6 text-sm">Already registered? <Link className="text-cyan" href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
