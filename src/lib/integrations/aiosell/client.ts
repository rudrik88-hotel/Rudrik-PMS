/**
 * STAYHUB - AIOSELL CHANNEL MANAGER API CLIENT
 * Handles outbound communication to live.aiosell.com:
 * - Property Discovery
 * - Realtime Inventory Push (Availability)
 * - Rate Plans Push (Dynamic Pricing)
 * - Channel Restrictions Push
 */

import {
  AiosellPropertyDetailsResponse,
  AiosellInventoryUpdateItem,
  AiosellRateUpdateItem,
  AiosellRestrictionUpdateItem,
  AiosellApiResponse,
} from "./types";

export interface AiosellClientConfig {
  baseUrl?: string;
  hotelCode: string;
  partnerId?: string;
  username?: string;
  password?: string;
}

export class AiosellClient {
  private baseUrl: string;
  private hotelCode: string;
  private partnerId: string;
  private authHeader: string;

  constructor(config: AiosellClientConfig) {
    this.baseUrl = config.baseUrl || process.env.AIOSELL_BASE_URL || "https://live.aiosell.com/api/v2/cm";
    this.hotelCode = config.hotelCode || "sandbox-pms";
    this.partnerId = config.partnerId || process.env.AIOSELL_PARTNER_ID || "sample-pms";

    const username = config.username || process.env.AIOSELL_USERNAME || "aiosell";
    const password = config.password || process.env.AIOSELL_PASSWORD || "AIOsell@123";
    this.authHeader = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      Authorization: this.authHeader,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Aiosell API Error [HTTP ${res.status}]: ${text || res.statusText}`);
    }

    return (await res.json()) as T;
  }

  /**
   * Fetch live property details, room codes, and rate plan codes
   */
  async getPropertyDetails(): Promise<AiosellPropertyDetailsResponse> {
    return this.request<AiosellPropertyDetailsResponse>(
      `/property_details/${this.hotelCode}?partnerId=${this.partnerId}`,
      { method: "GET" }
    );
  }

  /**
   * Push live room availability (Inventory) to Aiosell
   */
  async pushInventory(updates: AiosellInventoryUpdateItem[]): Promise<AiosellApiResponse> {
    return this.request<AiosellApiResponse>(`/update/${this.partnerId}`, {
      method: "POST",
      body: JSON.stringify({
        hotelCode: this.hotelCode,
        updates,
      }),
    });
  }

  /**
   * Push dynamic room rates & pricing to Aiosell
   */
  async pushRates(updates: AiosellRateUpdateItem[]): Promise<AiosellApiResponse> {
    return this.request<AiosellApiResponse>(`/update-rates/${this.partnerId}`, {
      method: "POST",
      body: JSON.stringify({
        hotelCode: this.hotelCode,
        updates,
      }),
    });
  }

  /**
   * Push channel restrictions (Stop Sell, Min Stay, CTA/CTD)
   */
  async pushRestrictions(updates: AiosellRestrictionUpdateItem[]): Promise<AiosellApiResponse> {
    return this.request<AiosellApiResponse>(`/update/${this.partnerId}`, {
      method: "POST",
      body: JSON.stringify({
        hotelCode: this.hotelCode,
        updates,
      }),
    });
  }
}
