import { describe, expect, test, vi } from "vitest";
import { SarvamProblem } from "@/game/sarvam/client";
import { MAIN_LANGUAGES, type MainLanguage } from "@/game/shapes/talk";
import { FIXES, looksIn, madeFormSchema, PLACES, type MadeForm } from "@/game/shapes/made";
import { nextHint } from "@/game/stories/facts";
import { checkForm, createLevelMaker } from "@/game/stories/maker";
import { exampleDraft } from "@/game/stories/maker-example";
import { winsOnHints } from "@/game/stories/win";
import { storyFromForm } from "@/levels/made";
import { stories, storyIn } from "@/levels/stories";
import { HANG_UP, MADE_ID, setUp } from "./helpers";

const draftIn = (language: MainLanguage) => ({ ...exampleDraft(language), cause: "The certificate of the shop ran out, so the bank refused every payment." });
const draft = draftIn("english");
const formIn = (language: MadeForm["language"]): MadeForm => ({ language, ...draftIn(language) });
const said = (english: string) => ({ english, spoken: english });

const open = (language: MadeForm["language"] = "english") => {
  const made = formIn(language);
  const story = storyFromForm(made);
  return { story, game: setUp(story, { language, made }) };
};

async function followHints({ story, game }: ReturnType<typeof open>, language: MadeForm["language"], callId = "call-1") {
  let result = await game.play([], callId);
  for (let turn = 0; turn < 12 && (result.state.outcome === null || result.state.outcome === "second_call"); turn += 1) {
    if (result.state.outcome === "second_call") await game.ask({ do: "pick_up_again", callId });
    const state = await game.latest(callId);
    result = await game.play([state.pendingYes.length > 0 ? "Yes" : (nextHint({ story, state })?.say[language] ?? "")], callId);
  }
  return result;
}

describe.each(MAIN_LANGUAGES)("a made level in %s", (language) => {
  test("is won with three stars by saying only the hints, and the form is saved with the call", async () => {
    const level = open(language);
    const { last, state, review } = await followHints(level, language);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(state).toMatchObject({ levelId: "made", language, part: 1, made: formIn(language) });
    expect(storyIn(state)).toEqual(level.story);
    expect(review?.report.whatBroke).toContain("certificate");
  });

  test("the tempting fix rings the phone again, and the second call can be won", async () => {
    const level = open(language);
    const first = await level.game.play(["Restart the app"]);
    expect(first.last).toMatchObject({ outcome: "second_call", stars: 1 });
    const { last, state } = await followHints(level, language);
    expect(state).toMatchObject({ part: 2, made: formIn(language) });
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
  });
});

test("the language of the made level wins over the language that was asked for", async () => {
  const made = formIn("tamil");
  const game = setUp(storyFromForm(made), { language: "odia", made });
  expect((await game.play([])).state.language).toBe("tamil");
});

test("rewind works in a made level", async () => {
  const { game } = open();
  const lost = await game.play(["Check the error logs", HANG_UP]);
  const back = await game.ask({ do: "rewind", callId: "call-2", from: { callId: "call-1", turn: lost.state.turn } });
  expect(back.find((event) => event.type === "state")).toMatchObject({ state: { levelId: "made", outcome: null, made: { language: "english" } } });
  expect((await game.play(["Renew the certificate", "Yes"], "call-2")).last).toMatchObject({ outcome: "won", stars: 3 });
});

test("a made level that is gone says so and starts nothing", async () => {
  const game = setUp(storyFromForm(formIn("english")));
  const events = await game.ask({ do: "start", callId: "call-9", language: "english", hints: true, madeId: MADE_ID });
  expect(events).toMatchObject([{ type: "error", problem: "no_level" }]);
  expect(await game.store.load({ callId: "call-9" })).toBeNull();
});

test("every mix of places and fixes can be won in both calls", async () => {
  const { first, second, third } = draft.looks;
  for (const [index, where] of PLACES.entries()) {
    for (const [at, how] of FIXES.entries()) {
      const place = (steps: number) => PLACES[(index + steps) % PLACES.length] ?? "logs";
      const looks = { first: { ...first, where }, second: { ...second, where: place(1) }, third: { ...third, where: place(2) } };
      const form = madeFormSchema.parse({ language: "english", ...draft, looks, tempting: { ...draft.tempting, how }, real: { ...draft.real, how: FIXES[(at + 1) % FIXES.length] } });
      expect([where, how, await winsOnHints(storyFromForm(form), "english")]).toEqual([where, how, true]);
    }
  }
});

test("handmade levels never clash with a made one", () => {
  expect(Object.values(stories).map(({ id }) => id)).toEqual(["level-2", "level-3"]);
  expect(looksIn(draft)).toHaveLength(3);
});

const BROKEN: Record<string, unknown> = {
  "not JSON": "Sure! Here is your level",
  "nothing at all": null,
  "a missing line": { ...draft, opening: undefined },
  "an extra field": { ...draft, run: "rm -rf /" },
  "a line that is too long": { ...draft, opening: "so ".repeat(90) },
  "an empty line": { ...draft, problem: said("   ") },
  "the same place twice": { ...draft, looks: { ...draft.looks, second: { ...draft.looks.second, where: draft.looks.first.where } } },
  "the same fix twice": { ...draft, real: { ...draft.real, how: draft.tempting.how } },
  "the same order twice": { ...draft, looks: { ...draft.looks, second: { ...draft.looks.second, order: draft.looks.first.order } } },
  "an unknown fix": { ...draft, real: { ...draft.real, how: "delete_everything" } },
  "a line that names a teammate": { ...draft, problem: said("Selvam says that every payment fails") },
  "a copy of the example": exampleDraft("english"),
  "a fix that nobody could order": { ...draft, real: { ...draft.real, order: said("Yes") } },
};
const answerFrom = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

describe("what the AI may return", () => {
  test.each(Object.entries(BROKEN))("%s is refused twice, and then there is no made level", async (_, value) => {
    const chat = vi.fn(async () => answerFrom(value));
    expect(await createLevelMaker({ sarvam: { chat } }).make({ language: "english" })).toBeNull();
    expect(chat).toHaveBeenCalledTimes(2);
  });

  test("English letters in a Tamil level are refused", async () => {
    expect(await checkForm(JSON.stringify(draft), "tamil")).toMatchObject({ success: false });
    expect(await checkForm(JSON.stringify(draftIn("tamil")), "tamil")).toMatchObject({ success: true });
  });

  test("the second try is told why the first was refused, and can still win", async () => {
    const chat = vi.fn().mockResolvedValueOnce("{}").mockResolvedValueOnce(JSON.stringify(draft));
    expect(await createLevelMaker({ sarvam: { chat } }).make({ language: "english" })).toEqual(formIn("english"));
    expect(JSON.stringify(chat.mock.calls[1])).toContain("your_last_form_was_refused_because");
  });

  test("curly brackets and odd characters are cleaned, never filled in or run", async () => {
    const output = 'ERROR {"order": 12}\u0000 {meter}\n<script>alert(1)</script>\n$(reboot)';
    const messy = { ...draft, looks: { ...draft.looks, first: { ...draft.looks.first, output } } };
    const checked = await checkForm(JSON.stringify(messy), "english");
    if (!checked.success) throw new Error(checked.error);
    const { events } = await setUp(storyFromForm(checked.data), { made: checked.data }).play(["Check the error logs"]);
    expect(events.find((event) => event.type === "screen")).toMatchObject({
      command: "tail -n 5 /var/log/shop/app.log",
      output: 'ERROR ("order": 12)  (meter)\n<script>alert(1)</script>\n$(reboot)',
      page: null,
    });
  });

  test("a slow or missing Sarvam gives no level, and a used-up purse says so at once", async () => {
    const down = vi.fn(async () => Promise.reject(new SarvamProblem("down")));
    expect(await createLevelMaker({ sarvam: { chat: down } }).make({ language: "hindi" })).toBeNull();
    expect(down).toHaveBeenCalledTimes(2);
    const cap = vi.fn(async () => Promise.reject(new SarvamProblem("cap")));
    await expect(createLevelMaker({ sarvam: { chat: cap } }).make({ language: "hindi" })).rejects.toThrow(SarvamProblem);
    expect(cap).toHaveBeenCalledTimes(1);
    const leaving = AbortSignal.abort();
    expect(await createLevelMaker({ sarvam: { chat: down } }).make({ language: "hindi", signal: leaving })).toBeNull();
    expect(down).toHaveBeenCalledTimes(2);
  });
});
