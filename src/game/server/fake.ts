import type { PretendServer } from "./index";

export const fakeServer: PretendServer = {
  run: async ({ state, action }) => ({ state, command: `fake ${action.do}`, output: "ok" }),
};
