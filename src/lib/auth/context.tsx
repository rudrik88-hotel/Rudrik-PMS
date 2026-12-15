"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { signOutAction, switchActivePropertyAction } from "./actions";
import type { PermissionKey } from "./permissions";
import { invalidateCache } from "@/lib/cache/pms-data-cache";

const ROLE_PRIORITY: Record<string, number> = {
  SUPER_ADMIN: 100,
  HOTEL_OWNER: 90,
  GENERAL_MANAGER: 80,
  FRONT_DESK: 50,
  HOUSEKEEPING: 40,
  MAINTENANCE: 40,
  KITCHEN_STAFF: 40,
  RESTAURANT_STAFF: 40,
};

function isAuthOrPublicPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname.startsWith("/guest") ||
    pathname.startsWith("/book") ||
    pathname.startsWith("/design-system")
  );
}

function getSavedActivePropertyId(): string | null {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)stayhub_active_property_id=([^;]+)/);
    if (match?.[1]) {
      return decodeURIComponent(match[1]);
    }
  }
  if (typeof window !== "undefined") {
    try {
      return window.localStorage.getItem("stayhub_active_property_id");
    } catch {
      return null;
    }
  }
  return null;
}

function persistActivePropertyClient(propertyId: string | null) {
  if (typeof document !== "undefined") {
    if (propertyId) {
      document.cookie = `stayhub_active_property_id=${encodeURIComponent(propertyId)}; path=/; max-age=2592000; samesite=lax`;
    } else {
      document.cookie = "stayhub_active_property_id=; path=/; max-age=0; samesite=lax";
    }
  }
  if (typeof window !== "undefined") {
    try {
      if (propertyId) {
        window.localStorage.setItem("stayhub_active_property_id", propertyId);
      } else {
        window.localStorage.removeItem("stayhub_active_property_id");
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }
}

export interface UserProfile {
  id: string;
  auth_user_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  status: string;
  is_platform_admin?: boolean;
}

export interface UserPropertyMembership {
  id: string;
  property_id: string;
  property_name: string;
  property_slug: string;
  city: string;
  state: string;
  country: string;
  currency: string;
  timezone: string;
  role_code: string;
  role_name: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  currentProperty: UserPropertyMembership | null;
  properties: UserPropertyMembership[];
  currentRole: string | null;
  isPlatformAdmin: boolean;
  permissions: Set<PermissionKey>;
  hasPermission: (key: PermissionKey) => boolean;
  loading: boolean;
  authError: string | null;
  switchProperty: (propertyId: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAuth: (force?: boolean) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType>({
  user: null,
  profile: null,
  currentProperty: null,
  properties: [],
  currentRole: null,
  isPlatformAdmin: false,
  permissions: new Set<PermissionKey>(),
  hasPermission: () => false,
  loading: true,
  authError: null,
  switchProperty: async () => {},
  signOut: async () => {},
  refreshAuth: async () => {},
});

// Global in-memory cache for ultra-fast instant navigation
let cachedAuthData: {
  user: User | null;
  profile: UserProfile | null;
  properties: UserPropertyMembership[];
  currentProperty: UserPropertyMembership | null;
  permissions: Set<PermissionKey>;
} | null = null;

let activeFetchPromise: Promise<void> | null = null;
let activeFetchSeq = 0;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(() => cachedAuthData?.user || null);
  const [profile, setProfile] = React.useState<UserProfile | null>(() => cachedAuthData?.profile || null);
  const [properties, setProperties] = React.useState<UserPropertyMembership[]>(() => cachedAuthData?.properties || []);
  const [currentProperty, setCurrentProperty] = React.useState<UserPropertyMembership | null>(
    () => cachedAuthData?.currentProperty || null
  );
  const [permissions, setPermissions] = React.useState<Set<PermissionKey>>(
    () => cachedAuthData?.permissions || new Set<PermissionKey>()
  );
  const [loading, setLoading] = React.useState(() => !cachedAuthData);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [checkedPath, setCheckedPath] = React.useState<string | null>(null);
  const hasAttemptedInitialFetchRef = React.useRef(Boolean(cachedAuthData));

  const pathname = usePathname();
  const supabase = React.useMemo(() => createClient(), []);

  const hydrateFromServerFallback = React.useCallback(async (): Promise<"ok" | "unauthenticated" | "error"> => {
    try {
      const res = await fetch("/api/auth/context", {
        method: "GET",
        cache: "no-store",
        credentials: "include",
      });
      if (res.status === 401) {
        return "unauthenticated";
      }
      if (!res.ok) {
        return "error";
      }
      const payload = (await res.json()) as {
        user?: User | null;
        profile?: UserProfile | null;
        properties?: UserPropertyMembership[];
        currentProperty?: UserPropertyMembership | null;
        permissions?: PermissionKey[];
      };
      if (!payload?.user) {
        return "unauthenticated";
      }

      const resolvedProperties = Array.isArray(payload.properties) ? payload.properties : [];
      const savedPropId = getSavedActivePropertyId();
      const matchedProp = savedPropId
        ? resolvedProperties.find((p) => p.property_id === savedPropId)
        : undefined;
      const resolvedProperty = matchedProp || payload.currentProperty || resolvedProperties[0] || null;
      const resolvedPermissions = new Set<PermissionKey>(
        Array.isArray(payload.permissions) ? payload.permissions : []
      );
      const resolvedProfile = payload.profile || {
        id: payload.user.id,
        auth_user_id: payload.user.id,
        full_name: payload.user.user_metadata?.full_name || payload.user.email?.split("@")[0] || "User",
        email: payload.user.email || "",
        status: "active",
      };

      setUser(payload.user);
      setProfile(resolvedProfile);
      setProperties(resolvedProperties);
      setCurrentProperty(resolvedProperty);
      setPermissions(resolvedPermissions);
      setAuthError(null);

      cachedAuthData = {
        user: payload.user,
        profile: resolvedProfile,
        properties: resolvedProperties,
        currentProperty: resolvedProperty,
        permissions: resolvedPermissions,
      };
      return "ok";
    } catch {
      return "error";
    }
  }, []);

  const fetchAuthData = React.useCallback(async (force = false) => {
    if (force) {
      cachedAuthData = null;
    }

    if (activeFetchPromise && !force) {
      return activeFetchPromise;
    }

    const seq = ++activeFetchSeq;
    const fetchPromise = (async () => {
      setAuthError(null);
      try {
        const {
          data: { user: authUser },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !authUser) {
          const fallbackStatus = await hydrateFromServerFallback();
          if (fallbackStatus === "ok") {
            return;
          }

          setUser(null);
          setProfile(null);
          setProperties([]);
          setCurrentProperty(null);
          setPermissions(new Set<PermissionKey>());
          cachedAuthData = null;
          if (fallbackStatus === "error" || userError) {
            setAuthError(
              "Could not verify your session from this browser. Check your connection and retry."
            );
          }
          return;
        }

        setUser(authUser);

        // Fetch profile and property memberships IN PARALLEL for maximum speed
        const [profileRes, memberRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("*")
            .eq("auth_user_id", authUser.id)
            .maybeSingle(),
          supabase
            .from("property_memberships")
            .select(`
              id,
              property_id,
              status,
              properties:property_id (
                id,
                name,
                slug,
                city,
                state,
                country,
                currency,
                timezone
              ),
              roles:role_id (
                code,
                name
              )
            `)
            .eq("user_id", authUser.id)
            .eq("status", "active"),
        ]);

        if (profileRes.error && memberRes.error) {
          const fallbackStatus = await hydrateFromServerFallback();
          if (fallbackStatus === "ok") {
            return;
          }
        }

        let resolvedProfile: UserProfile;
        if (profileRes.data) {
          resolvedProfile = profileRes.data as UserProfile;
        } else {
          resolvedProfile = {
            id: authUser.id,
            auth_user_id: authUser.id,
            full_name: authUser.user_metadata?.full_name || authUser.email?.split("@")[0] || "User",
            email: authUser.email || "",
            status: "active",
          };
        }
        setProfile(resolvedProfile);

        // Deduplicate by property_id keeping the highest-privilege role
        const mappedByProperty = new Map<string, UserPropertyMembership>();
        if (memberRes.data && Array.isArray(memberRes.data)) {
          for (const item of memberRes.data) {
            const prop = item.properties as unknown as {
              id: string;
              name: string;
              slug: string;
              city: string;
              state: string;
              country: string;
              currency: string;
              timezone: string;
            } | null;
            const role = item.roles as unknown as { code: string; name: string } | null;

            if (prop && role) {
              const candidate: UserPropertyMembership = {
                id: item.id,
                property_id: prop.id,
                property_name: prop.name,
                property_slug: prop.slug,
                city: prop.city,
                state: prop.state,
                country: prop.country,
                currency: prop.currency || "INR",
                timezone: prop.timezone || "Asia/Kolkata",
                role_code: role.code,
                role_name: role.name,
              };
              const existing = mappedByProperty.get(prop.id);
              const existingPrio = existing ? (ROLE_PRIORITY[existing.role_code] ?? 0) : -1;
              const nextPrio = ROLE_PRIORITY[candidate.role_code] ?? 0;
              if (!existing || nextPrio > existingPrio) {
                mappedByProperty.set(prop.id, candidate);
              }
            }
          }
        }

        const mapped = Array.from(mappedByProperty.values());
        const isSuperAdminAccount =
          Boolean(resolvedProfile.is_platform_admin) ||
          mapped.some((m) => m.role_code === "SUPER_ADMIN");

        let resolvedProperties = mapped;
        let resolvedProperty: UserPropertyMembership | null = null;
        if (mapped.length > 0) {
          const savedPropId = getSavedActivePropertyId();
          const matchedProp = mapped.find((p) => p.property_id === savedPropId);
          resolvedProperty = matchedProp || mapped[0];
        } else if (isSuperAdminAccount) {
          // Platform Super Admin without explicit property memberships still loads active properties
          const { data: defaultProps } = await supabase
            .from("properties")
            .select("id, name, slug, city, state, country, currency, timezone")
            .eq("status", "active")
            .order("created_at", { ascending: true })
            .limit(10);

          if (defaultProps && defaultProps.length > 0) {
            resolvedProperties = defaultProps.map((p) => ({
              id: `super-admin-${p.id}`,
              property_id: p.id,
              property_name: p.name,
              property_slug: p.slug,
              city: p.city,
              state: p.state,
              country: p.country,
              currency: p.currency || "INR",
              timezone: p.timezone || "Asia/Kolkata",
              role_code: "SUPER_ADMIN",
              role_name: "Platform Super Administrator",
            }));
            const savedPropId = getSavedActivePropertyId();
            resolvedProperty =
              (savedPropId ? resolvedProperties.find((p) => p.property_id === savedPropId) : undefined) ||
              resolvedProperties[0];
          }
        }

        setProperties(resolvedProperties);
        setCurrentProperty(resolvedProperty);

        // Resolve effective permissions for this property context
        let resolvedPermissions = new Set<PermissionKey>();
        if (resolvedProperty) {
          if (resolvedProperty.role_code === "SUPER_ADMIN" || resolvedProperty.role_code === "HOTEL_OWNER") {
            // Super Admin & Hotel Owner short-circuit to all permissions in hasPermission();
            // avoid an extra sequential Supabase round-trip on every auth hydration.
            resolvedPermissions = new Set<PermissionKey>();
          } else {
            const { data: permData, error: permError } = await supabase.rpc(
              "get_user_effective_permissions",
              { p_property_id: resolvedProperty.property_id }
            );
            if (!permError && permData) {
              const rows = permData as { permission_key: PermissionKey }[];
              resolvedPermissions = new Set(rows.map((r) => r.permission_key));
            }
          }
        }

        setPermissions(resolvedPermissions);

        cachedAuthData = {
          user: authUser,
          profile: resolvedProfile,
          properties: resolvedProperties,
          currentProperty: resolvedProperty,
          permissions: resolvedPermissions,
        };
      } catch (err) {
        console.error("Error loading authenticated session:", err);
        const fallbackStatus = await hydrateFromServerFallback();
        if (fallbackStatus !== "ok") {
          setAuthError("Unable to load your workspace session. Please retry or sign in again.");
        }
      } finally {
        hasAttemptedInitialFetchRef.current = true;
        setLoading(false);
        if (seq === activeFetchSeq) {
          activeFetchPromise = null;
        }
      }
    })();

    activeFetchPromise = fetchPromise;
    return fetchPromise;
  }, [supabase, hydrateFromServerFallback]);

  React.useEffect(() => {
    let isMounted = true;

    // Fetch initial auth if not cached
    if (!cachedAuthData) {
      void fetchAuthData();
    }

    // Listen for auth state changes (sign in, sign out, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!isMounted) return;
      if (event === "SIGNED_OUT") {
        cachedAuthData = null;
        setUser(null);
        setProfile(null);
        setProperties([]);
        setCurrentProperty(null);
        setPermissions(new Set<PermissionKey>());
        setAuthError(null);
        setLoading(false);
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        cachedAuthData = null;
        void fetchAuthData(true);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchAuthData, supabase]);

  // Re-hydrate automatically when transitioning onto a protected route without user state
  // (e.g., after a Server Action redirect from /login, /signup, /reset-password, or /onboarding)
  React.useEffect(() => {
    if (isAuthOrPublicPath(pathname) || user) {
      return;
    }
    if (!hasAttemptedInitialFetchRef.current && activeFetchPromise) {
      let active = true;
      void activeFetchPromise.finally(() => {
        if (active) setCheckedPath(pathname);
      });
      return () => {
        active = false;
      };
    }
    let active = true;
    void fetchAuthData(false).finally(() => {
      if (active) {
        setCheckedPath(pathname);
      }
    });
    return () => {
      active = false;
    };
  }, [pathname, user, fetchAuthData]);

  const switchProperty = async (propertyId: string) => {
    const found = properties.find((p) => p.property_id === propertyId);
    if (found) {
      setCurrentProperty(found);
      cachedAuthData = null; // Invalidate cache so permissions reload for new property
      persistActivePropertyClient(propertyId);
      await switchActivePropertyAction(propertyId);
      window.location.reload();
    }
  };

  const signOut = async () => {
    cachedAuthData = null;
    invalidateCache();
    persistActivePropertyClient(null);
    setUser(null);
    setProfile(null);
    setProperties([]);
    setCurrentProperty(null);
    setPermissions(new Set<PermissionKey>());
    await signOutAction();
  };

  const refreshAuth = React.useCallback(
    (force = true) => fetchAuthData(force),
    [fetchAuthData]
  );

  const effectiveLoading =
    loading || (!isAuthOrPublicPath(pathname) && !user && checkedPath !== pathname);

  const isPlatformAdmin =
    Boolean(profile?.is_platform_admin) ||
    properties.some((p) => p.role_code === "SUPER_ADMIN");

  const currentRole = currentProperty
    ? currentProperty.role_code
    : isPlatformAdmin
      ? "SUPER_ADMIN"
      : null;

  const hasPermission = React.useCallback(
    (key: PermissionKey): boolean => {
      if (isPlatformAdmin || currentRole === "SUPER_ADMIN" || currentRole === "HOTEL_OWNER") {
        return true;
      }
      return permissions.has(key);
    },
    [isPlatformAdmin, currentRole, permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        currentProperty,
        properties,
        currentRole,
        isPlatformAdmin,
        permissions,
        hasPermission,
        loading: effectiveLoading,
        authError,
        switchProperty,
        signOut,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return React.useContext(AuthContext);
}
