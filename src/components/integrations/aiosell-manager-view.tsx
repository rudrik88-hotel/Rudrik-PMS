"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Zap,
  ArrowUpDown,
  BedDouble,
  DollarSign,
  Plus,
  Trash2,
  Pencil,
  PlugZap,
  ShieldCheck,
} from "lucide-react";
import {
  getAiosellConfigAction,
  saveAiosellConfigAction,
  getAiosellRoomMappingsAction,
  saveAiosellRoomMappingAction,
  deleteAiosellRoomMappingAction,
  getPropertyRoomTypesForMappingAction,
  getAiosellRecentEventsAction,
  getAiosellAvailabilityPreviewAction,
  testAiosellConnectionAction,
  triggerAiosellInventoryPushAction,
  triggerAiosellRatesPushAction,
  simulateAiosellWebhookAction,
  type AiosellConfigData,
  type AiosellRoomMappingData,
  type PropertyRoomTypeOption,
} from "@/lib/integrations/aiosell/actions";
import type { MappedRoomAvailabilitySummary } from "@/lib/integrations/aiosell/sync";
import type { AiosellPropertyDetailsResponse } from "@/lib/integrations/aiosell/types";

interface Props {
  propertyId: string;
  propertyName: string;
}

function getDefaultDateRange(): { startDate: string; endDate: string } {
  const start = new Date();
  const end = new Date(Date.now() + 7 * 86400000);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export function AiosellManagerView({ propertyId, propertyName }: Props) {
  const { success: toastSuccess, error: toastError } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [pushingInv, setPushingInv] = useState(false);
  const [pushingRates, setPushingRates] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);

  const [config, setConfig] = useState<AiosellConfigData>({
    propertyId,
    hotelCode: "",
    partnerId: "sample-pms",
    apiUsername: "aiosell",
    apiPassword: "",
    hasApiPassword: false,
    webhookSecret: "",
    hasWebhookSecret: false,
    isActive: false,
    autoAssignRoom: true,
  });

  const [mappings, setMappings] = useState<AiosellRoomMappingData[]>([]);
  const [roomTypes, setRoomTypes] = useState<PropertyRoomTypeOption[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [availabilityPreview, setAvailabilityPreview] = useState<MappedRoomAvailabilitySummary[]>([]);
  const [remoteDetails, setRemoteDetails] = useState<AiosellPropertyDetailsResponse | null>(null);

  // Sync window state
  const defaultDates = getDefaultDateRange();
  const [syncStartDate, setSyncStartDate] = useState(defaultDates.startDate);
  const [syncEndDate, setSyncEndDate] = useState(defaultDates.endDate);

  // Mapping editor form state
  const [editingMappingId, setEditingMappingId] = useState<string | undefined>(undefined);
  const [mapRoomTypeId, setMapRoomTypeId] = useState("");
  const [mapAiosellRoomCode, setMapAiosellRoomCode] = useState("");
  const [mapAiosellRoomName, setMapAiosellRoomName] = useState("");
  const [mapRateplanCode, setMapRateplanCode] = useState("default");
  const [mapIsActive, setMapIsActive] = useState(true);
  const [savingMapping, setSavingMapping] = useState(false);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/integrations/aiosell/webhook`
      : "https://your-domain.com/api/integrations/aiosell/webhook";

  const loadData = useCallback(async (showSpinner = true) => {
    if (!propertyId) {
      setLoading(false);
      return;
    }

    if (showSpinner) setLoading(true);
    try {
      const [cfgRes, mapRes, rtRes, evRes, previewRes] = await Promise.all([
        getAiosellConfigAction(propertyId),
        getAiosellRoomMappingsAction(propertyId),
        getPropertyRoomTypesForMappingAction(propertyId),
        getAiosellRecentEventsAction(propertyId),
        getAiosellAvailabilityPreviewAction(propertyId, syncStartDate, syncEndDate),
      ]);

      if (cfgRes.success && cfgRes.data) {
        setIsConfigured(Boolean(cfgRes.isConfigured));
        setConfig({
          ...cfgRes.data,
          apiPassword: "",
          webhookSecret: "",
        });
      }
      if (mapRes.success && mapRes.data) {
        setMappings(mapRes.data);
      }
      if (rtRes.success && rtRes.data) {
        setRoomTypes(rtRes.data);
        setMapRoomTypeId((prev) => prev || rtRes.data?.[0]?.id || "");
      }
      if (evRes.success && evRes.data) {
        setEvents(evRes.data);
      }
      if (previewRes.success && previewRes.summary) {
        setAvailabilityPreview(previewRes.summary);
      }
    } catch (err) {
      console.error("Failed loading Aiosell dashboard", err);
    } finally {
      setLoading(false);
    }
  }, [propertyId, syncStartDate, syncEndDate]);

  useEffect(() => {
    let active = true;
    if (!propertyId) return;
    Promise.all([
      getAiosellConfigAction(propertyId),
      getAiosellRoomMappingsAction(propertyId),
      getPropertyRoomTypesForMappingAction(propertyId),
      getAiosellRecentEventsAction(propertyId),
      getAiosellAvailabilityPreviewAction(propertyId, syncStartDate, syncEndDate),
    ])
      .then(([cfgRes, mapRes, rtRes, evRes, previewRes]) => {
        if (!active) return;
        if (cfgRes.success && cfgRes.data) {
          setIsConfigured(Boolean(cfgRes.isConfigured));
          setConfig({
            ...cfgRes.data,
            apiPassword: "",
            webhookSecret: "",
          });
        }
        if (mapRes.success && mapRes.data) {
          setMappings(mapRes.data);
        }
        if (rtRes.success && rtRes.data) {
          setRoomTypes(rtRes.data);
          setMapRoomTypeId((prev) => prev || rtRes.data?.[0]?.id || "");
        }
        if (evRes.success && evRes.data) {
          setEvents(evRes.data);
        }
        if (previewRes.success && previewRes.summary) {
          setAvailabilityPreview(previewRes.summary);
        }
      })
      .catch((err) => console.error("Failed loading Aiosell dashboard", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId, syncStartDate, syncEndDate]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) {
      toastError("No active property selected.");
      return;
    }
    setSaving(true);
    const res = await saveAiosellConfigAction(config);
    setSaving(false);
    if (res.success) {
      toastSuccess("Aiosell Credentials Saved", `Channel Manager config updated for ${propertyName}.`);
      await loadData();
    } else {
      toastError("Failed to Save Credentials", res.error || "Unknown error");
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    const res = await testAiosellConnectionAction(propertyId);
    setTestingConn(false);
    if (res.success && res.data) {
      setRemoteDetails(res.data);
      toastSuccess(
        "Aiosell API Connected",
        `Discovered ${res.data.rooms?.length || 0} room code(s) for ${res.data.hotel_name || config.hotelCode}.`
      );
    } else {
      toastError("Connection Check Failed", res.error || "Check Hotel Code, Partner ID, and Aiosell API credentials.");
    }
  };

  const resetMappingForm = () => {
    setEditingMappingId(undefined);
    setMapRoomTypeId(roomTypes[0]?.id || "");
    setMapAiosellRoomCode("");
    setMapAiosellRoomName("");
    setMapRateplanCode("default");
    setMapIsActive(true);
  };

  const handleSaveMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;
    setSavingMapping(true);
    const res = await saveAiosellRoomMappingAction({
      id: editingMappingId,
      propertyId,
      roomTypeId: mapRoomTypeId,
      aiosellRoomCode: mapAiosellRoomCode,
      aiosellRoomName: mapAiosellRoomName || mapAiosellRoomCode,
      aiosellRateplanCode: mapRateplanCode || "default",
      aiosellRateplanName: mapRateplanCode || "default",
      isActive: mapIsActive,
    });
    setSavingMapping(false);

    if (res.success) {
      toastSuccess("Room Mapping Saved", `Mapped Aiosell code ${mapAiosellRoomCode} (${mapRateplanCode || "default"}).`);
      resetMappingForm();
      await loadData();
    } else {
      toastError("Mapping Error", res.error || "Could not save room mapping.");
    }
  };

  const handleEditMapping = (m: AiosellRoomMappingData) => {
    setEditingMappingId(m.id);
    setMapRoomTypeId(m.roomTypeId);
    setMapAiosellRoomCode(m.aiosellRoomCode);
    setMapAiosellRoomName(m.aiosellRoomName || m.aiosellRoomCode);
    setMapRateplanCode(m.aiosellRateplanCode || "default");
    setMapIsActive(m.isActive);
  };

  const handleDeleteMapping = async (mappingId?: string) => {
    if (!mappingId) return;
    const res = await deleteAiosellRoomMappingAction(propertyId, mappingId);
    if (res.success) {
      toastSuccess("Mapping Removed", "Room code mapping deleted.");
      if (editingMappingId === mappingId) resetMappingForm();
      await loadData();
    } else {
      toastError("Delete Failed", res.error || "Failed to delete mapping.");
    }
  };

  const handleRefreshPreview = async () => {
    const res = await getAiosellAvailabilityPreviewAction(propertyId, syncStartDate, syncEndDate);
    if (res.success && res.summary) {
      setAvailabilityPreview(res.summary);
      toastSuccess("Stock Preview Updated", `Computed real room availability across ${res.windowsCount || 1} date window(s).`);
    } else {
      toastError("Preview Failed", res.error || "Check your selected dates.");
    }
  };

  const handlePushInventory = async () => {
    setPushingInv(true);
    const res = await triggerAiosellInventoryPushAction(propertyId, syncStartDate, syncEndDate);
    setPushingInv(false);
    if (res.success) {
      toastSuccess("Inventory Synced", res.message || "Real availability pushed to Aiosell.");
      if (res.summary) setAvailabilityPreview(res.summary);
      await loadData();
    } else {
      toastError("Inventory Push Failed", res.error || "Unable to push inventory to Aiosell.");
    }
  };

  const handlePushRates = async () => {
    setPushingRates(true);
    const res = await triggerAiosellRatesPushAction(propertyId, syncStartDate, syncEndDate);
    setPushingRates(false);
    if (res.success) {
      toastSuccess("Rates Synced", res.message || "Room rates pushed to Aiosell.");
      await loadData();
    } else {
      toastError("Rate Push Failed", res.error || "Unable to push rates to Aiosell.");
    }
  };

  const handleSimulateBooking = async () => {
    setSimulating(true);
    const now = new Date();
    const checkinDate = new Date(now.getTime() + 86400000).toISOString().split("T")[0];
    const checkoutDate = new Date(now.getTime() + 3 * 86400000).toISOString().split("T")[0];
    const firstMapping = mappings.find((m) => m.isActive);

    const samplePayload = {
      action: "book" as const,
      hotelCode: config.hotelCode || "sandbox-pms",
      channel: "Booking.com",
      bookingId: `BDC-${Math.floor(100000 + Math.random() * 900000)}`,
      cmBookingId: `CM-${Math.floor(10000 + Math.random() * 90000)}`,
      bookedOn: now.toISOString(),
      checkin: checkinDate,
      checkout: checkoutDate,
      segment: "OTA",
      specialRequests: "Sandbox OTA test booking — Rudrik Hotel PMS Aiosell pre-flight check.",
      guest: {
        firstName: "Aarav",
        lastName: "Mehta",
        email: `aarav.${Date.now().toString().slice(-4)}@example.com`,
        phone: "+91 98200 11223",
      },
      amount: {
        amountBeforeTax: (firstMapping?.baseRate || 4500) * 2,
        amountAfterTax: Math.round(((firstMapping?.baseRate || 4500) * 2 * 1.12)),
        tax: Math.round((firstMapping?.baseRate || 4500) * 2 * 0.12),
        currency: firstMapping?.currency || "INR",
      },
      rooms: [
        {
          roomCode: firstMapping?.aiosellRoomCode || "executive",
          rateplanCode: firstMapping?.aiosellRateplanCode || "EP",
          occupancy: { adults: 2, children: 0 },
        },
      ],
    };

    const res = await simulateAiosellWebhookAction(samplePayload, propertyId);
    setSimulating(false);

    if (res.success) {
      toastSuccess("Simulated OTA Booking Created", res.message);
      await loadData();
    } else {
      toastError("Simulation Failed", res.error || res.message);
    }
  };

  const copyWebhook = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    }
  };

  const activeMappingCount = mappings.filter((m) => m.isActive).length;
  const readyForLive = isConfigured && config.isActive && activeMappingCount > 0 && config.hotelCode !== "sandbox-pms";

  const statusBadge = !isConfigured ? (
    <Badge className="bg-[#C59B4E]/15 text-[#8D6B26] dark:text-[#E6CA8B] border-[#C59B4E]/30 px-2.5 py-1 text-xs">
      Not Configured Yet
    </Badge>
  ) : !config.isActive ? (
    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 px-2.5 py-1 text-xs">
      Integration Paused
    </Badge>
  ) : config.hotelCode === "sandbox-pms" ? (
    <Badge className="bg-[#C59B4E]/20 text-[#7A1326] dark:text-[#E6CA8B] border-[#C59B4E]/40 px-2.5 py-1 text-xs">
      Sandbox Mode
    </Badge>
  ) : (
    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 px-2.5 py-1 text-xs">
      <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
      Configured ({config.hotelCode})
    </Badge>
  );

  if (!propertyId) {
    return (
      <Card className="p-6 text-center text-sm text-[var(--foreground-muted)]">
        Select an active property from the header switcher to configure Aiosell Channel Manager.
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#881326]/10 via-[#C59B4E]/10 to-transparent p-5 rounded-xl border border-[#881326]/20 dark:border-[#C59B4E]/25">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#881326] to-[#560C18] text-[#F5ECD9] flex items-center justify-center shrink-0 shadow-md border border-[#C59B4E]/30">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-[#F3E7CC]">
                Aiosell Channel Manager Integration
              </h2>
              {statusBadge}
            </div>
            <p className="text-xs text-slate-600 dark:text-[#F3E7CC]/75 mt-1 max-w-2xl">
              Real-time 2-way PMS synchronization for <span className="font-semibold">{propertyName}</span>.
              Auto-ingests OTA bookings (Booking.com, MakeMyTrip, Goibibo, Agoda, Airbnb, Expedia) and pushes
              live sellable room counts whenever reservations or front-desk stays change.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSimulateBooking}
            disabled={simulating || loading}
            className="border-[#881326]/30 text-[#881326] hover:bg-[#881326]/10 dark:border-[#C59B4E]/40 dark:text-[#E6CA8B]"
          >
            <Zap className="h-3.5 w-3.5 mr-1.5" />
            {simulating ? "Simulating..." : "Simulate OTA Booking"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Onboarding Readiness Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-[var(--surface-card)] flex items-center gap-3">
          <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${isConfigured && config.hotelCode ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>
            {isConfigured && config.hotelCode ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--foreground)]">1. Property Credentials</p>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              {isConfigured ? `Hotel Code: ${config.hotelCode}` : "Enter Hotel Code & API credentials"}
            </p>
          </div>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-[var(--surface-card)] flex items-center gap-3">
          <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${activeMappingCount > 0 ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>
            {activeMappingCount > 0 ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--foreground)]">2. Room & Rate Mappings</p>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              {activeMappingCount > 0 ? `${activeMappingCount} active mapping(s)` : "Map PMS rooms to Aiosell codes"}
            </p>
          </div>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-[var(--surface-card)] flex items-center gap-3">
          <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${readyForLive ? "bg-emerald-500/15 text-emerald-600" : "bg-[#C59B4E]/15 text-[#8D6B26] dark:text-[#E6CA8B]"}`}>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--foreground)]">3. Live Two-Way Sync</p>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              {readyForLive ? "Active on booking & checkout" : "Ready once live credentials are set"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Webhook Receiver Info & Sync Controls */}
        <Card className="shadow-sm border border-slate-200 dark:border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4 text-[#881326] dark:text-[#E6CA8B]" />
              Webhook Receiver & Manual Sync
            </CardTitle>
            <CardDescription className="text-xs">
              Share this HTTPS endpoint + Basic Auth credentials with your Aiosell onboarding engineer.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs font-medium text-slate-600 dark:text-[#F3E7CC]/80 mb-1.5 block">
                Inbound Reservation Webhook (POST)
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={webhookUrl}
                  className="font-mono text-xs bg-slate-50 dark:bg-black/30"
                />
                <Button variant="outline" size="sm" onClick={copyWebhook} className="shrink-0">
                  {copiedWebhook ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-1.5 text-[11px] text-slate-600 dark:text-[#F3E7CC]/80">
              <p>
                • Auth Enforced:{" "}
                <span className="font-semibold text-slate-800 dark:text-[#F3E7CC]">
                  HTTP Basic Auth
                </span>{" "}
                (matches property API credentials, webhook secret, or server{" "}
                <code className="font-mono text-[10px]">AIOSELL_WEBHOOK_*</code> env vars)
              </p>
              <p>• Events Handled: <code className="font-mono text-[10px]">book</code>, <code className="font-mono text-[10px]">modify</code>, <code className="font-mono text-[10px]">cancel</code> with idempotency protection</p>
              <p>• Auto-Push: Inventory updates automatically after PMS bookings, cancellations, walk-ins, and checkouts</p>
            </div>

            {/* Date range & sync buttons */}
            <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[11px] text-[var(--foreground-muted)] mb-1 block">Sync From</Label>
                  <Input
                    type="date"
                    value={syncStartDate}
                    onChange={(e) => setSyncStartDate(e.target.value)}
                    className="text-xs h-8"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-[var(--foreground-muted)] mb-1 block">Sync To</Label>
                  <Input
                    type="date"
                    value={syncEndDate}
                    onChange={(e) => setSyncEndDate(e.target.value)}
                    className="text-xs h-8"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={handlePushInventory}
                  disabled={pushingInv || activeMappingCount === 0}
                  className="flex-1 bg-[#881326] hover:bg-[#6E0E1E] text-white"
                >
                  <BedDouble className="h-3.5 w-3.5 mr-1.5" />
                  {pushingInv ? "Syncing Stock..." : "Push Live Inventory"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePushRates}
                  disabled={pushingRates || activeMappingCount === 0}
                  className="flex-1"
                >
                  <DollarSign className="h-3.5 w-3.5 mr-1.5" />
                  {pushingRates ? "Syncing Rates..." : "Push Room Rates"}
                </Button>
                <Button size="sm" variant="ghost" onClick={handleRefreshPreview} disabled={loading}>
                  Preview Stock
                </Button>
              </div>

              {(config.lastInventoryPushAt || config.lastRatesPushAt) && (
                <p className="text-[11px] text-[var(--foreground-muted)]">
                  Last inventory sync:{" "}
                  {config.lastInventoryPushAt
                    ? new Date(config.lastInventoryPushAt).toLocaleString()
                    : "Never"}{" "}
                  · Last rate sync:{" "}
                  {config.lastRatesPushAt
                    ? new Date(config.lastRatesPushAt).toLocaleString()
                    : "Never"}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Hotel Credentials Form */}
        <Card className="shadow-sm border border-slate-200 dark:border-white/10">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">Hotel Channel Credentials</CardTitle>
                <CardDescription className="text-xs">
                  Credentials provided by Aiosell for <span className="font-semibold">{propertyName}</span>
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleTestConnection}
                disabled={testingConn || !config.hotelCode}
              >
                <PlugZap className="h-3.5 w-3.5 mr-1.5" />
                {testingConn ? "Checking..." : "Test Connection"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveConfig} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Aiosell Hotel Code *</Label>
                  <Input
                    value={config.hotelCode}
                    onChange={(e) => setConfig({ ...config, hotelCode: e.target.value })}
                    placeholder="e.g. RUDRIK_GOA"
                    className="mt-1 font-mono text-xs"
                    required
                  />
                </div>
                <div>
                  <Label className="text-xs">Partner ID *</Label>
                  <Input
                    value={config.partnerId}
                    onChange={(e) => setConfig({ ...config, partnerId: e.target.value })}
                    placeholder="e.g. rudrik-pms"
                    className="mt-1 font-mono text-xs"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">API Username</Label>
                  <Input
                    value={config.apiUsername}
                    onChange={(e) => setConfig({ ...config, apiUsername: e.target.value })}
                    placeholder="aiosell"
                    className="mt-1 font-mono text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">
                    API Password {config.hasApiPassword ? "(saved)" : ""}
                  </Label>
                  <Input
                    type="password"
                    value={config.apiPassword || ""}
                    onChange={(e) => setConfig({ ...config, apiPassword: e.target.value })}
                    placeholder={config.hasApiPassword ? "•••••••• (leave blank to keep)" : "Enter API password"}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs">
                  Inbound Webhook Secret / Token {config.hasWebhookSecret ? "(saved)" : "(Optional)"}
                </Label>
                <Input
                  type="password"
                  value={config.webhookSecret || ""}
                  onChange={(e) => setConfig({ ...config, webhookSecret: e.target.value })}
                  placeholder={config.hasWebhookSecret ? "•••••••• (leave blank to keep)" : "Optional extra Basic Auth password for webhooks"}
                  className="mt-1 font-mono text-xs"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={config.isActive}
                    onCheckedChange={(checked) => setConfig({ ...config, isActive: checked })}
                  />
                  <span className="text-xs font-medium text-[var(--foreground)]">
                    Integration Active (2-Way Sync)
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={config.autoAssignRoom}
                    onCheckedChange={(checked) => setConfig({ ...config, autoAssignRoom: checked })}
                  />
                  <span className="text-xs font-medium text-[var(--foreground)]">
                    Auto-Assign Rooms on OTA Arrival
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="bg-[#881326] hover:bg-[#6E0E1E] text-white"
                >
                  {saving ? "Saving..." : "Save Channel Credentials"}
                </Button>
              </div>
            </form>

            {remoteDetails && remoteDetails.rooms && remoteDetails.rooms.length > 0 && (
              <div className="mt-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Discovered from Aiosell ({remoteDetails.hotel_name}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {remoteDetails.rooms.map((rm) => (
                    <button
                      key={rm.room_id}
                      type="button"
                      onClick={() => {
                        setMapAiosellRoomCode(rm.room_id);
                        setMapAiosellRoomName(rm.room_name || rm.room_id);
                        setMapRateplanCode(rm.rateplans?.[0]?.rateplan_id || "default");
                      }}
                      className="text-[11px] px-2 py-1 rounded-md bg-white/80 dark:bg-black/30 border border-emerald-500/30 hover:border-[#881326] font-mono transition"
                      title="Click to pre-fill mapping form"
                    >
                      {rm.room_id} ({rm.room_name})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Card 3: OTA Room & Rate Plan Mappings + Computed Live Stock */}
      <Card className="shadow-sm border border-slate-200 dark:border-white/10">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold">OTA Room & Rate Plan Mappings</CardTitle>
              <CardDescription className="text-xs">
                Map each Rudrik Hotel PMS room category to its exact Aiosell <code className="font-mono">roomCode</code> and{" "}
                <code className="font-mono">rateplanCode</code>.
              </CardDescription>
            </div>
            {editingMappingId && (
              <Button size="sm" variant="ghost" onClick={resetMappingForm}>
                Cancel Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Add / Edit Mapping Form */}
          <form
            onSubmit={handleSaveMapping}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 items-end"
          >
            <div className="md:col-span-4">
              <Label className="text-[11px] font-medium">PMS Room Type *</Label>
              <select
                value={mapRoomTypeId}
                onChange={(e) => setMapRoomTypeId(e.target.value)}
                required
                className="mt-1 w-full h-9 rounded-md border border-[var(--border)] bg-[var(--surface-card)] px-2.5 text-xs text-[var(--foreground)] focus:outline-hidden focus:ring-2 focus:ring-[#881326]/40"
              >
                {roomTypes.length === 0 ? (
                  <option value="">No active room types</option>
                ) : (
                  roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name} ({rt.currency} {rt.baseRate.toLocaleString()})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="md:col-span-3">
              <Label className="text-[11px] font-medium">Aiosell Room Code *</Label>
              <Input
                value={mapAiosellRoomCode}
                onChange={(e) => setMapAiosellRoomCode(e.target.value)}
                placeholder="e.g. DELUXE"
                className="mt-1 h-9 font-mono text-xs"
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-[11px] font-medium">Rate Plan Code *</Label>
              <Input
                value={mapRateplanCode}
                onChange={(e) => setMapRateplanCode(e.target.value)}
                placeholder="e.g. EP or default"
                className="mt-1 h-9 font-mono text-xs"
                required
              />
            </div>
            <div className="md:col-span-1 flex items-center gap-2 h-9">
              <Switch checked={mapIsActive} onCheckedChange={setMapIsActive} />
              <span className="text-[11px]">Active</span>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={savingMapping || roomTypes.length === 0}
                className="w-full h-9 bg-[#881326] hover:bg-[#6E0E1E] text-white"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                {editingMappingId ? "Update" : "Add Mapping"}
              </Button>
            </div>
          </form>

          {/* Mappings Ledger Table */}
          {mappings.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
              <p className="text-xs font-medium text-slate-600 dark:text-[#F3E7CC]/80">
                No room mappings added yet.
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Use the form above to connect your PMS room categories with Aiosell room codes.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ledger-table w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th>PMS Room Type</th>
                    <th>Base Rate</th>
                    <th>Aiosell Room Code</th>
                    <th>Rate Plan Code</th>
                    <th>Live Stock ({syncStartDate})</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {mappings.map((m) => {
                    const stockInfo = availabilityPreview.find(
                      (s) => s.aiosellRoomCode === m.aiosellRoomCode
                    );
                    return (
                      <tr key={m.id || `${m.aiosellRoomCode}-${m.aiosellRateplanCode}`}>
                        <td className="font-semibold text-xs">{m.roomTypeName || "Room Type"}</td>
                        <td className="text-xs font-mono">
                          {m.currency || "INR"} {(m.baseRate || 0).toLocaleString()}
                        </td>
                        <td>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10">
                            {m.aiosellRoomCode}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#C59B4E]/15 text-[#8D6B26] dark:text-[#E6CA8B]">
                            {m.aiosellRateplanCode}
                          </span>
                        </td>
                        <td className="text-xs">
                          {stockInfo ? (
                            <span className="font-semibold">
                              {stockInfo.minAvailable === stockInfo.maxAvailable
                                ? `${stockInfo.minAvailable}`
                                : `${stockInfo.minAvailable}–${stockInfo.maxAvailable}`}{" "}
                              / {stockInfo.sellableTotal} sellable
                            </span>
                          ) : (
                            <span className="text-[var(--foreground-muted)]">—</span>
                          )}
                        </td>
                        <td>
                          <Badge
                            className={
                              m.isActive
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0 text-[10px]"
                                : "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-0 text-[10px]"
                            }
                          >
                            {m.isActive ? "Active" : "Paused"}
                          </Badge>
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0"
                              onClick={() => handleEditMapping(m)}
                              title="Edit mapping"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-rose-600 hover:text-rose-700"
                              onClick={() => handleDeleteMapping(m.id)}
                              title="Delete mapping"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 4: Recent Webhook Events Audit Log */}
      <Card className="shadow-sm border border-slate-200 dark:border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Channel Manager Webhook Events</CardTitle>
          <CardDescription className="text-xs">
            Real-time audit trail of reservations, modifications, and cancellations pushed from Aiosell.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <div className="text-center py-8 text-xs text-[var(--foreground-muted)]">
              No webhook events logged for this property yet. Use &quot;Simulate OTA Booking&quot; above to test end-to-end ingestion.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ledger-table w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Channel</th>
                    <th>OTA Ref</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => {
                    const status = String(ev.processing_status || "PENDING");
                    const badgeClass =
                      status === "PROCESSED"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : status === "FAILED"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : status === "DUPLICATE"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-slate-500/15 text-slate-600 dark:text-slate-300";
                    return (
                      <tr key={String(ev.id)}>
                        <td className="text-[11px] font-mono text-[var(--foreground-muted)]">
                          {ev.received_at ? new Date(String(ev.received_at)).toLocaleString() : "—"}
                        </td>
                        <td className="text-xs font-semibold uppercase">{String(ev.action || "—")}</td>
                        <td className="text-xs">{String(ev.channel || "OTA")}</td>
                        <td className="text-xs font-mono">{String(ev.booking_id || "—")}</td>
                        <td>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeClass}`}>
                            {status}
                          </span>
                        </td>
                        <td className="text-[11px] text-[var(--foreground-muted)] max-w-xs truncate">
                          {ev.error_message
                            ? String(ev.error_message)
                            : ev.reservation_id
                            ? `Reservation ${String(ev.reservation_id).slice(0, 8)}...`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
