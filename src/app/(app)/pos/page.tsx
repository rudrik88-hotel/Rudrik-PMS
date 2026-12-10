"use client";

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Layers,
  ShoppingBag,
  RefreshCw,
  Store,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import {
  Restaurant,
  RestaurantTable,
  MenuCategory,
  MenuItem,
} from "@/lib/restaurant/types";
import { PosTerminal } from "@/components/restaurant";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData } from "@/lib/cache/pms-data-cache";
import { loadPosSnapshot, type PosSnapshot } from "@/lib/cache/route-loaders";
import type { ActiveCheckedInRoomSummary } from "@/lib/billing/types";

export default function RestaurantPosPage() {
  return (
    <RoutePermissionGuard permission="pos.view" moduleName="Point of Sale">
      <RestaurantPosContent />
    </RoutePermissionGuard>
  );
}

function RestaurantPosContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const propertyId = currentProperty?.property_id;
  const cached = propertyId
    ? getCachedData<PosSnapshot>("pos", propertyId, "default")
    : undefined;

  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>(() =>
    cached?.restaurant ? [cached.restaurant] : []
  );
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(
    () => cached?.restaurant || null
  );
  const [categories, setCategories] = useState<MenuCategory[]>(() => cached?.categories || []);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => cached?.menuItems || []);
  const [tables, setTables] = useState<RestaurantTable[]>(() => cached?.tables || []);
  const [checkedInRooms, setCheckedInRooms] = useState<ActiveCheckedInRoomSummary[]>(
    () => cached?.checkedInRooms || []
  );

  const loadData = useCallback(async (force = false) => {
    if (!propertyId) {
      setLoading(false);
      return;
    }
    const existingCache = !force
      ? getCachedData<PosSnapshot>("pos", propertyId, "default")
      : undefined;
    try {
      if (existingCache) {
        setRestaurants(existingCache.restaurant ? [existingCache.restaurant] : []);
        setSelectedRestaurant(existingCache.restaurant);
        setCategories(existingCache.categories);
        setMenuItems(existingCache.menuItems);
        setTables(existingCache.tables);
        setCheckedInRooms(existingCache.checkedInRooms || []);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);

      const snap = await loadPosSnapshot(propertyId, force || Boolean(existingCache));
      setRestaurants(snap.restaurant ? [snap.restaurant] : []);
      setSelectedRestaurant(snap.restaurant);
      setCategories(snap.categories);
      setMenuItems(snap.menuItems);
      setTables(snap.tables);
      setCheckedInRooms(snap.checkedInRooms || []);
    } catch (err: unknown) {
      console.error("Failed to load POS data:", err);
      if (!existingCache) {
        setError(err instanceof Error ? err.message : "Failed to load POS terminal data");
      }
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    if (!authLoading && propertyId) {
      void loadData();
    }
  }, [authLoading, propertyId, loadData]);

  if (authLoading || (loading && !selectedRestaurant)) {
    return (
      <div className="p-6">
        <LoadingState message="Loading POS Terminal..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <ErrorState description={error} onRetry={() => { void loadData(); }} />
      </div>
    );
  }

  if (!selectedRestaurant) {
    return (
      <div className="p-0 sm:p-4 max-w-4xl mx-auto space-y-4">
        <Link href="/pos-configuration">
          <Button variant="ghost" size="sm" className="text-xs">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Restaurant Overview
          </Button>
        </Link>
        <div className="py-16 text-center bg-card rounded-xl border border-dashed border-border p-8">
          <Store className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="text-base font-bold text-foreground">
            No Active Dining Outlets
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Please configure at least one active restaurant outlet to use the POS cashier terminal.
          </p>
          <Link href="/pos-configuration" className="inline-block mt-4">
            <Button size="sm" className="text-xs font-semibold">
              Create Restaurant Outlet
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-0 sm:p-4 space-y-5 max-w-7xl mx-auto">
      {/* Page Header */}
      <PageHeader
        title="Restaurant & Dining Hub"
        description="Take table or room food orders, send bills to kitchen, manage seating, or edit your menu."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card text-xs font-bold text-foreground shadow-xs">
              <Store className="h-4 w-4 text-amber-500" />
              <span>{selectedRestaurant.name}</span>
            </div>

            <Link href="/kitchen">
              <Button variant="outline" size="md" className="h-10">
                Kitchen Orders
              </Button>
            </Link>

            <Link href="/restaurant/tables">
              <Button variant="outline" size="md" className="h-10">
                <Layers className="h-4 w-4 mr-1.5" />
                Tables
              </Button>
            </Link>

            <Link href="/restaurant/orders">
              <Button variant="outline" size="md" className="h-10">
                <ShoppingBag className="h-4 w-4 mr-1.5" />
                All Orders
              </Button>
            </Link>

            <Link href="/menu-configuration">
              <Button variant="outline" size="md" className="h-10">
                Menu Setup
              </Button>
            </Link>

            <Link href="/pos-configuration">
              <Button variant="outline" size="md" className="h-10">
                Areas &amp; Outlets
              </Button>
            </Link>

            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                void loadData(true);
              }}
              title="Refresh Restaurant Data"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      {/* POS Terminal Component */}
      <PosTerminal
        propertyId={propertyId!}
        restaurant={selectedRestaurant}
        categories={categories}
        menuItems={menuItems}
        tables={tables}
        checkedInRooms={checkedInRooms}
      />
    </div>
  );
}
