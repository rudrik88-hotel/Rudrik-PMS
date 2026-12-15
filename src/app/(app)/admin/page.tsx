"use client";

import * as React from "react";
import {
  Building2,
  ShieldAlert,
  UserPlus,
  Plus,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Crown,
  Users,
  Eye,
  EyeOff,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { AccessRestricted } from "@/components/auth/access-restricted";
import { SessionRecoveryCard } from "@/components/auth/workspace-state-guard";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  getPlatformAdminOverviewAction,
  createHotelWithOwnerAction,
  createPlatformAccountAction,
  assignUserPropertyRoleAction,
  resetPlatformUserPasswordAction,
  type PlatformOrgSummary,
  type PlatformPropertySummary,
  type PlatformUserSummary,
  type PlatformRoleOption,
} from "@/lib/admin/actions";

interface CredentialReceipt {
  label: string;
  email: string;
  password: string;
}

export default function PlatformAdminPage() {
  const { loading: authLoading, user, authError, currentRole, isPlatformAdmin } = useAuth();

  if (authLoading) {
    return <LoadingState message="Verifying Platform Super Administrator access..." />;
  }

  if (!user || authError) {
    return <SessionRecoveryCard />;
  }

  if (!isPlatformAdmin && currentRole !== "SUPER_ADMIN") {
    return (
      <AccessRestricted
        moduleName="Platform Super Admin Console"
        description="Only a Platform Super Administrator can create new hotel properties, owner accounts, and platform-level profiles."
      />
    );
  }

  return <PlatformAdminConsole />;
}

function PlatformAdminConsole() {
  const { refreshAuth } = useAuth();
  const { success, error: toastError } = useToast();

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [organizations, setOrganizations] = React.useState<PlatformOrgSummary[]>([]);
  const [properties, setProperties] = React.useState<PlatformPropertySummary[]>([]);
  const [users, setUsers] = React.useState<PlatformUserSummary[]>([]);
  const [roles, setRoles] = React.useState<PlatformRoleOption[]>([]);
  const [showAllProps, setShowAllProps] = React.useState(false);

  const [receipt, setReceipt] = React.useState<CredentialReceipt | null>(null);
  const [copiedReceipt, setCopiedReceipt] = React.useState(false);

  // Create Hotel + Owner Modal
  const [hotelModalOpen, setHotelModalOpen] = React.useState(false);
  const [hotelSaving, setHotelSaving] = React.useState(false);
  const [orgMode, setOrgMode] = React.useState<"new" | "existing">("new");
  const [selectedOrgId, setSelectedOrgId] = React.useState("");
  const [orgName, setOrgName] = React.useState("");
  const [hotelName, setHotelName] = React.useState("");
  const [hotelCode, setHotelCode] = React.useState("PROP-1");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [city, setCity] = React.useState("Kolkata");
  const [stateName, setStateName] = React.useState("West Bengal");
  const [postalCode, setPostalCode] = React.useState("700001");
  const [ownerFullName, setOwnerFullName] = React.useState("");
  const [ownerEmail, setOwnerEmail] = React.useState("");
  const [ownerPhone, setOwnerPhone] = React.useState("");
  const [ownerPassword, setOwnerPassword] = React.useState("");
  const [showOwnerPass, setShowOwnerPass] = React.useState(false);

  // Create Owner / Role Profile Modal
  const [accountModalOpen, setAccountModalOpen] = React.useState(false);
  const [accountSaving, setAccountSaving] = React.useState(false);
  const [acctName, setAcctName] = React.useState("");
  const [acctEmail, setAcctEmail] = React.useState("");
  const [acctPhone, setAcctPhone] = React.useState("");
  const [acctPassword, setAcctPassword] = React.useState("");
  const [showAcctPass, setShowAcctPass] = React.useState(false);
  const [acctRoleCode, setAcctRoleCode] = React.useState("HOTEL_OWNER");
  const [acctPropertyId, setAcctPropertyId] = React.useState("");

  // Assign Role Modal
  const [assignModalUser, setAssignModalUser] = React.useState<PlatformUserSummary | null>(null);
  const [assignPropId, setAssignPropId] = React.useState("");
  const [assignRoleCode, setAssignRoleCode] = React.useState("HOTEL_OWNER");
  const [assignSaving, setAssignSaving] = React.useState(false);

  // Reset Password Modal
  const [resetUser, setResetUser] = React.useState<PlatformUserSummary | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [resetSaving, setResetSaving] = React.useState(false);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getPlatformAdminOverviewAction();
    setLoading(false);
    if (!res.success) {
      setError(res.error || "Failed to load platform overview.");
      return;
    }
    setOrganizations(res.organizations || []);
    setProperties(res.properties || []);
    setUsers(res.users || []);
    setRoles(res.roles || []);

    const nonTestProp = (res.properties || []).find(
      (p) => !/stayhub|property [ab]/i.test(p.name)
    );
    if (!acctPropertyId && (nonTestProp || res.properties?.[0])) {
      setAcctPropertyId((nonTestProp || res.properties![0]).id);
    }
    if (!assignPropId && (nonTestProp || res.properties?.[0])) {
      setAssignPropId((nonTestProp || res.properties![0]).id);
    }
  }, [acctPropertyId, assignPropId]);

  React.useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const visibleProperties = React.useMemo(() => {
    if (showAllProps) return properties;
    const filtered = properties.filter((p) => !/stayhub|property [ab]/i.test(p.name));
    return filtered.length > 0 ? filtered : properties;
  }, [properties, showAllProps]);

  const visibleUsers = React.useMemo(() => {
    if (showAllProps) return users;
    return users.filter(
      (u) => !/(test|example\.com|qr_|srv-|@prop-[ab]\.com)/i.test(u.email)
    );
  }, [users, showAllProps]);

  const handleCopyReceipt = () => {
    if (!receipt) return;
    const text = `${receipt.label}\nPortal: ${window.location.origin}/login\nEmail: ${receipt.email}\nPassword: ${receipt.password}`;
    void navigator.clipboard.writeText(text);
    setCopiedReceipt(true);
    setTimeout(() => setCopiedReceipt(false), 2500);
  };

  const handleCreateHotel = async (e: React.FormEvent) => {
    e.preventDefault();
    setHotelSaving(true);
    const res = await createHotelWithOwnerAction({
      organizationId: orgMode === "existing" ? selectedOrgId : undefined,
      organizationName: orgName,
      hotelName,
      hotelCode,
      addressLine1,
      city,
      state: stateName,
      postalCode,
      ownerFullName,
      ownerEmail,
      ownerPhone,
      ownerPassword,
    });
    setHotelSaving(false);
    if (!res.success) {
      toastError("Failed to Create Hotel", res.error || "Could not provision hotel.");
      return;
    }

    success("Hotel Provisioned", `${hotelName} and owner ${ownerEmail} created successfully.`);
    if (res.ownerEmail && res.ownerPassword) {
      setReceipt({
        label: `New Hotel Owner — ${hotelName}`,
        email: res.ownerEmail,
        password: res.ownerPassword,
      });
    }
    setHotelModalOpen(false);
    setHotelName("");
    setOrgName("");
    setAddressLine1("");
    setOwnerFullName("");
    setOwnerEmail("");
    setOwnerPhone("");
    setOwnerPassword("");
    await refreshAuth(true);
    await loadOverview();
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountSaving(true);
    const res = await createPlatformAccountAction({
      fullName: acctName,
      email: acctEmail,
      phone: acctPhone,
      password: acctPassword,
      roleCode: acctRoleCode,
      propertyId: acctPropertyId || undefined,
    });
    setAccountSaving(false);
    if (!res.success) {
      toastError("Provisioning Failed", res.error || "Could not create user profile.");
      return;
    }

    success("Profile Provisioned", `${acctName} (${acctRoleCode}) is ready.`);
    if (res.email && res.passwordUsed) {
      setReceipt({
        label: `New ${acctRoleCode} Account — ${acctName}`,
        email: res.email,
        password: res.passwordUsed,
      });
    }
    setAccountModalOpen(false);
    setAcctName("");
    setAcctEmail("");
    setAcctPhone("");
    setAcctPassword("");
    await loadOverview();
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalUser || !assignPropId) return;
    setAssignSaving(true);
    const res = await assignUserPropertyRoleAction({
      userId: assignModalUser.user_id,
      propertyId: assignPropId,
      roleCode: assignRoleCode,
    });
    setAssignSaving(false);
    if (!res.success) {
      toastError("Assignment Failed", res.error || "Could not assign role.");
      return;
    }
    success("Role Assigned", `${assignModalUser.full_name} granted ${assignRoleCode}.`);
    setAssignModalUser(null);
    await loadOverview();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    setResetSaving(true);
    const res = await resetPlatformUserPasswordAction(resetUser.user_id, newPassword);
    setResetSaving(false);
    if (!res.success) {
      toastError("Password Reset Failed", res.error || "Could not reset password.");
      return;
    }
    success("Password Updated", `Credentials updated for ${resetUser.email}.`);
    setReceipt({
      label: `Updated Credentials — ${resetUser.full_name}`,
      email: resetUser.email,
      password: newPassword.trim(),
    });
    setResetUser(null);
    setNewPassword("");
  };

  if (loading && properties.length === 0) {
    return <LoadingState message="Loading Platform Super Admin Console..." />;
  }

  if (error && properties.length === 0) {
    return (
      <ErrorState
        title="Platform Console Unavailable"
        description={error}
        onRetry={loadOverview}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Hero Banner */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-7 pt-7 pb-6 border border-white/10 shadow-2xl"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #200B10 55%, #421420 100%)",
          boxShadow: "0 16px 48px rgba(13,24,48,0.22), 0 4px 12px rgba(13,24,48,0.12)",
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-3"
          style={{
            color: "var(--brand-gold)",
            borderColor: "rgba(214,168,90,0.30)",
            background: "rgba(214,168,90,0.10)",
          }}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Platform Super Administrator Console
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight">
              Hotels, Owners &amp; Platform Profiles
            </h1>
            <p className="text-sm text-white/70 mt-1 max-w-2xl">
              Public self-registration is disabled. Use this console to create new hotel properties, provision Hotel Owner accounts, and manage platform roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              onClick={() => setHotelModalOpen(true)}
              className="bg-gradient-to-r from-[#881326] to-[#A4243B] text-white border border-[#E6CA8B]/30 font-bold text-xs"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Create Hotel &amp; Owner
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAccountModalOpen(true)}
              className="bg-white/10 hover:bg-white/15 text-white border-white/20 font-bold text-xs"
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Create Profile / Owner
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadOverview()}
              className="bg-white/5 hover:bg-white/10 text-white border-white/15 text-xs"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Credential Receipt Banner */}
      {receipt && (
        <div className="p-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <p className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4" />
              {receipt.label}
            </p>
            <p className="font-mono text-foreground">
              Email: <span className="font-bold">{receipt.email}</span> &nbsp;|&nbsp; Password:{" "}
              <span className="font-bold">{receipt.password}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handleCopyReceipt}>
              {copiedReceipt ? <Check className="h-3.5 w-3.5 mr-1 text-emerald-500" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
              {copiedReceipt ? "Copied" : "Copy Login"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setReceipt(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <PageHeader
        title="Platform Directory"
        description="Restricted administrative controls across hotels, owners, and role assignments."
        breadcrumbs={[{ label: "Platform Admin" }, { label: "Hotels & Owners" }]}
      />

      <Tabs defaultValue="hotels" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="hotels">
              <Building2 className="h-4 w-4" />
              <span>Hotels ({visibleProperties.length})</span>
            </TabsTrigger>
            <TabsTrigger value="users">
              <Users className="h-4 w-4" />
              <span>Owners &amp; Profiles ({visibleUsers.length})</span>
            </TabsTrigger>
          </TabsList>

          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAllProps}
              onChange={(e) => setShowAllProps(e.target.checked)}
              className="rounded border-border"
            />
            Show historical test records
          </label>
        </div>

        {/* Tab 1: Hotels */}
        <TabsContent value="hotels">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleProperties.map((prop) => (
              <Card key={prop.id} className="border border-border shadow-xs">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {prop.organization_name}
                      </p>
                      <CardTitle className="text-base font-bold mt-0.5">{prop.name}</CardTitle>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {prop.property_code || "PROP"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-muted-foreground">
                    {prop.city}, {prop.state} · {prop.currency} · {prop.member_count} active members
                  </p>
                  <div className="pt-2 border-t border-border space-y-1">
                    <p className="font-semibold text-foreground">Assigned Owners:</p>
                    {prop.owners.length === 0 ? (
                      <p className="text-muted-foreground italic">No owner assigned yet</p>
                    ) : (
                      prop.owners.map((o) => (
                        <div key={o.user_id} className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{o.full_name}</span>
                          <span className="font-mono text-[11px] text-muted-foreground truncate">
                            {o.email}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Tab 2: Owners & Profiles */}
        <TabsContent value="users">
          <Card className="border border-border shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Platform Role</th>
                    <th className="py-3 px-4">Property Assignments</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleUsers.map((u) => (
                    <tr key={u.user_id} className="hover:bg-muted/20">
                      <td className="py-3 px-4">
                        <div className="font-bold text-foreground">{u.full_name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        {u.is_platform_admin ? (
                          <Badge className="bg-rose-600/15 text-rose-500 border-rose-500/30">
                            <Crown className="h-3 w-3 mr-1" />
                            SUPER_ADMIN
                          </Badge>
                        ) : (
                          <Badge variant="outline">Standard Account</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {u.memberships.length === 0 ? (
                          <span className="text-muted-foreground italic">No active property</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {u.memberships
                              .filter((m) => showAllProps || !/stayhub|property [ab]/i.test(m.property_name))
                              .map((m) => (
                                <Badge key={m.id} variant="outline" className="text-[10.5px]">
                                  {m.property_name}: <strong className="ml-1">{m.role_code}</strong>
                                </Badge>
                              ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAssignModalUser(u);
                            setAssignRoleCode("HOTEL_OWNER");
                          }}
                        >
                          Assign Role
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setResetUser(u);
                            setNewPassword("");
                          }}
                        >
                          Reset Password
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal: Create Hotel & Owner */}
      <Modal
        open={hotelModalOpen}
        onClose={() => setHotelModalOpen(false)}
        title="Create New Hotel & Owner Account"
        description="Provision a hotel property and assign its primary Hotel Owner."
        size="lg"
      >
        <form onSubmit={handleCreateHotel} className="space-y-4">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={orgMode === "new" ? "primary" : "outline"}
              onClick={() => setOrgMode("new")}
            >
              New Organization
            </Button>
            {organizations.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant={orgMode === "existing" ? "primary" : "outline"}
                onClick={() => setOrgMode("existing")}
              >
                Existing Organization
              </Button>
            )}
          </div>

          {orgMode === "new" ? (
            <div>
              <Label required>Organization / Group Name</Label>
              <Input
                required
                placeholder="e.g. Rudrik Hospitality Group"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label required>Select Organization</Label>
              <select
                required
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-border bg-card text-xs"
              >
                <option value="">Choose organization...</option>
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label required>Hotel Property Name</Label>
              <Input
                required
                placeholder="e.g. Rudrik Palace Kolkata"
                value={hotelName}
                onChange={(e) => setHotelName(e.target.value)}
              />
            </div>
            <div>
              <Label>Property Code</Label>
              <Input
                placeholder="PROP-1"
                value={hotelCode}
                onChange={(e) => setHotelCode(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <Label required>Street Address</Label>
              <Input
                required
                placeholder="Park Street"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
              />
            </div>
            <div>
              <Label required>City</Label>
              <Input required value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div>
              <Label required>State</Label>
              <Input required value={stateName} onChange={(e) => setStateName(e.target.value)} />
            </div>
            <div>
              <Label required>Postal Code</Label>
              <Input required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
            </div>
          </div>

          <div className="pt-3 border-t border-border space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Primary Hotel Owner Credentials
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label required>Owner Full Name</Label>
                <Input
                  required
                  placeholder="e.g. Rudrik Owner"
                  value={ownerFullName}
                  onChange={(e) => setOwnerFullName(e.target.value)}
                />
              </div>
              <div>
                <Label>Phone (Optional)</Label>
                <Input
                  placeholder="+91 98..."
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                />
              </div>
              <div>
                <Label required>Owner Email</Label>
                <Input
                  type="email"
                  required
                  placeholder="owner@hotel.com"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                />
              </div>
              <div>
                <Label required>Initial Password</Label>
                <div className="relative">
                  <Input
                    type={showOwnerPass ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showOwnerPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setHotelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={hotelSaving}>
              {hotelSaving ? "Provisioning..." : "Create Hotel & Owner"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Create Owner / Profile */}
      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Create Owner, Super Admin, or Role Profile"
        description="Provision an account with explicit role and login password."
        size="md"
      >
        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div>
            <Label required>Full Name</Label>
            <Input
              required
              placeholder="e.g. Owner Two"
              value={acctName}
              onChange={(e) => setAcctName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label required>Email</Label>
              <Input
                type="email"
                required
                placeholder="owner2@rudrikpms.com"
                value={acctEmail}
                onChange={(e) => setAcctEmail(e.target.value)}
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                placeholder="+91..."
                value={acctPhone}
                onChange={(e) => setAcctPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label required>Password</Label>
            <div className="relative">
              <Input
                type={showAcctPass ? "text" : "password"}
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={acctPassword}
                onChange={(e) => setAcctPassword(e.target.value)}
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowAcctPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showAcctPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <Label required>System Role</Label>
            <select
              required
              value={acctRoleCode}
              onChange={(e) => setAcctRoleCode(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-card text-xs font-semibold"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label required={acctRoleCode !== "SUPER_ADMIN"}>
              Target Hotel Property {acctRoleCode === "SUPER_ADMIN" ? "(Optional)" : ""}
            </Label>
            <select
              required={acctRoleCode !== "SUPER_ADMIN"}
              value={acctPropertyId}
              onChange={(e) => setAcctPropertyId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-card text-xs"
            >
              <option value="">Select hotel property...</option>
              {visibleProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.city})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setAccountModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={accountSaving}>
              {accountSaving ? "Creating..." : "Create Account"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Assign Property Role */}
      <Modal
        open={Boolean(assignModalUser)}
        onClose={() => setAssignModalUser(null)}
        title="Assign Property Role"
        description={assignModalUser ? `Grant role access for ${assignModalUser.full_name}` : ""}
        size="sm"
      >
        <form onSubmit={handleAssignRole} className="space-y-4">
          <div>
            <Label required>Property</Label>
            <select
              required
              value={assignPropId}
              onChange={(e) => setAssignPropId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-card text-xs"
            >
              {visibleProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label required>Role</Label>
            <select
              required
              value={assignRoleCode}
              onChange={(e) => setAssignRoleCode(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-card text-xs font-semibold"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignModalUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={assignSaving}>
              {assignSaving ? "Saving..." : "Assign Role"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Reset Password */}
      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        title="Reset Account Password"
        description={resetUser ? `Set a new password for ${resetUser.email}` : ""}
        size="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <Label required>New Password</Label>
            <Input
              type="password"
              required
              minLength={6}
              placeholder="Min 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setResetUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={resetSaving}>
              {resetSaving ? "Updating..." : "Update Password"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
