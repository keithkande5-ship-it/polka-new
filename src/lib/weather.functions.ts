import { createServerFn } from "@tanstack/react-start";
import type { Json } from "@/integrations/supabase/types";

interface WeatherSyncInput {
  marketId: string;
}

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  nairobi: { lat: -1.286389, lon: 36.817223 },
  mombasa: { lat: -4.043477, lon: 39.668206 },
  kisumu: { lat: -0.102212, lon: 34.761713 },
  nakuru: { lat: -0.303099, lon: 36.080026 },
  eldoret: { lat: 0.514277, lon: 35.26978 },
  nyeri: { lat: -0.42013, lon: 36.94759 },
};

export const syncWeatherMarket = createServerFn({ method: "POST" })
  .validator((d: WeatherSyncInput) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: market, error: mErr } = await supabaseAdmin
      .from("markets")
      .select("id, weather, state, closes_at, resolved, outcomes")
      .eq("id", data.marketId)
      .single();

    if (mErr || !market || market.state !== "open" || !market.weather) {
      return { status: "unavailable" };
    }

    const weather = market.weather as Record<string, any>;
    const city = String(weather.city || "nairobi").toLowerCase().trim();
    const coords = CITY_COORDS[city] || CITY_COORDS["nairobi"]!;
    const metric = String(weather.metric || "precipitation").toLowerCase();
    const target = Number(weather.target || 0);

    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,precipitation,wind_speed_10m&timezone=Africa/Nairobi`
      );
      if (!res.ok) throw new Error(`Open-Meteo returned HTTP ${res.status}`);
      const json = await res.json();

      const curVal =
        metric === "temperature"
          ? json.current?.temperature_2m
          : metric === "wind"
          ? json.current?.wind_speed_10m
          : json.current?.precipitation;

      if (typeof curVal !== "number" || !Number.isFinite(curVal)) {
        return { status: "fetch_failed" };
      }

      const updatedWeather = {
        ...weather,
        current: curVal,
        lastFetchedAt: new Date().toISOString(),
      };

      // Check if target reached (e.g. rain target hit) -> Auto-settle
      if (target > 0 && curVal >= target && !market.resolved) {
        await supabaseAdmin.rpc("settle_market", {
          p_market_id: data.marketId,
          p_winning_outcome: "Yes",
        });
        await supabaseAdmin
          .from("markets")
          .update({ weather: updatedWeather as unknown as Json })
          .eq("id", data.marketId);

        return { status: "settled", current: curVal };
      }

      await supabaseAdmin
        .from("markets")
        .update({ weather: updatedWeather as unknown as Json })
        .eq("id", data.marketId);

      return { status: "updated", current: curVal };
    } catch (err: any) {
      return { status: "error", error: err.message };
    }
  });
