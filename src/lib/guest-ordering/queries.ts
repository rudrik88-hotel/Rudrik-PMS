import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/guest-portal/types";
import {
  GuestRestaurant,
  GuestMenuCategory,
  GuestOrderSummary,
  GuestOrderDetail,
} from "./types";

/**
 * Fetch active restaurants/menus for a property available for guest QR dining.
 * Runs server-side via admin client so unauthenticated QR guests are never
 * blocked by staff-only helper functions inside permissive RLS policies.
 */
export async function getGuestRestaurants(
  propertyId?: string
): Promise<GuestRestaurant[]> {
  const supabase = createAdminClient();
  let query = supabase
    .from("restaurants")
    .select(
      "id, property_id, name, code, cuisine_type, description, is_active, currency, opening_time, closing_time"
    )
    .eq("is_active", true);

  if (propertyId) {
    query = query.eq("property_id", propertyId);
  }

  const { data, error } = await query.order("name", { ascending: true });

  if (error || !data) {
    console.error("getGuestRestaurants error:", error);
    return [];
  }

  return data as GuestRestaurant[];
}

/**
 * Fetch menu categories and items for a restaurant
 */
export async function getGuestRestaurantMenu(
  restaurantId: string
): Promise<{
  restaurant: GuestRestaurant | null;
  categories: GuestMenuCategory[];
}> {
  const supabase = createAdminClient();

  const { data: restaurant, error: restError } = await supabase
    .from("restaurants")
    .select(
      "id, property_id, name, code, cuisine_type, description, is_active, currency, opening_time, closing_time"
    )
    .eq("id", restaurantId)
    .eq("is_active", true)
    .maybeSingle();

  if (restError || !restaurant) {
    if (restError) console.error("getGuestRestaurantMenu restaurant error:", restError);
    return { restaurant: null, categories: [] };
  }

  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase
      .from("menu_categories")
      .select("id, restaurant_id, name, description, display_order, is_active")
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select(
        "id, restaurant_id, category_id, name, description, short_name, price, currency, is_available, is_active, display_order"
      )
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
  ]);

  const activeCategories = categories || [];
  const activeItems = items || [];

  const categoriesWithItems: GuestMenuCategory[] = activeCategories.map((cat) => ({
    ...cat,
    items: activeItems.filter((item) => item.category_id === cat.id),
  }));

  const categorizedItemIds = new Set(
    categoriesWithItems.flatMap((c) => (c.items || []).map((i) => i.id))
  );
  const uncategorizedItems = activeItems.filter(
    (item) => !categorizedItemIds.has(item.id)
  );

  if (uncategorizedItems.length > 0) {
    categoriesWithItems.push({
      id: "uncategorized",
      restaurant_id: restaurantId,
      name: "Chef's Specials & All Items",
      description: "Signature selections and daily specialties",
      display_order: 999,
      is_active: true,
      items: uncategorizedItems,
    });
  }

  return {
    restaurant: restaurant as GuestRestaurant,
    categories: categoriesWithItems,
  };
}

/**
 * Fetch guest's active orders via validated session token
 */
export async function getGuestFoodOrders(rawSessionToken?: string): Promise<GuestOrderSummary[]> {
  if (!rawSessionToken) {
    return [];
  }

  const supabase = createAdminClient();
  const sessionTokenHash = hashToken(rawSessionToken);

  const { data, error } = await supabase.rpc("get_guest_food_orders", {
    p_session_token_hash: sessionTokenHash,
  });

  if (error || !data?.success) {
    return [];
  }

  return (data.orders || []) as GuestOrderSummary[];
}

/**
 * Fetch detail of a guest's specific order via validated session token
 */
export async function getGuestFoodOrderDetail(
  orderId: string,
  rawSessionToken?: string
): Promise<GuestOrderDetail | null> {
  if (!rawSessionToken) {
    return null;
  }

  const supabase = createAdminClient();
  const sessionTokenHash = hashToken(rawSessionToken);

  const { data, error } = await supabase.rpc("get_guest_food_order_detail", {
    p_session_token_hash: sessionTokenHash,
    p_order_id: orderId,
  });

  if (error || !data?.success || !data.order) {
    return null;
  }

  return data.order as GuestOrderDetail;
}
