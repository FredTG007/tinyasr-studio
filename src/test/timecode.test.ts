import { describe, expect, it } from "vitest";
import { clockTime, shortTime, srtTime, vttTime } from "../lib/timecode";

describe("timecodes", () => {
  it("formats SRT with comma millis", () => {
    expect(srtTime(0)).toBe("00:00:00,000");
    expect(srtTime(62.345)).toBe("00:01:02,345");
    expect(srtTime(3723.0004)).toBe("01:02:03,000");
  });
  it("formats VTT with dot millis", () => { expect(vttTime(1.5)).toBe("00:00:01.500"); expect(vttTime(59.9996)).toBe("00:01:00.000"); });
  it("rounds and clamps", () => { expect(srtTime(-3)).toBe("00:00:00,000"); expect(srtTime(NaN)).toBe("00:00:00,000"); expect(srtTime(0.0015)).toBe("00:00:00,002"); });
  it("formats studio clocks", () => {
    expect(clockTime(65.43)).toBe("01:05.43");
    expect(clockTime(3661)).toBe("1:01:01.00");
    expect(shortTime(12.9)).toBe("00:12");
    expect(shortTime(3600)).toBe("1:00:00");
  });
});
