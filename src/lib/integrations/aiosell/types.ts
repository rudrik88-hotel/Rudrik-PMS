/**
 * STAYHUB - AIOSELL CHANNEL MANAGER TYPE DEFINITIONS
 * Based on official Aiosell CM API Spec (apidocs.aiosell.com)
 */

export type AiosellAction = "book" | "modify" | "cancel";

export interface AiosellWebhookPayload {
  action: AiosellAction;
  hotelCode: string;
  channel: string;          // e.g. "Booking.com", "GoMMT", "Agoda", "Expedia", "AIRBNB"
  bookingId: string;        // OTA Reservation ID (e.g. "BK-984321")
  cmBookingId?: string;     // Aiosell CM Internal Reference ID
  bookedOn?: string;        // "YYYY-MM-DD HH:MM:SS"
  checkin: string;          // "YYYY-MM-DD"
  checkout: string;         // "YYYY-MM-DD"
  amount: {
    amountAfterTax: number;
    amountBeforeTax?: number;
    taxAmount?: number;
    currency: string;
  };
  guest: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    countryCode?: string;
    address?: string;
  };
  rooms: AiosellWebhookRoom[];
  specialRequests?: string;
  cancellationReason?: string;
}

export interface AiosellWebhookRoom {
  roomCode: string;         // e.g. "executive", "suite"
  rateplanCode: string;     // e.g. "executive-s-ep"
  guestName?: string;
  occupancy?: {
    adults: number;
    children: number;
  };
  prices?: {
    date: string;           // "YYYY-MM-DD"
    sellRate: number;
  }[];
}

export interface AiosellPropertyDetailsResponse {
  hotel_id: string;
  hotel_name: string;
  currency: string;
  timezone?: string;
  rooms: {
    room_id: string;
    room_name: string;
    count: number;
    active: boolean;
    rateplans: {
      rateplan_id: string;
      rateplan_name?: string;
      occupancy: number;
    }[];
  }[];
}

export interface AiosellInventoryUpdateItem {
  startDate: string;
  endDate: string;
  rooms: {
    roomCode: string;
    available: number;
  }[];
}

export interface AiosellRateUpdateItem {
  startDate: string;
  endDate: string;
  rates: {
    roomCode: string;
    rateplanCode: string;
    rate: number;
  }[];
}

export interface AiosellRestrictionUpdateItem {
  startDate: string;
  endDate: string;
  rooms: {
    roomCode: string;
    stopSell?: boolean;
    minimumStay?: number;
    maximumStay?: number;
    closeOnArrival?: boolean;
    closeOnDeparture?: boolean;
  }[];
}

export interface AiosellApiResponse {
  success: boolean;
  message?: string;
  error?: string;
}
