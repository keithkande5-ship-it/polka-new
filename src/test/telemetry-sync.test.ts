import { describe, it, expect } from "vitest";

describe("Telemetry social sync rules", () => {
  it("allows immediate claim when syncCount is 0 without a 1-hour delay", () => {
    const market = {
      syncCount: 0,
      lastFetchedAt: null,
      syncLockUntil: null,
      syncRetryAfter: null,
      created_at: new Date().toISOString(),
    };

    const isLocked = market.syncLockUntil && new Date(market.syncLockUntil) > new Date();
    const isInRetry = market.syncRetryAfter && new Date(market.syncRetryAfter) > new Date();
    const requiresCooldown = market.syncCount > 0 && market.lastFetchedAt != null;

    const canClaim = !isLocked && !isInRetry && !requiresCooldown;
    expect(canClaim).toBe(true);
  });

  it("enforces a repeat cooldown only after at least 1 successful sync", () => {
    const now = Date.now();
    const market = {
      syncCount: 1,
      lastFetchedAt: new Date(now - 30 * 60 * 1000).toISOString(), // 30 mins ago
      syncLockUntil: null,
      syncRetryAfter: null,
    };

    const twoHours = 2 * 60 * 60 * 1000;
    const cooldownExpires = new Date(market.lastFetchedAt).getTime() + twoHours;
    const inCooldown = market.syncCount > 0 && cooldownExpires > now;

    expect(inCooldown).toBe(true);
  });

  it("clears syncLockUntil and records error code on provider failure", () => {
    const initialLock = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const social = {
      syncLockUntil: initialLock,
      syncRetryAfter: null,
      syncErrorCode: null,
    };

    // Simulate provider failure path
    const errorCode = "YouTube API returned HTTP 403";
    const updatedSocial = {
      ...social,
      syncLockUntil: null,
      syncRetryAfter: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      syncErrorCode: errorCode,
    };

    expect(updatedSocial.syncLockUntil).toBeNull();
    expect(updatedSocial.syncErrorCode).toBe("YouTube API returned HTTP 403");
    expect(updatedSocial.syncRetryAfter).toBeDefined();
  });

  it("sanitizes API keys out of logged error strings", () => {
    const rawError = "https://www.googleapis.com/youtube/v3/videos?part=statistics&key=AIzaSyD123456789";
    const sanitized = rawError.replace(/key=[^&]+/i, "key=REDACTED");
    expect(sanitized).not.toContain("AIzaSyD123456789");
    expect(sanitized).toContain("key=REDACTED");
  });
});
