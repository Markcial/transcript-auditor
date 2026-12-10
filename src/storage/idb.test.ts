import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { idbDelete, idbGet, idbSet } from "./idb";

describe("idb", () => {
  it("round-trips a value by key", async () => {
    expect(await idbSet("k1", { a: [1, 2, 3] })).toBe(true);
    expect(await idbGet("k1")).toEqual({ a: [1, 2, 3] });
  });
  it("returns undefined for a missing key", async () => {
    expect(await idbGet("nope")).toBeUndefined();
  });
  it("deletes a key", async () => {
    await idbSet("k2", 1);
    await idbDelete("k2");
    expect(await idbGet("k2")).toBeUndefined();
  });
  it("degrades (no throw) when the value cannot be stored", async () => {
    expect(await idbSet("bad", () => 1)).toBe(false); // functions are not cloneable
  });
});

describe("idb without indexedDB", () => {
  it("degrades when indexedDB is unavailable", async () => {
    const g = globalThis as { indexedDB?: IDBFactory };
    const orig = g.indexedDB;
    delete g.indexedDB;
    try {
      expect(await idbSet("x", 1)).toBe(false);
      expect(await idbGet("x")).toBeUndefined();
    } finally {
      g.indexedDB = orig;
    }
  });
});
