// Next.js inlines NEXT_PUBLIC_ variables only when they are referenced by their full name.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function getSupabaseEnv() {
  if (!url || !publishableKey) {
    throw new Error("Supabase is not configured. Run `npm run env:local` or see .env.example.");
  }
  return { url, publishableKey };
}
