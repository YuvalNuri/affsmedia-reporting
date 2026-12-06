import { redirect } from "next/navigation";
import { getSession } from "@/lib/dal";

const MESSAGES: Record<string, string> = {
  invalid: "Wrong username or password.",
  locked: "Too many attempts. Please wait 15 minutes and try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const s = await getSession();
  if (s) redirect(s.role === "admin" ? "/admin" : "/brand");
  const { error } = await searchParams;
  const message = typeof error === "string" ? MESSAGES[error] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form
        method="post"
        action="/api/auth/login"
        className="w-full max-w-sm rounded-xl border border-line border-t-4 border-t-brand bg-surface p-8 shadow-sm"
      >
        <h1 className="text-xl font-semibold text-brand">Meta Ads Reporting</h1>
        <p className="mt-1 text-sm text-muted">Sign in to see your reports.</p>
        {message && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-critical-text">
            {message}
          </p>
        )}
        <label className="mt-6 block text-sm font-medium" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          required
          className="mt-1 w-full rounded-md border border-line px-3 py-2 outline-none focus:border-brand"
        />
        <label className="mt-4 block text-sm font-medium" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 w-full rounded-md border border-line px-3 py-2 outline-none focus:border-brand"
        />
        <button className="mt-6 w-full rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-hover">Sign in</button>
      </form>
    </main>
  );
}
