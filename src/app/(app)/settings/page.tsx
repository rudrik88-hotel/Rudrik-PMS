"use client";

import * as React from "react";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { useAuth } from "@/lib/auth/context";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Globe, Building2, Sliders, Shield } from "lucide-react";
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
  const propertyId = currentProperty?.property_id || "demo-property";
  const propertyName = currentProperty?.property_name || "StayHub Luxury Resort & Spa";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property & System Settings"
        description={`Configure integrations, channel manager, and settings for ${propertyName}.`}
        breadcrumbs={[{ label: "System", href: "/settings" }, { label: "Settings" }]}
      />

      <Tabs defaultValue="channel-manager" className="space-y-6">
        <TabsList className="bg-slate-100 dark:bg-white/5 p-1 border border-slate-200 dark:border-white/10 rounded-xl">
          <TabsTrigger value="channel-manager" className="flex items-center gap-2 text-xs">
            <Globe className="h-3.5 w-3.5" />
            <span>Channel Manager (Aiosell)</span>
          </TabsTrigger>

          <TabsTrigger value="properties" className="flex items-center gap-2 text-xs">
            <Building2 className="h-3.5 w-3.5" />
            <span>Brand Hotels ({properties.length || 3})</span>
          </TabsTrigger>

          <TabsTrigger value="general" className="flex items-center gap-2 text-xs">
            <Sliders className="h-3.5 w-3.5" />
            <span>General Policies</span>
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
                <span>Hotel Chain Portfolio (3 City Properties)</span>
                <Badge variant="outline" className="text-xs">Same Brand</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(properties.length > 0 ? properties : [
                  { property_name: "Grand Azure Luxury Resort & Spa", city: "Goa", role_name: "Hotel Owner", currency: "INR" },
                  { property_name: "Urban Azure Boutique Hotel", city: "Mumbai", role_name: "Hotel Owner", currency: "INR" },
                  { property_name: "Royal Azure Heritage Hotel", city: "Jaipur", role_name: "Hotel Owner", currency: "INR" },
                ]).map((p, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Property #{idx + 1}
                      </span>
                      <Badge variant="outline" className="text-[9.5px]">Active</Badge>
                    </div>
                    <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">{p.property_name}</h3>
                    <p className="text-xs text-slate-500">{p.city} · Currency: {p.currency || "INR"}</p>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Aiosell: {idx === 0 ? "Connected" : "Ready"}</span>
                      <span className="font-medium text-indigo-600 dark:text-indigo-400">Manage</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: General Policies */}
        <TabsContent value="general" className="space-y-6">
          <Card className="shadow-sm border border-slate-200 dark:border-white/10">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-indigo-600" />
                Hotel Operations & Check-in Policies
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Standard Check-In Time</p>
                  <p className="text-slate-500">14:00 (2:00 PM)</p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Standard Check-Out Time</p>
                  <p className="text-slate-500">11:00 (11:00 AM)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
