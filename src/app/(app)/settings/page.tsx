"use client";

import * as React from "react";
import Link from "next/link";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { useAuth } from "@/lib/auth/context";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Globe, Building2, Sliders, Shield, QrCode, ArrowRight } from "lucide-react";
import { AiosellManagerView } from "@/components/integrations/aiosell-manager-view";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function SettingsPage() {
  return (
    <RoutePermissionGuard permission="settings.view" moduleName="Property & System Settings">
      <SettingsContent />
    </RoutePermissionGuard>
  );
}

function SettingsContent() {
  const { currentProperty, properties } = useAuth();
  const propertyId = currentProperty?.property_id || "";
  const propertyName = currentProperty?.property_name || "Rudrik Hotel PMS";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property & System Settings"
        description={`Configure integrations, channel manager, and settings for ${propertyName}.`}
        breadcrumbs={[{ label: "System", href: "/settings" }, { label: "Settings" }]}
      />

      <Tabs defaultValue="channel-manager" className="space-y-6">
        <TabsList>
          <TabsTrigger value="channel-manager">
            <Globe className="h-4 w-4" />
            <span>Channel Manager (Aiosell)</span>
          </TabsTrigger>

          <TabsTrigger value="properties">
            <Building2 className="h-4 w-4" />
            <span>Our Hotels ({properties.length})</span>
          </TabsTrigger>

          <TabsTrigger value="general">
            <Sliders className="h-4 w-4" />
            <span>Check-In &amp; Check-Out Rules</span>
          </TabsTrigger>

          <TabsTrigger value="qr-portal">
            <QrCode className="h-4 w-4" />
            <span>Guest QR Codes</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Channel Manager (Aiosell) */}
        <TabsContent value="channel-manager" className="space-y-6">
          <AiosellManagerView propertyId={propertyId} propertyName={propertyName} />
        </TabsContent>

        {/* Tab 2: Brand Hotels Directory */}
        <TabsContent value="properties" className="space-y-6">
          <Card className="shadow-sm border border-slate-200 dark:border-white/10">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center justify-between">
                <span>Hotel Portfolio ({properties.length} {properties.length === 1 ? "Property" : "Properties"})</span>
                <Badge variant="outline" className="text-xs">Rudrik Hotel PMS</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {properties.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No active properties assigned to your account yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {properties.map((p, idx) => (
                    <div
                      key={p.property_id || idx}
                      className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#881326] dark:text-[#E6CA8B]">
                          Property #{idx + 1}
                        </span>
                        <Badge variant="outline" className="text-[9.5px]">
                          {p.property_id === propertyId ? "Active" : "Configured"}
                        </Badge>
                      </div>
                      <h3 className="font-semibold text-sm text-slate-800 dark:text-[#FAF5F6]">{p.property_name}</h3>
                      <p className="text-xs text-slate-500">{p.city ? `${p.city} · ` : ""}Currency: {p.currency || "INR"}</p>
                      <div className="pt-2 border-t border-slate-200/60 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Channel Manager: Aiosell Ready</span>
                        <span className="font-medium text-[#881326] dark:text-[#E6CA8B]">Manage</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: General Policies */}
        <TabsContent value="general" className="space-y-6">
          <Card className="shadow-sm border border-slate-200 dark:border-white/10">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#881326] dark:text-[#E6CA8B]" />
                Hotel Operations & Check-in Policies
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-slate-600 dark:text-[#F3E7CC]/85">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="font-semibold text-slate-800 dark:text-[#F3E7CC] mb-1">Standard Check-In Time</p>
                  <p className="text-slate-500">14:00 (2:00 PM)</p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="font-semibold text-slate-800 dark:text-[#F3E7CC] mb-1">Standard Check-Out Time</p>
                  <p className="text-slate-500">11:00 (11:00 AM)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Guest QR Portal Shortcuts */}
        <TabsContent value="qr-portal" className="space-y-6">
          <Card className="shadow-sm border border-slate-200 dark:border-white/10">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#881326] dark:text-[#E6CA8B]" />
                Guest QR Codes &amp; Self-Service Portal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--foreground-muted)]">
                Generate printable QR stickers for guest rooms, hotel reception, and restaurant tables so guests can scan for Wi-Fi, food ordering, and housekeeping requests.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Link href="/qr-services" className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] transition flex items-center justify-between">
                  <span className="font-semibold text-sm">All QR Codes Hub</span>
                  <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
                </Link>
                <Link href="/qr-services/rooms" className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] transition flex items-center justify-between">
                  <span className="font-semibold text-sm">Room QR Stickers</span>
                  <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
                </Link>
                <Link href="/qr-services/tables" className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] transition flex items-center justify-between">
                  <span className="font-semibold text-sm">Dining Table QRs</span>
                  <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
                </Link>
                <Link href="/qr-services/dining" className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] transition flex items-center justify-between">
                  <span className="font-semibold text-sm">QR Dining Menu</span>
                  <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
