"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";

export interface PlatformOrgSummary {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  status: string;
}

export interface PlatformPropertySummary {
  id: string;
  organization_id: string;
  organization_name: string;
  name: string;
  slug: string;
  property_code: string | null;
  city: string;
  state: string;
  country: string;
  currency: string;
  status: string;
  created_at: string;
  owners: Array<{ user_id: string; full_name: string; email: string }>;
  member_count: number;
}

export interface PlatformUserSummary {
  user_id: string;
  profile_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  status: string;
  is_platform_admin: boolean;
  created_at: string;
  memberships: Array<{
    id: string;
    property_id: string;
    property_name: string;
    role_id: string;
    role_code: string;
    role_name: string;
    status: string;
  }>;
}

export interface PlatformRoleOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

async function verifySuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Authentication required. Please sign in." };
  }

  const adminSupabase = createAdminClient();

  const [profileRes, superMemRes] = await Promise.all([
    adminSupabase
      .from("profiles")
      .select("id, is_platform_admin")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    adminSupabase
      .from("property_memberships")
      .select("id, role:roles!inner(code)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .eq("roles.code", "SUPER_ADMIN")
      .limit(1),
  ]);

  const isSuper =
    Boolean((profileRes.data as { is_platform_admin?: boolean } | null)?.is_platform_admin) ||
    Boolean(superMemRes.data && superMemRes.data.length > 0);

  if (!isSuper) {
    return {
      error: "Forbidden: Only a Platform Super Administrator can perform this action.",
    };
  }

  return { userId: user.id, email: user.email || "", adminSupabase };
}

async function ensureAuthUserAndProfile(
  adminSupabase: ReturnType<typeof createAdminClient>,
  params: {
    email: string;
    fullName: string;
    password?: string;
    phone?: string | null;
    isPlatformAdmin?: boolean;
  }
): Promise<{ userId: string; profileId: string; createdNew: boolean; passwordUsed?: string }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();

  // Look up existing profile by email first to avoid GoTrue listUsers() failing on legacy seeded auth rows
  const { data: existingByEmail } = await adminSupabase
    .from("profiles")
    .select("id, auth_user_id, is_platform_admin")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  let authUserId: string | null = existingByEmail?.auth_user_id || null;
  let createdNew = false;
  let passwordUsed: string | undefined;

  if (!authUserId) {
    passwordUsed = params.password?.trim() || "StayHub@2026";
    if (passwordUsed.length < 6) {
      throw new Error("Password must be at least 6 characters long.");
    }
    const { data: created, error: createErr } = await adminSupabase.auth.admin.createUser({
      email: normalizedEmail,
      password: passwordUsed,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        must_reset_password: true,
      },
    });
    if (createErr || !created.user) {
      // Fallback: if user exists in auth.users without profile row, try listUsers
      const { data: uList } = await adminSupabase.auth.admin.listUsers({ perPage: 1000 });
      const found = uList?.users?.find((u) => u.email?.toLowerCase() === normalizedEmail) || null;
      if (!found) {
        throw new Error(createErr?.message || "Failed to create authentication account.");
      }
      authUserId = found.id;
      passwordUsed = undefined;
    } else {
      authUserId = created.user.id;
      createdNew = true;
    }
  }

  const { data: existingProfile } = await adminSupabase
    .from("profiles")
    .select("id, is_platform_admin")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  let profileId = existingProfile?.id;

  if (!profileId) {
    const insertPayload: Record<string, unknown> = {
      auth_user_id: authUserId,
      full_name: fullName,
      email: normalizedEmail,
      phone: params.phone?.trim() || null,
      status: "active",
    };
    if (params.isPlatformAdmin !== undefined) {
      insertPayload.is_platform_admin = params.isPlatformAdmin;
    }
    const { data: inserted, error: profErr } = await adminSupabase
      .from("profiles")
      .insert(insertPayload)
      .select("id")
      .single();

    if (profErr || !inserted) {
      throw new Error(profErr?.message || "Failed to create profile record.");
    }
    profileId = inserted.id;
  } else {
    const updatePayload: Record<string, unknown> = {
      full_name: fullName,
      email: normalizedEmail,
      status: "active",
      updated_at: new Date().toISOString(),
    };
    if (params.phone !== undefined) {
      updatePayload.phone = params.phone?.trim() || null;
    }
    if (params.isPlatformAdmin !== undefined) {
      updatePayload.is_platform_admin = params.isPlatformAdmin;
    }
    await adminSupabase.from("profiles").update(updatePayload).eq("id", profileId);
  }

  return { userId: authUserId, profileId, createdNew, passwordUsed };
}

export async function getPlatformAdminOverviewAction(): Promise<{
  success: boolean;
  organizations?: PlatformOrgSummary[];
  properties?: PlatformPropertySummary[];
  users?: PlatformUserSummary[];
  roles?: PlatformRoleOption[];
  error?: string;
}> {
  try {
    const auth = await verifySuperAdmin();
    if ("error" in auth) {
      return { success: false, error: auth.error };
    }

    const { adminSupabase } = auth;

    const [orgRes, propRes, profRes, memRes, roleRes] = await Promise.all([
      adminSupabase
        .from("organizations")
        .select("id, name, slug, email, status")
        .order("created_at", { ascending: false }),
      adminSupabase
        .from("properties")
        .select(
          "id, organization_id, name, slug, property_code, city, state, country, currency, status, created_at"
        )
        .order("created_at", { ascending: false }),
      adminSupabase
        .from("profiles")
        .select("id, auth_user_id, full_name, email, phone, status, is_platform_admin, created_at")
        .order("created_at", { ascending: false }),
      adminSupabase
        .from("property_memberships")
        .select(
          "id, property_id, user_id, role_id, status, roles:role_id(id, code, name), properties:property_id(id, name)"
        ),
      adminSupabase.from("roles").select("id, code, name, description").order("code"),
    ]);

    const orgMap = new Map<string, PlatformOrgSummary>();
    for (const o of (orgRes.data || []) as PlatformOrgSummary[]) {
      orgMap.set(o.id, o);
    }

    const profileByAuthId = new Map<
      string,
      {
        id: string;
        auth_user_id: string;
        full_name: string;
        email: string;
        phone: string | null;
        status: string;
        is_platform_admin?: boolean;
        created_at: string;
      }
    >();
    for (const p of (profRes.data || []) as Array<{
      id: string;
      auth_user_id: string;
      full_name: string;
      email: string;
      phone: string | null;
      status: string;
      is_platform_admin?: boolean;
      created_at: string;
    }>) {
      profileByAuthId.set(p.auth_user_id, p);
    }

    const membershipsByUser = new Map<string, PlatformUserSummary["memberships"]>();
    const ownersByProperty = new Map<
      string,
      Array<{ user_id: string; full_name: string; email: string }>
    >();
    const memberSetByProperty = new Map<string, Set<string>>();

    for (const raw of (memRes.data || []) as Array<{
      id: string;
      property_id: string;
      user_id: string;
      role_id: string;
      status: string;
      roles: { id: string; code: string; name: string } | Array<{ id: string; code: string; name: string }> | null;
      properties: { id: string; name: string } | Array<{ id: string; name: string }> | null;
    }>) {
      const roleObj = Array.isArray(raw.roles) ? raw.roles[0] : raw.roles;
      const propObj = Array.isArray(raw.properties) ? raw.properties[0] : raw.properties;
      if (!roleObj || !propObj) continue;

      const userMems = membershipsByUser.get(raw.user_id) || [];
      userMems.push({
        id: raw.id,
        property_id: raw.property_id,
        property_name: propObj.name,
        role_id: raw.role_id,
        role_code: roleObj.code,
        role_name: roleObj.name,
        status: raw.status,
      });
      membershipsByUser.set(raw.user_id, userMems);

      if (raw.status === "active") {
        const mSet = memberSetByProperty.get(raw.property_id) || new Set<string>();
        mSet.add(raw.user_id);
        memberSetByProperty.set(raw.property_id, mSet);

        if (roleObj.code === "HOTEL_OWNER") {
          const prof = profileByAuthId.get(raw.user_id);
          const ownerList = ownersByProperty.get(raw.property_id) || [];
          if (!ownerList.some((o) => o.user_id === raw.user_id)) {
            ownerList.push({
              user_id: raw.user_id,
              full_name: prof?.full_name || "Hotel Owner",
              email: prof?.email || raw.user_id,
            });
          }
          ownersByProperty.set(raw.property_id, ownerList);
        }
      }
    }

    const properties: PlatformPropertySummary[] = (
      (propRes.data || []) as Array<{
        id: string;
        organization_id: string;
        name: string;
        slug: string;
        property_code: string | null;
        city: string;
        state: string;
        country: string;
        currency: string;
        status: string;
        created_at: string;
      }>
    ).map((p) => ({
      ...p,
      organization_name: orgMap.get(p.organization_id)?.name || "Organization",
      owners: ownersByProperty.get(p.id) || [],
      member_count: memberSetByProperty.get(p.id)?.size || 0,
    }));

    const users: PlatformUserSummary[] = Array.from(profileByAuthId.values()).map((p) => {
      const mems = membershipsByUser.get(p.auth_user_id) || [];
      const hasSuperRole = mems.some(
        (m) => m.status === "active" && m.role_code === "SUPER_ADMIN"
      );
      return {
        user_id: p.auth_user_id,
        profile_id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone: p.phone,
        status: p.status,
        is_platform_admin: Boolean(p.is_platform_admin) || hasSuperRole,
        created_at: p.created_at,
        memberships: mems,
      };
    });

    return {
      success: true,
      organizations: Array.from(orgMap.values()),
      properties,
      users,
      roles: (roleRes.data || []) as PlatformRoleOption[],
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load platform admin overview.",
    };
  }
}

export async function createHotelWithOwnerAction(): Promise<{
  success: boolean;
  propertyId?: string;
  ownerEmail?: string;
  ownerPassword?: string;
  createdNewOwner?: boolean;
  error?: string;
}> {
  return {
    success: false,
    error: "Creating new hotel properties from the application is disabled.",
  };
}

export async function createPlatformAccountAction(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  roleCode: string;
  propertyId?: string;
}): Promise<{
  success: boolean;
  userId?: string;
  email?: string;
  passwordUsed?: string;
  createdNew?: boolean;
  error?: string;
}> {
  try {
    const auth = await verifySuperAdmin();
    if ("error" in auth) {
      return { success: false, error: auth.error };
    }

    const { adminSupabase, userId: superAdminUserId } = auth;
    const roleCode = input.roleCode.trim().toUpperCase();

    if (!input.fullName.trim() || !input.email.trim()) {
      return { success: false, error: "Full name and email are required." };
    }

    if (roleCode !== "SUPER_ADMIN" && !input.propertyId) {
      return {
        success: false,
        error: "Please select a hotel property for this role.",
      };
    }

    const { data: roleRow } = await adminSupabase
      .from("roles")
      .select("id, code")
      .eq("code", roleCode)
      .maybeSingle();

    if (!roleRow) {
      return { success: false, error: `Invalid role: ${roleCode}` };
    }

    const isSuperRole = roleCode === "SUPER_ADMIN";
    const provisioned = await ensureAuthUserAndProfile(adminSupabase, {
      email: input.email,
      fullName: input.fullName,
      password: input.password,
      phone: input.phone,
      isPlatformAdmin: isSuperRole ? true : undefined,
    });

    if (input.propertyId) {
      await adminSupabase.from("property_memberships").upsert(
        {
          property_id: input.propertyId,
          user_id: provisioned.userId,
          role_id: roleRow.id,
          status: "active",
          created_by: superAdminUserId,
        },
        { onConflict: "property_id,user_id,role_id" }
      );

      // Ensure operational staff also appear in property's staff_members roster if non-super-admin
      if (!isSuperRole) {
        const { data: existingStaff } = await adminSupabase
          .from("staff_members")
          .select("id")
          .eq("property_id", input.propertyId)
          .eq("profile_id", provisioned.profileId)
          .maybeSingle();

        if (!existingStaff) {
          const parts = input.fullName.trim().split(/\s+/);
          const firstName = parts[0] || input.fullName.trim();
          const lastName = parts.slice(1).join(" ") || (roleCode === "HOTEL_OWNER" ? "Owner" : "Staff");
          await adminSupabase.from("staff_members").insert({
            property_id: input.propertyId,
            profile_id: provisioned.profileId,
            employee_code: `EMP-${Math.floor(100 + Math.random() * 900)}`,
            first_name: firstName,
            last_name: lastName,
            display_name: input.fullName.trim(),
            email: input.email.trim().toLowerCase(),
            phone: input.phone?.trim() || null,
            designation: roleCode === "HOTEL_OWNER" ? "Hotel Owner" : roleCode.replace(/_/g, " "),
            employment_type: "FULL_TIME",
            employment_status: "ACTIVE",
            is_active: true,
            created_by: superAdminUserId,
          });
        }
      }
    }

    revalidatePath("/admin");
    revalidatePath("/staff");
    return {
      success: true,
      userId: provisioned.userId,
      email: input.email.trim().toLowerCase(),
      passwordUsed: provisioned.passwordUsed,
      createdNew: provisioned.createdNew,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create account.",
    };
  }
}

export async function assignUserPropertyRoleAction(input: {
  userId: string;
  propertyId: string;
  roleCode: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await verifySuperAdmin();
    if ("error" in auth) {
      return { success: false, error: auth.error };
    }

    const { adminSupabase, userId: superAdminUserId } = auth;
    const roleCode = input.roleCode.trim().toUpperCase();

    const { data: roleRow } = await adminSupabase
      .from("roles")
      .select("id, code")
      .eq("code", roleCode)
      .maybeSingle();

    if (!roleRow) {
      return { success: false, error: "Selected role not found." };
    }

    if (roleCode === "SUPER_ADMIN") {
      await adminSupabase
        .from("profiles")
        .update({ is_platform_admin: true, updated_at: new Date().toISOString() })
        .eq("auth_user_id", input.userId);
    }

    const { error } = await adminSupabase.from("property_memberships").upsert(
      {
        property_id: input.propertyId,
        user_id: input.userId,
        role_id: roleRow.id,
        status: "active",
        created_by: superAdminUserId,
      },
      { onConflict: "property_id,user_id,role_id" }
    );

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/admin");
    revalidatePath("/staff");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to assign role.",
    };
  }
}

export async function resetPlatformUserPasswordAction(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await verifySuperAdmin();
    if ("error" in auth) {
      return { success: false, error: auth.error };
    }

    if (!newPassword || newPassword.trim().length < 6) {
      return { success: false, error: "Password must be at least 6 characters." };
    }

    const { error } = await auth.adminSupabase.auth.admin.updateUserById(userId, {
      password: newPassword.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reset user password.",
    };
  }
}
