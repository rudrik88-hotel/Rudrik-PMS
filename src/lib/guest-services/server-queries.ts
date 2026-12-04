import { createAdminClient } from "@/lib/supabase/admin";
import type { PayableServiceItem } from "./queries";

/**
 * Server-side query for payable services configured in POS menu items,
 * safe to call for unauthenticated QR guests without hitting staff RLS helper errors.
 */
export async function getGuestPayableServicesServer(
  propertyId: string
): Promise<PayableServiceItem[]> {
  if (!propertyId) return [];

  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("menu_items")
    .select(`
      id,
      name,
      price,
      description,
      is_available,
      category:category_id (
        name
      ),
      restaurant:restaurant_id (
        property_id
      )
    `)
    .eq("is_active", true)
    .eq("is_available", true);

  if (error || !data) {
    return [];
  }

  const services: PayableServiceItem[] = [];
  for (const row of data as unknown as Array<{
    id: string;
    name: string;
    price: number | string;
    description: string | null;
    is_available: boolean;
    category: { name?: string } | null;
    restaurant: { property_id?: string } | null;
  }>) {
    if (!row.restaurant || row.restaurant.property_id !== propertyId) continue;
    const catName = row.category?.name || "Services";
    const catLower = catName.toLowerCase();
    const nameLower = row.name.toLowerCase();

    const isService =
      catLower.includes("service") ||
      catLower.includes("laundry") ||
      catLower.includes("spa") ||
      catLower.includes("amenity") ||
      catLower.includes("amenities") ||
      catLower.includes("tariff") ||
      catLower.includes("room") ||
      nameLower.includes("laundry") ||
      nameLower.includes("spa") ||
      nameLower.includes("wash") ||
      nameLower.includes("dry clean") ||
      nameLower.includes("iron") ||
      nameLower.includes("massage") ||
      nameLower.includes("cab") ||
      nameLower.includes("taxi");

    if (isService) {
      services.push({
        id: row.id,
        name: row.name,
        category_name: catName,
        price: Number(row.price) || 0,
        description: row.description || null,
        is_available: Boolean(row.is_available),
      });
    }
  }

  return services;
}
