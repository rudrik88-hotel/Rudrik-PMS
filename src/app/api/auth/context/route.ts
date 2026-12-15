import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import type { PermissionKey } from "@/lib/auth/permissions";

export const dynamic = "force-dynamic";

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

interface PropertyMembershipEntry {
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

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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

    const resolvedProfile = profileRes.data
      ? profileRes.data
      : {
          id: authUser.id,
          auth_user_id: authUser.id,
          full_name:
            authUser.user_metadata?.full_name ||
            authUser.email?.split("@")[0] ||
            "User",
          email: authUser.email || "",
          status: "active",
        };

    const mappedByProperty = new Map<string, PropertyMembershipEntry>();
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
          const candidate: PropertyMembershipEntry = {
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

    let resolvedProperties = Array.from(mappedByProperty.values());
    const isSuperAdminAccount =
      Boolean((resolvedProfile as { is_platform_admin?: boolean })?.is_platform_admin) ||
      resolvedProperties.some((p) => p.role_code === "SUPER_ADMIN");

    if (resolvedProperties.length === 0 && isSuperAdminAccount) {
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
      }
    }

    const cookieStore = await cookies();
    const savedPropId = cookieStore.get("stayhub_active_property_id")?.value;
    const matchedProp = savedPropId
      ? resolvedProperties.find((p) => p.property_id === savedPropId)
      : undefined;
    const currentProperty = matchedProp || resolvedProperties[0] || null;

    let permissions: PermissionKey[] = [];
    if (
      currentProperty &&
      currentProperty.role_code !== "SUPER_ADMIN" &&
      currentProperty.role_code !== "HOTEL_OWNER"
    ) {
      const { data: permData, error: permError } = await supabase.rpc(
        "get_user_effective_permissions",
        { p_property_id: currentProperty.property_id }
      );
      if (!permError && permData) {
        permissions = (permData as { permission_key: PermissionKey }[]).map(
          (r) => r.permission_key
        );
      }
    }

    return NextResponse.json({
      user: authUser,
      profile: resolvedProfile,
      properties: resolvedProperties,
      currentProperty,
      permissions,
    });
  } catch (err) {
    console.error("Server auth context fallback error:", err);
    return NextResponse.json(
      { error: "Unable to load session context" },
      { status: 500 }
    );
  }
}
