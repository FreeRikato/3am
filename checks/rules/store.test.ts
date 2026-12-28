import { describe, expect, test } from "vitest";
import { openRedis } from "@/game/online/redis";
import { createRedisStore } from "@/game/online/store";
import { createMemoryStore } from "@/game/store";
import { stateWith } from "../helpers";
import { startPretendRedis } from "../online/pretend-redis";

const debugOff = { debugLogging: false, releaseUndone: false };

const database = await startPretendRedis();
const stores = [
  { place: "in memory", open: createMemoryStore },
  { place: "online", open: () => (database.clear(), createRedisStore(openRedis(database))) },
];

describe.each(stores)("scaffold: saves $place", ({ open }) => {
  test("the latest save comes back", async () => {
    const store = open();
    await store.save(stateWith());
    await store.save(stateWith({ turn: 1, settings: debugOff }));
    expect(await store.load({ callId: "call-1" })).toEqual(stateWith({ turn: 1, settings: debugOff }));
  });

  test("an unknown call or turn loads nothing", async () => {
    const store = open();
    await store.save(stateWith());
    expect(await store.load({ callId: "call-2" })).toBeNull();
    expect(await store.load({ callId: "call-1", turn: 7 })).toBeNull();
  });

  test("a repeated turn is refused and changes nothing", async () => {
    const store = open();
    await store.save(stateWith({ turn: 1 }));
    expect(await store.save(stateWith({ turn: 1, settings: debugOff }))).toEqual({
      success: false,
      error: "repeated_turn",
    });
    expect(await store.load({ callId: "call-1" })).toEqual(stateWith({ turn: 1 }));
  });

  test("an old turn is refused and changes nothing", async () => {
    const store = open();
    await store.save(stateWith({ turn: 1 }));
    await store.save(stateWith({ turn: 3 }));
    expect(await store.save(stateWith({ turn: 2, settings: debugOff }))).toEqual({
      success: false,
      error: "old_turn",
    });
    expect(await store.load({ callId: "call-1" })).toEqual(stateWith({ turn: 3 }));
    expect(await store.load({ callId: "call-1", turn: 2 })).toBeNull();
  });

  test("two saves of one turn at once: only one gets in", async () => {
    const store = open();
    await store.save(stateWith());
    const results = await Promise.all([store.save(stateWith({ turn: 1 })), store.save(stateWith({ turn: 1 }))]);
    expect(results.filter((result) => result.success)).toHaveLength(1);
  });

  test("Rewind restores an earlier save and plays on as a new call", async () => {
    const store = open();
    await store.save(stateWith({ turn: 1 }));
    await store.save(stateWith({ turn: 2, settings: debugOff }));
    const earlier = await store.load({ callId: "call-1", turn: 1 });
    expect(earlier).toEqual(stateWith({ turn: 1 }));

    const rewound = stateWith({ ...earlier, callId: "call-1-again" });
    expect(await store.save(rewound)).toEqual({ success: true });
    expect(await store.save({ ...rewound, turn: 2 })).toEqual({ success: true });
    expect(await store.load({ callId: "call-1" })).toEqual(stateWith({ turn: 2, settings: debugOff }));
  });

  test("changing a loaded state does not change the save", async () => {
    const store = open();
    await store.save(stateWith());
    const loaded = await store.load({ callId: "call-1" });
    if (loaded) loaded.disk.logsGb = 0;
    expect(await store.load({ callId: "call-1" })).toEqual(stateWith());
  });
});
