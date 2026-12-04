"use client";

import * as React from "react";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { InventoryWorkspace } from "@/components/inventory/inventory-workspace";

export default function InventoryPage() {
  return (
    <RoutePermissionGuard permission="inventory.view" moduleName="Hotel Inventory & Linen Control">
      <InventoryWorkspace />
    </RoutePermissionGuard>
  );
}
