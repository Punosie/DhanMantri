import { beforeEach, expect, test } from "vitest";
import { sync, userData } from "../src/lib/userData";

const trade = (id, symbol = "TCS.NS") => ({ id, symbol, date: "2024-01-01", quantity: 1, price: 1 });

/** The account side of sync, with the same revision rule as the API. */
const account = (stored = { rev: 0, watchlist: [], trades: [] }) => ({
  stored,
  saves: 0,
  async load() { return structuredClone(this.stored); },
  async save({ rev, ...data }) {
    this.saves += 1;
    if (rev !== this.stored.rev) return { conflict: true, data: structuredClone(this.stored) };
    this.stored = { ...structuredClone(data), rev: rev + 1 };
    return structuredClone(this.stored);
  },
});

beforeEach(() => userData.clear());

test("the first sign-in keeps both the browser's and the account's data", async () => {
  userData.toggleWatch("TCS.NS");
  userData.addTrade({ symbol: "INFY.NS", date: "2024-01-01", quantity: 1, price: 1 });
  const remote = account({ rev: 4, watchlist: ["ITC.NS"], trades: [trade("remote")] });
  await sync("me", remote);
  expect(userData.get().watchlist.sort()).toEqual(["ITC.NS", "TCS.NS"]);
  expect(remote.stored.trades).toHaveLength(2);
  expect(remote.stored.rev).toBe(5);
  expect(userData.get()).toMatchObject({ uid: "me", dirty: false, rev: 5 });
});

test("signing in with an empty browser loads the account without saving", async () => {
  const remote = account({ rev: 2, watchlist: ["ITC.NS"], trades: [] });
  await sync("me", remote);
  expect(userData.get().watchlist).toEqual(["ITC.NS"]);
  expect(remote.saves).toBe(0);
});

test("a removal on another device stays removed", async () => {
  const remote = account({ rev: 1, watchlist: ["ITC.NS", "TCS.NS"], trades: [] });
  await sync("me", remote);
  remote.stored = { rev: 2, watchlist: ["ITC.NS"], trades: [] };
  await sync("me", remote);
  expect(userData.get().watchlist).toEqual(["ITC.NS"]);
});

test("a removal here is saved", async () => {
  const remote = account({ rev: 1, watchlist: ["ITC.NS"], trades: [] });
  await sync("me", remote);
  userData.toggleWatch("ITC.NS");
  await sync("me", remote);
  expect(remote.stored.watchlist).toEqual([]);
});

test("changes on two devices are combined", async () => {
  const remote = account({ rev: 1, watchlist: [], trades: [] });
  await sync("me", remote);
  remote.stored = { rev: 2, watchlist: ["ITC.NS"], trades: [] };
  userData.toggleWatch("TCS.NS");
  await sync("me", remote);
  expect(remote.stored.watchlist.sort()).toEqual(["ITC.NS", "TCS.NS"]);
  expect(userData.get().dirty).toBe(false);
});

test("an edit made while saving is kept for the next save", async () => {
  const remote = account();
  await sync("me", remote);
  userData.toggleWatch("TCS.NS");
  const save = remote.save.bind(remote);
  remote.save = async (body) => { userData.toggleWatch("ITC.NS"); return save(body); };
  await sync("me", remote);
  expect(userData.get()).toMatchObject({ watchlist: ["TCS.NS", "ITC.NS"], dirty: true });
});

test("another person's data is never mixed in", async () => {
  await sync("first", account({ rev: 1, watchlist: ["ITC.NS"], trades: [] }));
  const second = account({ rev: 1, watchlist: ["TCS.NS"], trades: [] });
  await sync("second", second);
  expect(userData.get().watchlist).toEqual(["TCS.NS"]);
  expect(second.stored.watchlist).toEqual(["TCS.NS"]);
});
