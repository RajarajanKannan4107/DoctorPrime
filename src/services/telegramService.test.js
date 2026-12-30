import { describe, expect, it } from "vitest";
import {
  buildTelegramJoinLink,
  getBotUsername,
  getTelegramStatusInfo,
  isJoinTokenExpired,
} from "./telegramService";

describe("telegramService", () => {
  it("normalizes Telegram status labels and badge classes", () => {
    expect(getTelegramStatusInfo({ telegram_status: "joined" })).toEqual({
      key: "joined",
      label: "Joined",
      badgeClass: "badge-emerald",
    });
    expect(getTelegramStatusInfo({ telegram_status: "stopped" })).toEqual({
      key: "stopped",
      label: "Stopped",
      badgeClass: "badge-rose",
    });
    expect(getTelegramStatusInfo({ telegram_status: "not_joined" })).toEqual({
      key: "not_joined",
      label: "Not joined",
      badgeClass: "badge-amber",
    });
    expect(getTelegramStatusInfo({ telegram_status: "not_joined", telegram_chat_id: "123456" })).toEqual({
      key: "joined",
      label: "Joined",
      badgeClass: "badge-emerald",
    });
    expect(getTelegramStatusInfo({ telegram_status: "connected" }).key).toBe("joined");
    expect(
      getTelegramStatusInfo({
        telegram_status: "stopped",
        telegram_chat_id: "123456",
        telegram_stopped_at: "2026-12-28T10:00:00Z",
        telegram_joined_at: "2026-12-29T10:00:00Z",
      }).key
    ).toBe("joined");
    expect(getTelegramStatusInfo(null).label).toBe("Not joined");
  });

  it("checks join token expiration accurately", () => {
    expect(isJoinTokenExpired(null)).toBe(true);
    expect(isJoinTokenExpired("invalid-date")).toBe(true);
    expect(isJoinTokenExpired(new Date(Date.now() - 60_000).toISOString())).toBe(true);
    expect(isJoinTokenExpired(new Date(Date.now() + 60_000).toISOString())).toBe(false);
  });

  it("builds Telegram deep links using the configured bot username", () => {
    expect(getBotUsername()).toBe("doctorprime4107bot");
    expect(buildTelegramJoinLink("abc123")).toBe("https://t.me/doctorprime4107bot?start=abc123");
    expect(buildTelegramJoinLink("")).toBe("");
  });
});
