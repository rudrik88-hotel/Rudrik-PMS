import { describe, expect, it, vi, beforeEach } from "vitest";
import { getDeliveryRoleLabel } from "@/components/kds/delivery-runner-picker";

const rpcMock = vi.fn();
const revalidatePathMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: rpcMock,
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

import {
  assignFoodDeliveryStaffAction,
  deliverFoodOrderAction,
} from "@/lib/kds/actions";

describe("Food Delivery Staff Assignment", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    revalidatePathMock.mockReset();
  });

  it("maps order types to clear delivery staff labels", () => {
    expect(getDeliveryRoleLabel("ROOM_SERVICE")).toBe("Room Delivery Staff");
    expect(getDeliveryRoleLabel("DINE_IN")).toBe("Table Runner / Waiter");
    expect(getDeliveryRoleLabel("TAKEAWAY")).toBe("Counter / Handover Staff");
    expect(getDeliveryRoleLabel("DELIVERY")).toBe("Delivery Staff");
  });

  it("validates required IDs before calling assignment RPC", async () => {
    const missingOrder = await assignFoodDeliveryStaffAction("prop-1", "", "staff-1");
    expect(missingOrder.success).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();

    const missingDeliveryIds = await deliverFoodOrderAction("", "ord-1");
    expect(missingDeliveryIds.success).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("forwards assignment and unassignment cleanly to assign_food_delivery_staff RPC", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { success: true, assigned_to: "prof-22", assigned_to_name: "Bimal Tudu" },
      error: null,
    });

    const assignRes = await assignFoodDeliveryStaffAction(
      "prop-1",
      "ord-101",
      "prof-22",
      "Urgent suite delivery"
    );

    expect(assignRes.success).toBe(true);
    expect(assignRes.data).toEqual({
      assigned_to: "prof-22",
      assigned_to_name: "Bimal Tudu",
    });
    expect(rpcMock).toHaveBeenCalledWith("assign_food_delivery_staff", {
      p_property_id: "prop-1",
      p_order_id: "ord-101",
      p_assigned_to: "prof-22",
      p_notes: "Urgent suite delivery",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/kitchen");
    expect(revalidatePathMock).toHaveBeenCalledWith("/staff/my-work");
    expect(revalidatePathMock).toHaveBeenCalledWith("/guest/orders/ord-101");
  });

  it("calls deliver_food_order RPC and revalidates staff, kitchen, and folio routes", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { success: true, order_id: "ord-101", status: "COMPLETED" },
      error: null,
    });

    const res = await deliverFoodOrderAction("prop-1", "ord-101", "Left with guest");
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ order_id: "ord-101", status: "COMPLETED" });
    expect(rpcMock).toHaveBeenCalledWith("deliver_food_order", {
      p_property_id: "prop-1",
      p_order_id: "ord-101",
      p_notes: "Left with guest",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/kitchen");
    expect(revalidatePathMock).toHaveBeenCalledWith("/staff/my-work");
    expect(revalidatePathMock).toHaveBeenCalledWith("/billing/folios");
  });
});
