import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Cache Supabase public JWKS at module scope for ultra-fast (~1ms) local JWT verification
// across page navigations, link prefetches, and Server Actions without per-request /auth/v1/user calls.
type JwksPayload = { keys: Array<{ kid: string; [key: string]: unknown }> };
let cachedJwks: JwksPayload | null = null;
let cachedJwksAt = 0;
let jwksInFlight: Promise<JwksPayload | undefined> | null = null;
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;

async function getCachedJwks(supabaseUrl: string, anonKey: string): Promise<JwksPayload | undefined> {
  const now = Date.now();
  if (cachedJwks && now - cachedJwksAt < JWKS_CACHE_TTL_MS) {
    return cachedJwks;
  }
  if (jwksInFlight) return jwksInFlight;

  jwksInFlight = fetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`, {
    headers: { apikey: anonKey },
  })
    .then((res) => (res.ok ? (res.json() as Promise<JwksPayload>) : undefined))
    .then((data) => {
      if (data?.keys?.length) {
        cachedJwks = data;
        cachedJwksAt = Date.now();
      }
      return data;
    })
    .catch(() => cachedJwks || undefined)
    .finally(() => {
      jwksInFlight = null;
    });

  return jwksInFlight;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/design-system") ||
    pathname === "/guest" ||
    pathname.startsWith("/guest/") ||
    pathname === "/book" ||
    pathname.startsWith("/book/") ||
    pathname.includes(".")
  ) {
    return supabaseResponse;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ppywwlasislkzyepkouz.supabase.co";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Verify session claims locally with cached JWKS (~1ms vs ~100-300ms HTTP getUser).
  // Automatically falls back to refreshing if the access token has expired.
  let isAuthenticated = false;
  try {
    const jwks = await getCachedJwks(supabaseUrl, supabaseAnonKey);
    const { data, error } = await supabase.auth.getClaims(
      undefined,
      jwks ? ({ jwks } as unknown as Parameters<typeof supabase.auth.getClaims>[1]) : undefined
    );
    isAuthenticated = Boolean(!error && data?.claims?.sub);
  } catch {
    const { data } = await supabase.auth.getUser();
    isAuthenticated = Boolean(data?.user);
  }

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  const isOnboardingRoute = pathname === "/onboarding";

  // Unauthenticated users attempting to access protected management routes
  if (!isAuthenticated && !isAuthRoute && !isOnboardingRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(url);
  }

  // Authenticated users trying to access login or signup -> redirect to app
  if (isAuthenticated && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
