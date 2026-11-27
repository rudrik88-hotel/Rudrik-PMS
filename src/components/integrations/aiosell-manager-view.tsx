"use client";

import * as React from "react";
import {
  Globe,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Send,
  Sliders,
  Copy,
  Check,
  Building2,
  Calendar,
  Layers,
  Sparkles,
  Zap,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import {
  getAiosellConfigAction,
  saveAiosellConfigAction,
  getAiosellRoomMappingsAction,
  getAiosellRecentEventsAction,
  triggerAiosellInventoryPushAction,
  triggerAiosellRatesPushAction,
  simulateAiosellWebhookAction,
  AiosellConfigData,
  AiosellRoomMappingData,
} from "@/lib/integrations/aiosell/actions";

interface AiosellManagerViewProps {
  propertyId: string;
  propertyName: string;
}

export function AiosellManagerView({ propertyId, propertyName }: AiosellManagerViewProps) {
  const [loading, setLoading] = React.useState(true);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [config, setConfig] = React.useState<AiosellConfigData>({
    propertyId,
    hotelCode: "sandbox-pms",
    partnerId: "sample-pms",
    apiUsername: "aiosell",
    isActive: true,
    autoAssignRoom: true,
  });

  const [mappings, setMappings] = React.useState<AiosellRoomMappingData[]>([]);
  const [events, setEvents] = React.useState<Record<string, unknown>[]>([]);

  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/integrations/aiosell/webhook`
    : "https://your-domain.com/api/integrations/aiosell/webhook";

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const [cfgRes, mapRes, evtRes] = await Promise.all([
        getAiosellConfigAction(propertyId),
        getAiosellRoomMappingsAction(propertyId),
        getAiosellRecentEventsAction(propertyId),
      ]);

      if (cfgRes.data) setConfig(cfgRes.data);
      if (mapRes.data) setMappings(mapRes.data);
      if (evtRes.data) setEvents(evtRes.data);
    } catch (err: unknown) {
      console.error("Failed to load Aiosell manager:", err);
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveConfig = async () => {
    setActionLoading("save");
    setFeedback(null);
    try {
      const res = await saveAiosellConfigAction(config);
      if (res.success) {
        setFeedback({ type: "success", message: "Aiosell credentials saved successfully!" });
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to save configuration." });
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handlePushInventory = async () => {
    setActionLoading("inventory");
    setFeedback(null);
    try {
      const today = new Date().toISOString().split("T")[0];
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
      const res = await triggerAiosellInventoryPushAction(propertyId, today, nextWeek);
      if (res.success) {
        setFeedback({ type: "success", message: res.message || "Inventory successfully pushed to Aiosell!" });
        void loadData();
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to push inventory." });
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handlePushRates = async () => {
    setActionLoading("rates");
    setFeedback(null);
    try {
      const today = new Date().toISOString().split("T")[0];
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
      const rates = [
        { roomCode: "executive", rateplanCode: "executive-s-ep", rate: 2800 },
        { roomCode: "suite", rateplanCode: "suite-s-cp", rate: 4800 },
      ];
      const res = await triggerAiosellRatesPushAction(propertyId, today, nextWeek, rates);
      if (res.success) {
        setFeedback({ type: "success", message: res.message || "Rates successfully pushed to Aiosell!" });
        void loadData();
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to push rates." });
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handleSimulateBooking = async () => {
    setActionLoading("simulate");
    setFeedback(null);
    try {
      const testId = "TEST-OTA-" + Math.floor(100000 + Math.random() * 900000);
      const res = await simulateAiosellWebhookAction({
        action: "book",
        hotelCode: config.hotelCode,
        channel: "MakeMyTrip",
        bookingId: testId,
        cmBookingId: "CM-" + testId,
        checkin: "2026-12-20",
        checkout: "2026-12-22",
        amount: {
          amountAfterTax: 5600,
          currency: "INR",
        },
        guest: {
          firstName: "Siddharth",
          lastName: "Mukherjee",
          email: "siddharth.m@example.com",
          phone: "+919830012345",
        },
        rooms: [
          {
            roomCode: "executive",
            rateplanCode: "executive-s-ep",
            occupancy: { adults: 2, children: 0 },
            prices: [
              { date: "2026-12-20", sellRate: 2800 },
              { date: "2026-12-21", sellRate: 2800 },
            ],
          },
        ],
        specialRequests: "Simulated test booking from MakeMyTrip via Aiosell Channel Manager.",
      });

      if (res.success) {
        setFeedback({
          type: "success",
          message: `Test booking simulated! Reservation created in StayHub.`,
        });
        void loadData();
      } else {
        setFeedback({ type: "error", message: res.error || "Simulation failed." });
      }
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-white/10 text-white shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-indigo-400" />
            <span className="text-xs uppercase font-bold tracking-wider text-indigo-400">
              Channel Manager Integration
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/25">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Aiosell API Live
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Aiosell Channel Manager Hub</h2>
          <p className="text-xs text-slate-300">
            Realtime 2-way sync with Booking.com, MakeMyTrip, Agoda, Expedia, and Airbnb for{" "}
            <span className="text-white font-semibold">{propertyName}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePushInventory}
            disabled={actionLoading !== null}
            className="border-white/20 text-white hover:bg-white/10 text-xs"
          >
            {actionLoading === "inventory" ? (
              <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 mr-1.5 text-amber-400" />
            )}
            Push Inventory
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePushRates}
            disabled={actionLoading !== null}
            className="border-white/20 text-white hover:bg-white/10 text-xs"
          >
            {actionLoading === "rates" ? (
              <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Sliders className="h-3.5 w-3.5 mr-1.5 text-cyan-400" />
            )}
            Push Rates
          </Button>

          <Button
            size="sm"
            onClick={handleSimulateBooking}
            disabled={actionLoading !== null}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-950"
          >
            {actionLoading === "simulate" ? (
              <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5 mr-1.5" />
            )}
            Simulate Test Booking
          </Button>
        </div>
      </div>

      {/* Alert / Feedback message */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs font-medium animate-in fade-in ${
            feedback.type === "success"
              ? "bg-emerald-950/30 border border-emerald-500/30 text-emerald-300"
              : "bg-red-950/30 border border-red-500/30 text-red-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Grid: Credentials & Webhook URL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card 1: Webhook Endpoint */}
        <Card className="lg:col-span-1 shadow-sm border border-slate-200 dark:border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Send className="h-4 w-4 text-indigo-600" />
              PMS Webhook URL
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Share this URL with the Aiosell support team to receive live and test reservation webhooks for this hotel.
            </p>

            <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-[11px] text-slate-800 dark:text-slate-200 break-all select-all flex items-center justify-between gap-2">
              <span>{webhookUrl}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopyWebhook}
                className="h-7 w-7 p-0 shrink-0 text-slate-600 hover:text-indigo-600"
                title="Copy Webhook URL"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-white/5 space-y-1 text-[11px] text-slate-500">
              <p>• Method: <span className="font-semibold text-slate-700 dark:text-slate-300">POST</span></p>
              <p>• Auth: <span className="font-semibold text-slate-700 dark:text-slate-300">Basic Auth (aiosell:AIOsell@123)</span></p>
              <p>• Actions: <span className="font-semibold text-slate-700 dark:text-slate-300">book, modify, cancel</span></p>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Property Credentials */}
        <Card className="lg:col-span-2 shadow-sm border border-slate-200 dark:border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
                Hotel Channel Credentials
              </div>
              <Badge variant="outline" className="text-[10px] font-medium text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20">
                Connected
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Aiosell Hotel Code</Label>
                <Input
                  value={config.hotelCode}
                  onChange={(e) => setConfig({ ...config, hotelCode: e.target.value })}
                  placeholder="e.g. sandbox-pms"
                  className="text-xs font-mono"
                />
                <p className="text-[10px] text-slate-400">Unique hotel code registered in Aiosell.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Partner ID / PMS Slug</Label>
                <Input
                  value={config.partnerId}
                  onChange={(e) => setConfig({ ...config, partnerId: e.target.value })}
                  placeholder="e.g. sample-pms"
                  className="text-xs font-mono"
                />
                <p className="text-[10px] text-slate-400">Assigned by Aiosell onboarding team.</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
              <div className="text-[11px] text-slate-500">
                Last inventory push:{" "}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {config.lastInventoryPushAt ? new Date(config.lastInventoryPushAt).toLocaleString() : "Never"}
                </span>
              </div>

              <Button
                size="sm"
                onClick={handleSaveConfig}
                disabled={actionLoading !== null}
                className="text-xs"
              >
                {actionLoading === "save" ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Room & Rate Plan Mappings */}
      <Card className="shadow-sm border border-slate-200 dark:border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600" />
            OTA Room & Rate Plan Mappings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-white/5 text-slate-500 border-b border-slate-200 dark:border-white/10 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Aiosell Room Code</th>
                  <th className="py-2.5 px-3">Aiosell Rate Plan</th>
                  <th className="py-2.5 px-3">Mapped StayHub Room Type</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {mappings.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">
                      No room mappings found for this property.
                    </td>
                  </tr>
                ) : (
                  mappings.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 font-mono font-medium text-indigo-600 dark:text-indigo-400">
                        {m.aiosellRoomCode}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {m.aiosellRateplanCode}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                        Standard Queen Room
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20">
                          Active
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Recent Inbound OTA Webhook Events */}
      <Card className="shadow-sm border border-slate-200 dark:border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Recent Channel Manager Ingested Bookings
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={loadData}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              Refresh
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-white/5 text-slate-500 border-b border-slate-200 dark:border-white/10 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">OTA Ref #</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Received At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-400">
                      No webhook events logged yet. Click &quot;Simulate Test Booking&quot; above to test.
                    </td>
                  </tr>
                ) : (
                  events.map((evt, idx) => {
                    const ch = String(evt.channel || "OTA");
                    return (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/50">
                            {ch}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-800 dark:text-slate-200">
                          {String(evt.booking_id || "N/A")}
                        </td>
                        <td className="py-2.5 px-3 uppercase text-[10.5px] font-bold text-slate-600 dark:text-slate-400">
                          {String(evt.action || "book")}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              evt.processing_status === "PROCESSED"
                                ? "text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20"
                                : "text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/20"
                            }`}
                          >
                            {String(evt.processing_status)}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {evt.received_at ? new Date(String(evt.received_at)).toLocaleTimeString() : "-"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
