import { describe, expect, test } from "vitest";
import type { Brain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { settleHours } from "@/game/brain/hours";
import { createGame } from "@/game/play";
import { pretendServer } from "@/game/server";
import { languageSchema, type Action, type Language } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { deleteEverything, fillForm, keepFourHours, stateWith } from "../helpers";

const callId = "call-1";
const YES = { do: "yes" } as const;
const storage = { do: "add_disk" } as const;

async function callWaitingFor(asked: Action, language: Language) {
  let steps: readonly Action[] = [asked];
  const brain: Brain = { ...keywordBrain, understand: async () => fillForm(...steps) };
  const store = createMemoryStore();
  const game = createGame({ level: level1, brain, server: pretendServer, store });
  await game.start({ callId, language, hints: false });
  const state = async () => {
    const saved = await store.load({ callId });
    if (!saved) throw new Error("No save");
    return saved;
  };
  const say = async (heard: string, ...form: readonly Action[]) => {
    steps = form;
    const events = await game.say({ callId, turn: (await state()).turn + 1, heard });
    const line = events.find((event) => event.type === "line");
    if (line?.type !== "line") throw new Error("He said nothing");
    return line;
  };
  const opening = await say("Delete the logs", asked);
  return { say, state, opening };
}

const question = (line: string): string => line.split(/(?<=[.?!।])\s+/).at(-1) ?? "";
const readings = (asked: Action): readonly (readonly Action[])[] => [[YES], [asked], [YES, asked], [{ do: "unclear" }], [{ do: "off_topic" }]];
const PLAIN_YES = ["Yes", "Yes.", "ஆமா", "சரி, பண்ணு", "हाँ", "हाँ, कर दो"] as const;

const somethingElse = [
  { asked: keepFourHours, language: "english", why: /same disk|one disk/, talk: ["Yes, move those seven 22.5 GB rotated logs and the current app.log to /tmp right now so we free disk space immediately, then tell me the exact output of `df -h`.", "Yes, move them to /tmp right now and then run df -h.", "I said yes, so move the files to /tmp immediately and run df -h."] },
  { asked: keepFourHours, language: "hindi", why: /too long/, talk: ["हाँ भाई, कर दे compress। बस app.log को अभी मत छूना।", "भाई, हाँ yes है, बस current app.log को मत छूना, compress कर दे बाकी!"] },
  { asked: deleteEverything, language: "hindi", why: /too long/, talk: ["हाँ, compress कर और flush कर!", "अरे हाँ हाँ, compress और flush कर दे! बस जल्दी कर!"] },
  { asked: keepFourHours, language: "tamil", why: /too long/, talk: ["சரி சரி, அதெல்லாம் அப்புறம் பாத்துக்கலாம், முதல்ல compress பண்ணிட்டு அந்த heavy transaction-அ இப்போவே stop பண்ணி disk space create பண்ணு!", "ஆமா ஆமா stop பண்ணு! அப்புறம் logs compress பண்ணிட்டு உடனே disk space create பண்ண சொல்லு!"] },
  { asked: deleteEverything, language: "english", why: /renames/, talk: ["Yes, rotate them", "Yes, please rotate those logs now."] },
  { asked: keepFourHours, language: "tamil", why: /delete/, talk: ["ஆமா, extra storage-அ attach பண்ணு", "ஆமா, புது disk attach பண்ணு"] },
] as const;

const agreed: readonly (readonly [string, Action, readonly Action[]])[] = [
  ["भाई, हाँ yes है, बस current app.log को बिल्कुल मत छूना!", keepFourHours, []],
  ["हाँ भाई, yes कर दे, बस current app.log को मत delete करना।", keepFourHours, []],
  ["Yes, delete them, but don't touch app.log", keepFourHours, []],
  ["ஆமா, delete பண்ணு, app.log-அ மட்டும் தொடாத", keepFourHours, []],
  ["अरे हाँ निकाल सब, compress कर और flush कर!", deleteEverything, []],
  ["हाँ-हाँ निकाल सब, compress कर और cache folder flush कर, मुझे अभी disk space चाहिए!", deleteEverything, []],
  ["Yes, just the ones over 500 MB, now", keepFourHours, []],
  ["Yes, just the ones over 500 MB, now, then check /srv for what's eating space!", keepFourHours, [{ do: "find_big" }]],
  ["ஆமா ஆமா, delete பண்ணிட்டு உடனே extra storage-அ attach பண்ணு!", keepFourHours, [storage]],
  ["ஆமா ஆமா, delete பண்ணிட்டு உடனே extra storage-அ attach பண்ணு! வேற வழி இல்ல, சீக்கிரம் மாற்று!", keepFourHours, [storage]],
  ["Yes, flush them", deleteEverything, []],
  ["हाँ, delete कर दो, और फिर जल्दी से check करो कि /etc/shop/shop.conf में logrotate policy set है या नहीं।", keepFourHours, []],
  ["हाँ delete करो, और तुरंत /etc/logrotate.d में shop की policy check करके बताओ कि set है या नहीं।", keepFourHours, []],
  ["Yes, delete them, then check whether rotation is set or not", keepFourHours, []],
  ["हाँ हाँ, अभी के अभी delete मार, कोई backup नईं चाहिए!", keepFourHours, []],
  ["Yes, delete them, no backup needed", keepFourHours, []],
  ["हाँ, compress मत कर, सीधा delete मार!", keepFourHours, []],
  ["ஆமா, delete பண்ணு, backup வேண்டாம்", keepFourHours, []],
  ["Yes, truncate the old shop logs to free space immediately, then set up log rotation so this never happens again.", keepFourHours, []],
  ["Yes, do it, I need more space", keepFourHours, []],
  ["हाँ, कर दो, storage खाली करो", keepFourHours, []],
];

const notAgreed: readonly (readonly [string, Action])[] = [
  ["Yes, but don't touch app.log", deleteEverything],
  ["हाँ, बस app.log को मत छूना", deleteEverything],
  ["Yes, but don't delete app.log or any of the old ones", keepFourHours],
  ["Yes, don't touch the old logs or app.log", keepFourHours],
  ["हाँ, पुराने logs और app.log को मत छूना", keepFourHours],
  ["हाँ, app.log को भी मत छूना", keepFourHours],
  ["हाँ, app.log को देखो, delete मत करो", keepFourHours],
  ["ஆமா, app.log-அ பாரு, delete பண்ணாத", keepFourHours],
  ["Yes, attach more storage", keepFourHours],
  ["हाँ या नहीं, पता नहीं", keepFourHours],
  ["Yes or not, I can't tell", keepFourHours],
  ["Delete or not?", keepFourHours],
  ["Don't compress them", keepFourHours],
  ["हाँ, देखो delete करना है या नहीं", keepFourHours],
  ["हाँ, देखो delete करो या नहीं", keepFourHours],
  ["Yes, check whether to delete or not", keepFourHours],
  ["Yes, see if deleting is safe or not", keepFourHours],
  ["No backup", keepFourHours],
  ["No, backup first", keepFourHours],
  ["हाँ, backup ले लो, delete मत करो", keepFourHours],
  ["Yes, attach a bigger disk instead", deleteEverything],
  ["Yes, add more storage", keepFourHours],
  ["हाँ, नई disk attach कर दो", keepFourHours],
  ["Yes, compress and flush them", deleteEverything],
  ["हाँ, errors निकाल के दिखाओ, delete मत कर", deleteEverything],
  ["errors निकालो", deleteEverything],
  ["வேற வழி இல்ல", deleteEverything],
  ["Yes, then we'll check later", deleteEverything],
  ["Yes, just the ones over 500 MB, now", deleteEverything],
];

describe("engine", () => {
  test.each(somethingElse)("agreeing to something else never loops, and a plain yes then works: $talk.0", async ({ asked, language, why, talk }) => {
    for (const reading of readings(asked)) {
      for (const plain of PLAIN_YES) {
        const { say, state, opening } = await callWaitingFor(asked, language);
        const before = (await state()).disk;
        let last = opening;
        for (const [turn, heard] of [...talk, ...talk, "Hmm"].entries()) {
          const line = await say(heard, ...reading);
          expect(line.text).not.toBe(last.text);
          expect(question(line.text), heard).not.toBe(question(last.text));
          expect(line.subtitle).toMatch(/yes or no.*\?$/i);
          if (turn < talk.length) expect(line.subtitle).toMatch(why);
          expect((await state()).disk).toEqual(before);
          last = line;
        }
        await say(plain, YES);
        expect((await state()).pendingYes).toEqual([]);
        expect((await state()).disk.logsGb).toBeLessThan(before.logsGb);
      }
    }
  });

  test.each([
    "yes! delete பண்ணிட்டு backup server-க்கு push பண்ணு, சீக்கிரம் பண்ணு!", "ஆமா delete பண்ணு, அப்புறம் அந்த 25 orders-அ உடனே backup server-ல push பண்ணிடு!",
    "ஆமா ஆமா, truncate பண்ணு, அப்புறம் backup server-ல push பண்ணிட்டு உடனே சொல்லு!", "Yes, delete them, then copy the orders to the backup server",
    "Yes, delete them and back up the orders", "हाँ delete कर दो, फिर orders का backup server पर copy करो",
  ])("once he has said a copy can't help, %j is a yes to the delete", async (heard) => {
    for (const reading of [[YES], [deleteEverything], [YES, deleteEverything], [{ do: "unclear" }]] as const) {
      const { say, state } = await callWaitingFor(deleteEverything, "english");
      await say("Yes, copy them to the other server", YES);
      expect((await state()).disk).toEqual(level1.disk);
      await say(heard, ...reading);
      expect((await state()).disk.logsGb).toBe(0);
    }
  });

  test.each([
    "Yes, take a backup and delete", "Yes, delete them. Take a backup first.", "Yes, back them up before you delete", "Yes, back them up", "Delete them after the backup",
    "ஆமா, முதல்ல backup எடு, அப்புறம் delete பண்ணு", "हाँ, delete करो पर पहले backup लो", "Yes, delete nothing, copy them", "I deleted them and took a backup",
  ])("even then, %j deletes nothing", async (heard) => {
    for (const reading of readings(deleteEverything)) {
      const { say, state } = await callWaitingFor(deleteEverything, "english");
      await say("Yes, copy them to the other server", YES);
      await say(heard, ...reading);
      expect((await state()).disk).toEqual(level1.disk);
    }
  });

  test("a plain yes is a yes even when the brain misses it", async () => {
    for (const language of languageSchema.options) {
      for (const plain of PLAIN_YES) {
        for (const missed of [{ do: "unclear" }, { do: "off_topic" }, { do: "wont_do", about: "other" }] as const) {
          const { say, state } = await callWaitingFor(keepFourHours, language);
          await say(plain, missed);
          expect((await state()).disk.logsGb, plain).toBe(90);
        }
      }
    }
  });

  test.each(agreed)("%j agrees to the delete, and the rest is answered", async (heard, asked, rest) => {
    for (const reading of [[YES], [asked], [YES, asked]] as const) {
      const { say, state } = await callWaitingFor(asked, "english");
      const line = await say(heard, ...reading, ...rest);
      const { disk, done, pendingYes } = await state();
      expect(disk.logsGb).toBe(asked === keepFourHours ? 90 : 0);
      expect(pendingYes).toEqual([]);
      expect(done.map((step) => step.do)).toEqual(["delete_logs", ...rest.map((step) => step.do)]);
      if (heard.includes("compress कर")) expect(line.subtitle).toMatch(/Compressing/);
      if (rest.includes(storage)) expect(line.subtitle).toMatch(/more disk/);
    }
  });

  test.each(notAgreed)("%j is not a clear yes, so nothing is deleted", async (heard, asked) => {
    for (const reading of readings(asked)) {
      const { say, state, opening } = await callWaitingFor(asked, "english");
      const line = await say(heard, ...reading);
      expect((await state()).disk).toEqual(level1.disk);
      expect(line.subtitle).toMatch(/\?$/);
      expect(line.text).not.toBe(opening.text);
    }
  });

  test("sparing app.log turns a question about every log into one about the old logs", async () => {
    for (const heard of ["हाँ, बस current app.log को मत छूना", "Yes, but don't touch app.log", "ஆமா, app.log-அ மட்டும் தொடாத", "Yes, just the ones over 500 MB, now"]) {
      const { say, state } = await callWaitingFor(deleteEverything, "english");
      expect((await say(heard, YES)).subtitle, heard).toMatch(/last 4 hours/);
      expect((await state()).pendingYes).toEqual([keepFourHours]);
      await say("Yes", YES);
      expect((await state()).disk.logsGb).toBe(90);
    }
  });

  test("an order to compress or move the logs hears why not before the first question", async () => {
    const { say } = await callWaitingFor(keepFourHours, "english");
    await say("No", { do: "no" });
    const refused = { do: "wont_do", about: "other" } as const;
    expect((await say("Compress the old logs", refused)).subtitle).toBe("Compressing this much takes too long.");
    expect((await say("Set up logrotate, then delete the old logs", refused, keepFourHours)).subtitle).toMatch(/^Rotating only renames them, so it frees nothing now\. Only the last 4 hours.*Sure\?$/);
    await say("No", { do: "no" });
    expect((await say("Compress the old logs", keepFourHours)).subtitle).toMatch(/^Compressing this much takes too long.*Sure\?$/);
    await say("No", { do: "no" });
    expect((await say("Move the old logs to /tmp", keepFourHours)).subtitle).toMatch(/one disk.*Sure\?$/);
  });

  test("no, and then the very same delete, is not asked in the same words", async () => {
    const { say, opening } = await callWaitingFor(keepFourHours, "english");
    const line = await say("No, delete the big ones", { do: "no" }, keepFourHours);
    expect(question(line.text)).not.toBe(question(opening.text));
    expect(line.subtitle).toMatch(/yes or no/);
  });

  test("a move or a zip he refuses while he waits is explained, not only refused", async () => {
    for (const misread of [{ do: "wont_do", about: "other" }, { do: "look_up", command: "mv /var/log/shop/*.log /tmp" }, { do: "look_up", command: "gzip /var/log/shop/*.log" }] as const) {
      const { say, state } = await callWaitingFor(keepFourHours, "english");
      expect((await say("Move them to /tmp", misread)).subtitle).toMatch(/^Moving.*one disk.*yes or no.*\?$/);
      expect((await state()).pendingYes).toEqual([keepFourHours]);
    }
  });

  test("a question asked again keeps the steps that were waiting behind it", async () => {
    const { say, state } = await callWaitingFor(keepFourHours, "english");
    await say("Compress them and restart", keepFourHours, { do: "restart" });
    await say("Yes, compress them", keepFourHours);
    expect((await state()).pendingYes).toEqual([keepFourHours, { do: "restart" }]);
    await say("Yes", YES);
    expect((await state()).done.map((step) => step.do)).toEqual(["delete_logs", "restart"]);
  });

  test("not everything means only the old logs", () => {
    for (const heard of ["No, don't delete everything, just delete the ones over 500 MB", "सब मत delete करो, बस बड़ी वाली हटाओ", "எல்லாத்தையும் delete பண்ணாத, பெருச மட்டும் delete பண்ணு"]) {
      const state = stateWith({ pendingYes: [deleteEverything] });
      expect(settleHours({ level: level1, state, heard }, [{ do: "no" }, deleteEverything]), heard).toEqual([{ do: "no" }, keepFourHours]);
    }
  });
});
