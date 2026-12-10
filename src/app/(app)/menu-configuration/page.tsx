"use client";

import * as React from "react";
import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  RefreshCw,
  Store,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Layers,
  Building2,
  MapPin,
  Plus,
  QrCode,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { LoadingState, ErrorState } from "@/components/ui/states";
import {
  Restaurant,
  MenuCategory,
  MenuItem,
} from "@/lib/restaurant/types";
import { createRestaurantAction } from "@/lib/restaurant/actions";
import { MenuEditor } from "@/components/restaurant";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import { loadMenuCatalogSnapshot, type MenuCatalogSnapshot } from "@/lib/cache/route-loaders";
import { cn } from "@/lib/utils";

export default function RestaurantMenuPage() {
  return (
    <RoutePermissionGuard permission="menu.config" moduleName="Dining Menu Configuration">
      <RestaurantMenuContent />
    </RoutePermissionGuard>
  );
}

function RestaurantMenuContent() {
  const { currentProperty, properties, loading: authLoading } = useAuth();
  const { success, error: toastError } = useToast();

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>("");

  const activePropertyId =
    selectedPropertyId || currentProperty?.property_id || properties[0]?.property_id || "";

  const activePropertyMeta = useMemo(
    () =>
      properties.find((p) => p.property_id === activePropertyId) ||
      (currentProperty?.property_id === activePropertyId ? currentProperty : undefined) ||
      properties[0],
    [properties, activePropertyId, currentProperty]
  );

  const initialCache = activePropertyId
    ? getCachedData<MenuCatalogSnapshot>(
        "menu-catalog",
        activePropertyId,
        selectedRestaurantId || "default"
      )
    : undefined;

  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>(
    () => initialCache?.restaurants ?? []
  );
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(
    () => initialCache?.selectedRestaurant ?? null
  );
  const [categories, setCategories] = useState<MenuCategory[]>(
    () => initialCache?.categories ?? []
  );
  const [menuItems, setMenuItems] = useState<MenuItem[]>(
    () => initialCache?.menuItems ?? []
  );

  // Add Outlet / Menu Modal state
  const [isAddOutletOpen, setIsAddOutletOpen] = useState(false);
  const [outletName, setOutletName] = useState("");
  const [outletCode, setOutletCode] = useState("");
  const [outletDesc, setOutletDesc] = useState("");
  const [creatingOutlet, setCreatingOutlet] = useState(false);

  const loadData = useCallback(
    async (force = false, targetPropId = activePropertyId, targetRestId = selectedRestaurantId) => {
      if (!targetPropId) {
        setLoading(false);
        return;
      }

      const subKey = targetRestId || "default";
      const cached = !force
        ? getCachedData<MenuCatalogSnapshot>("menu-catalog", targetPropId, subKey)
        : undefined;

      if (cached) {
        setRestaurants(cached.restaurants);
        setSelectedRestaurant(cached.selectedRestaurant);
        setCategories(cached.categories);
        setMenuItems(cached.menuItems);
        setLoading(false);
      } else {
        setLoading(true);
      }

      try {
        setError(null);
        const snap = await loadMenuCatalogSnapshot(
          targetPropId,
          force || Boolean(cached),
          targetRestId || undefined
        );
        setRestaurants(snap.restaurants);
        setSelectedRestaurant(snap.selectedRestaurant);
        setCategories(snap.categories);
        setMenuItems(snap.menuItems);
      } catch (err: unknown) {
        console.error("Failed to load menu data:", err);
        if (!cached) {
          setError(err instanceof Error ? err.message : "Failed to load menu catalog");
        }
      } finally {
        setLoading(false);
      }
    },
    [activePropertyId, selectedRestaurantId]
  );

  useEffect(() => {
    let isMounted = true;
    if (!authLoading && activePropertyId) {
      void Promise.resolve().then(() => {
        if (isMounted) void loadData();
      });
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadData]);

  const handleSelectProperty = (nextPropertyId: string) => {
    if (nextPropertyId === activePropertyId) return;
    setSelectedPropertyId(nextPropertyId);
    setSelectedRestaurantId("");
  };

  const handleSelectRestaurant = (nextRestaurantId: string) => {
    if (nextRestaurantId === selectedRestaurant?.id) return;
    setSelectedRestaurantId(nextRestaurantId);
  };

  const handleRefreshCatalog = () => {
    if (activePropertyId) {
      invalidateCache(activePropertyId, "menu-catalog");
    }
    void loadData(true, activePropertyId, selectedRestaurant?.id || "");
  };

  const handleCreateOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId || !outletName.trim() || !outletCode.trim()) {
      toastError("Validation Error", "Outlet name and short code are required.");
      return;
    }

    setCreatingOutlet(true);
    try {
      const res = await createRestaurantAction(activePropertyId, {
        name: outletName.trim(),
        code: outletCode.trim().toUpperCase(),
        description: outletDesc.trim() || undefined,
      });

      if (!res.success || !res.data?.id) {
        toastError("Failed to Create Menu", res.error || "Could not create restaurant menu.");
        return;
      }

      success("Menu Outlet Added", `${outletName.trim()} is ready for dishes.`);
      setIsAddOutletOpen(false);
      setOutletName("");
      setOutletCode("");
      setOutletDesc("");
      invalidateCache(activePropertyId, "menu-catalog");
      setSelectedRestaurantId(res.data.id);
      await loadData(true, activePropertyId, res.data.id);
    } catch (err: unknown) {
      toastError(
        "Failed to Create Menu",
        err instanceof Error ? err.message : "Unexpected error."
      );
    } finally {
      setCreatingOutlet(false);
    }
  };

  const activeItemsCount = useMemo(() => {
    return menuItems.filter((m) => m.is_active).length;
  }, [menuItems]);

  const inStockCount = useMemo(() => {
    return menuItems.filter((m) => m.is_active && m.is_available).length;
  }, [menuItems]);

  const outOfStockCount = useMemo(() => {
    return menuItems.filter((m) => m.is_active && !m.is_available).length;
  }, [menuItems]);

  if (authLoading || (loading && !selectedRestaurant && restaurants.length === 0)) {
    return (
      <div className="p-6">
        <LoadingState message="Loading Menu Catalog & Kitchen Routings..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <ErrorState
          description={error}
          onRetry={() => {
            void loadData(true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="p-0 sm:p-4 space-y-6 max-w-7xl mx-auto">
      {/* ── LUXURY MENU HERO ── */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-7 pt-7 pb-6 border border-white/10"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #200B10 55%, #421420 100%)",
          boxShadow: "0 16px 48px rgba(13,24,48,0.22), 0 4px 12px rgba(13,24,48,0.12)",
        }}
      >
        <div
          className="absolute -top-20 -right-20 h-64 w-64 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(81,70,229,0.18) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-0 h-40 w-80 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(214,168,90,0.08) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-3"
              style={{
                color: "var(--brand-gold)",
                borderColor: "rgba(214,168,90,0.25)",
                background: "rgba(214,168,90,0.08)",
              }}
            >
              <Sparkles className="h-3 w-3" />
              <span>Multi-Hotel Culinary &amp; QR Menu Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-heading">
              Menu &amp; Culinary Catalog
            </h1>
            <p className="text-sm text-slate-300/80 mt-1 max-w-2xl leading-relaxed">
              Manage dishes, pricing, stock availability, and kitchen stations for each hotel location — synced live to Guest QR dining menus.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            {selectedRestaurant && (
              <Link
                href={`/guest/dining/${selectedRestaurant.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  size="sm"
                  className="text-xs h-9 font-bold bg-[#E6CA8B] hover:bg-[#D4AF37] text-[#18080C] shadow-md flex items-center gap-1.5"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>Preview Customer QR Menu</span>
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </Link>
            )}

            <Link href="/pos">
              <Button
                size="sm"
                className="text-xs h-9 font-bold bg-[#A4243B] hover:bg-[#881326] text-white shadow-md flex items-center gap-1.5"
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Open POS
              </Button>
            </Link>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshCatalog}
              className="text-xs h-9 border-[#E6CA8B]/25 text-rose-100 hover:text-white hover:bg-white/10 bg-[#280D14]/80"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 mr-1", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Live Menu Summary Chips */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <Layers className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-slate-400 font-bold">
                Categories
              </p>
              <p className="text-sm font-extrabold text-white">
                {categories.filter((c) => c.is_active).length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <BookOpen className="h-4 w-4 text-red-400 shrink-0" />
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-slate-400 font-bold">
                Total Dishes
              </p>
              <p className="text-sm font-extrabold text-white">{activeItemsCount}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-slate-400 font-bold">
                In Stock (QR Live)
              </p>
              <p className="text-sm font-extrabold text-emerald-400">{inStockCount}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-slate-400 font-bold">
                Out of Stock
              </p>
              <p className="text-sm font-extrabold text-rose-400">{outOfStockCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── HOTEL LOCATION & MENU OUTLET SELECTOR BAR ── */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Two Hotels / Property Location Selector */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#881326]" />
              Select Hotel / Property Menu
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {properties.map((prop) => {
                const isSelected = prop.property_id === activePropertyId;
                return (
                  <button
                    key={prop.property_id}
                    type="button"
                    onClick={() => handleSelectProperty(prop.property_id)}
                    className={cn(
                      "px-4 py-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer",
                      isSelected
                        ? "bg-gradient-to-r from-[#881326] to-[#A4243B] text-white border-[#881326] shadow-sm"
                        : "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)] hover:border-[#881326]/40 hover:bg-[var(--surface-hover)]"
                    )}
                  >
                    <MapPin
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isSelected ? "text-[#E6CA8B]" : "text-[#881326]"
                      )}
                    />
                    <div>
                      <span className="text-xs font-extrabold block leading-tight">
                        {prop.property_name}
                      </span>
                      <span
                        className={cn(
                          "text-[10.5px] block leading-tight mt-0.5",
                          isSelected ? "text-white/80" : "text-[var(--foreground-muted)]"
                        )}
                      >
                        {prop.city}, {prop.state}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Restaurant / Menu Outlet Selector within chosen hotel */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] flex items-center gap-1.5">
              <Store className="h-3.5 w-3.5 text-amber-600" />
              Menu Outlet at {activePropertyMeta?.property_name || "Hotel"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {restaurants.map((rest) => {
                const isActive = rest.id === selectedRestaurant?.id;
                return (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => handleSelectRestaurant(rest.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 cursor-pointer",
                      isActive
                        ? "bg-[#280D14] text-[#E6CA8B] border-[#C59B4E]/50 shadow-xs"
                        : "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--surface-hover)]"
                    )}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    <span>{rest.name}</span>
                    <span
                      className={cn(
                        "text-[10px] font-mono px-1.5 py-0.5 rounded",
                        isActive ? "bg-white/15 text-white" : "bg-[var(--card)] text-[var(--foreground-muted)]"
                      )}
                    >
                      {rest.code}
                    </span>
                  </button>
                );
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddOutletOpen(true)}
                className="h-9 px-3 rounded-xl text-xs font-bold border-dashed border-[#881326]/40 text-[#881326] hover:bg-[#881326]/10 gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Menu Outlet</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Editor or Empty Outlet State */}
      {!selectedRestaurant ? (
        <div className="py-16 text-center bg-[var(--card)] rounded-2xl border border-dashed border-[var(--border)] p-8">
          <Store className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="text-base font-bold text-foreground">
            No Menu Outlets Configured for {activePropertyMeta?.property_name || "this Hotel"}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Create a restaurant or room-dining menu outlet for this location to start adding categories and dishes.
          </p>
          <Button
            size="sm"
            onClick={() => setIsAddOutletOpen(true)}
            className="mt-4 text-xs font-bold bg-[#881326] text-white"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Create Menu Outlet
          </Button>
        </div>
      ) : (
        <MenuEditor
          key={selectedRestaurant.id}
          propertyId={activePropertyId}
          restaurant={selectedRestaurant}
          categories={categories}
          menuItems={menuItems}
          onRefresh={handleRefreshCatalog}
        />
      )}

      {/* Create Outlet Modal */}
      <Modal
        open={isAddOutletOpen}
        onClose={() => setIsAddOutletOpen(false)}
        title={`Add Menu Outlet — ${activePropertyMeta?.property_name || "Hotel"}`}
        description="Create a dining venue or room-service menu for this hotel property."
      >
        <form onSubmit={handleCreateOutlet} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Menu / Outlet Name</Label>
            <Input
              value={outletName}
              onChange={(e) => setOutletName(e.target.value)}
              placeholder="e.g. Rooftop Grill & Bar"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Short Code</Label>
            <Input
              value={outletCode}
              onChange={(e) => setOutletCode(e.target.value.toUpperCase())}
              placeholder="e.g. TAR-GRILL"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Description (Optional)</Label>
            <Textarea
              rows={2}
              value={outletDesc}
              onChange={(e) => setOutletDesc(e.target.value)}
              placeholder="Cuisine style, serving hours, or specialty..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddOutletOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={creatingOutlet}
              className="bg-[#881326] hover:bg-[#6E0F1E] text-white font-bold"
            >
              {creatingOutlet ? "Creating..." : "Create Outlet"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
