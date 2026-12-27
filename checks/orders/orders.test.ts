import { describe, expect, test } from "vitest";
import { actionNames } from "@/game/shapes";
import { heldOutOrders } from "./held-out";
import { orderSchema } from "./order";
import { orders } from "./orders";

const all = [...orders, ...heldOutOrders];

describe("scaffold", () => {
  test("every order has a valid expected form", () => {
    for (const order of all) expect(orderSchema.safeParse(order).success, order.text).toBe(true);
  });

  test("no order appears twice, so the held-out set stays separate", () => {
    expect(new Set(all.map((order) => order.text)).size).toBe(all.length);
  });

  test("every action has at least one order", () => {
    expect(new Set(all.flatMap((order) => order.expected.map((step) => step.do)))).toEqual(new Set(actionNames));
  });

  test("every line with Tamil or Hindi script is marked for a native speaker", () => {
    const unmarked = all.filter(
      (order) => /[\p{Script=Tamil}\p{Script=Devanagari}]/u.test(order.text) && order.nativeCheck === "not needed",
    );
    expect(unmarked).toEqual([]);
  });
});
