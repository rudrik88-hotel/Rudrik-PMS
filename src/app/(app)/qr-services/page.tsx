"use client";

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { GuestQrCode, GuestSession } from "@/lib/guest-portal/types";
import { QrManagerView } from "@/components/qr/qr-manager-view";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData } from "@/lib/cache/pms-data-cache";
import { loadQrServicesSnapshot, type QrServicesSnapshot } from "@/lib/cache/route-loaders";

export default function QrServicesPage() {
  return (
    <RoutePermissionGuard permission="qr_services.view" moduleName="QR Guest Services Hub">
      <QrServicesContent />
    </RoutePermissionGuard>
  );
}

function QrServicesContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const propertyId = currentProperty?.property_id;
  const propertyName = currentProperty?.property_name || "StayHub Hotel";
  const initialCache = propertyId
    ? getCachedData<QrServicesSnapshot>("qr-services", propertyId, "default")
    : undefined;

  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);
  const [qrCodes, setQrCodes] = useState<GuestQrCode[]>(() => initialCache?.qrCodes ?? []);
  const [sessions, setSessions] = useState<GuestSession[]>(() => initialCache?.sessions ?? []);
  const [rooms, setRooms] = useState<QrServicesSnapshot["rooms"]>(() => initialCache?.rooms ?? []);

  const loadData = useCallback(async (force = false) => {
    if (!propertyId) return;
    const cached = !force
      ? getCachedData<QrServicesSnapshot>("qr-services", propertyId, "default")
      : undefined;
    if (cached) {
      setQrCodes(cached.qrCodes);
      setSessions(cached.sessions);
      setRooms(cached.rooms);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const snap = await loadQrServicesSnapshot(propertyId, force || Boolean(cached));
      setQrCodes(snap.qrCodes);
      setSessions(snap.sessions);
      setRooms(snap.rooms);
    } catch (err: unknown) {
      console.error("Error loading QR management data:", err);
      if (!cached) {
        const msg = err instanceof Error ? err.message : "Failed to load QR access points.";
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    let isMounted = true;
    if (!authLoading && propertyId) {
      const run = async () => {
        if (isMounted) await loadData();
      };
      run();
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, propertyId, loadData]);

  if (authLoading || (loading && qrCodes.length === 0)) {
    return <LoadingState message="Loading Guest QR Access Points..." />;
  }

  if (error && qrCodes.length === 0) {
    return (
      <ErrorState
        title="Failed to Load QR Services"
        description={error}
        onRetry={loadData}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Guest QR Portal & Access Points"
        description="Manage digital guest access points, generate printable bedside QR cards, and publish dining menus straight to Kitchen KDS."
        breadcrumbs={[
          { label: "Guest Experience", href: "/qr-services" },
          { label: "QR Access Points" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void loadData(true);
            }}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {/* Sub-Navigation Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <a
          href="/qr-services"
          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-primary text-white shadow-sm flex items-center gap-2 shrink-0"
        >
          <span>All Access Points</span>
          <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10.5px]">
            {qrCodes.length}
          </span>
        </a>
        <a
          href="/qr-services/rooms"
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-card hover:bg-secondary text-muted-foreground hover:text-foreground border border-border transition-colors flex items-center gap-2 shrink-0"
        >
          <span>Room Batch Manager</span>
          <span className="px-1.5 py-0.2 rounded-full bg-secondary text-[10.5px]">
            {rooms.length} Rooms
          </span>
        </a>
        <a
          href="/qr-services/dining"
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-card hover:bg-secondary text-muted-foreground hover:text-foreground border border-border transition-colors flex items-center gap-2 shrink-0"
        >
          <span>QR Dining Publisher</span>
          <span className="px-1.5 py-0.2 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10.5px] font-bold">
            Live Menu
          </span>
        </a>
      </div>

      {propertyId && (
        <QrManagerView
          propertyId={propertyId}
          propertyName={propertyName}
          initialQrCodes={qrCodes}
          initialSessions={sessions}
          rooms={rooms}
        />
      )}
    </div>
  );
}
