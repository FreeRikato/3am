import { looksIn, type Fix, type MadeForm, type Place } from "@/game/shapes/made";
import { plainWords, stepIn } from "@/game/stories/brain";
import { storySchema, type Story, type StoryInput } from "@/game/stories/form";
import type { Words } from "./words";

const LOOKS: Readonly<Record<Place, { readonly command: string; readonly heardAs: readonly string[] }>> = {
  logs: { command: "tail -n 5 /var/log/shop/app.log", heardAs: ["log", "logs", "error", "errors"] },
  database: { command: "shop-check database", heardAs: ["database", "check database"] },
  queue: { command: "shop-check queue", heardAs: ["queue", "jobs", "backlog"] },
  payments: { command: "shop-check payments", heardAs: ["payment", "payments", "check payments"] },
  network: { command: "shop-check network", heardAs: ["network", "dns", "domain"] },
  certificate: { command: "shop-check certificate", heardAs: ["certificate", "certificates", "ssl"] },
  settings: { command: "shop-check settings", heardAs: ["setting", "settings", "config"] },
  releases: { command: "shop-check releases", heardAs: ["release", "releases", "deploy", "what changed"] },
  alerts: { command: "shop-check alerts", heardAs: ["alert", "alerts", "graph", "graphs"] },
  server: { command: "uptime && free -h", heardAs: ["cpu", "memory", "server", "check server"] },
};

const FIXES: Readonly<Record<Fix, { readonly command: string; readonly heardAs: readonly string[] }>> = {
  restart: { command: "sudo systemctl restart shop", heardAs: ["restart", "reboot", "restart app", "restart server", "restart database"] },
  undo_release: { command: "sudo shop-release previous", heardAs: ["undo", "undo release", "roll back", "roll back release", "rollback", "revert", "old version"] },
  change_setting: { command: "sudo shop-settings apply", heardAs: ["change setting", "fix setting", "change config", "fix config"] },
  renew: { command: "sudo shop-renew", heardAs: ["renew", "renew certificate", "new certificate", "new key"] },
  clear_queue: { command: "sudo shop-queue clear", heardAs: ["clear queue", "empty queue", "clear jobs"] },
  add_servers: { command: "sudo shop-servers add", heardAs: ["add server", "add servers", "more servers", "bigger server"] },
  switch_over: { command: "sudo shop-switch backup", heardAs: ["switch over", "switch database", "switch server", "use backup"] },
  block_traffic: { command: "sudo shop-traffic block", heardAs: ["block", "block traffic", "stop traffic"] },
};

const WHY = ["Something is broken. Look before you touch.", "That is one clue. Look a little deeper.", "Something caused this. Find out what."] as const;
const MOST_LINES = 6;
const WIDEST = 110;
const onScreen = (output: string): string =>
  output
    .split("\n")
    .slice(0, MOST_LINES)
    .map((row) => row.slice(0, WIDEST))
    .join("\n");

export const madeScreen = {
  choice: "Made for you",
  calling: "The shop’s app is broken.",
  callingAgain: "It is breaking again.",
  counter: [
    { when: [{ fact: "broken", is: true }], small: "App broken for", big: "{minutes} minutes", isGood: false },
    { when: [{ fact: "cause", is: true }], small: "Errors a minute", big: "{meter}", isGood: false },
    { when: [], small: "The app is", big: "working", isGood: true },
  ],
  endings: {
    none: { title: "The app is still broken", next: "One star needs the app working when the call ends." },
    one: { title: "It will break again", next: "Two stars need the cause fixed. It is still there." },
    two: { title: "Fixed, but at a price", next: "Three stars need a fix that hurts nobody." },
    three: { title: "Fixed for good", next: "The cause is gone, and nobody was hurt." },
  },
} as const satisfies StoryInput["screen"];

type Said = MadeForm["problem"];

function build(form: MadeForm): StoryInput {
  const words = ({ english, spoken }: Said): Words => (form.language === "english" ? { tamil: english, hindi: english, english } : { tamil: spoken, hindi: spoken, english });
  const selvam = (says: Words) => ({ who: "selvam", says }) as const;
  const phrases = (known: readonly string[], { english }: Said): string[] => {
    const own = plainWords(english).replace(/[^a-z0-9 ]+/g, " ").replace(/ +/g, " ").trim();
    return [...new Set([...known, ...(own === "" ? [] : [own])])];
  };
  const look = ({ where, output, order, says }: MadeForm["looks"]["first"], index: number): StoryInput["steps"][number] => {
    const { command, heardAs } = LOOKS[where];
    return {
      id: `look_${where}`,
      kind: "look",
      about: `look at the ${where}: ${order.english}`,
      heardAs: phrases(heardAs, order),
      results: [
        { when: [{ fact: "cause", is: true }], screen: { command, output: onScreen(output), page: null }, showsCause: index === looks.length - 1, says: [selvam(words(says))] },
        { when: [], screen: { command, output: "all normal", page: null }, says: [selvam({ english: "That looks normal now.", tamil: "இப்போ அது normal-ஆ இருக்கு.", hindi: "अब वो normal दिख रहा है।" })] },
      ],
    };
  };
  const { tempting, real } = form;
  const looks = looksIn(form);
  return {
    version: 1,
    id: "made",
    title: form.title,
    cause: form.cause,
    startsAt: "02:47",
    minutesPerTurn: 2,
    brokenMinutesBefore: 20,
    ordersPerMinute: 5,
    scoredMinutes: 120,
    facts: {
      broken: { means: "Customers cannot order", atStart: true, breaksTheApp: true, isTheCause: false },
      cause: { means: form.cause, atStart: true, breaksTheApp: false, isTheCause: true },
    },
    meter: { counts: "errors a minute", history: [2, 3, 31, 74, 100], minutesBetween: 11, atStart: 100, most: 100, perMinute: 2, growsWhile: "cause" },
    opening: [
      { who: "karthik", says: form.opening },
      { who: "divya", says: { hindi: "हाँ, customers के calls आ रहे हैं। कोई order नहीं कर पा रहा।", english: "Yeah, customers keep calling. Nobody can order." } },
    ],
    secondCall: {
      afterMinutes: 27,
      ringsEarlyAt: 70,
      opening: [
        { who: "karthik", says: "Hey... it's coming back. I just told the client it's fixed." },
        selvam({ english: "Errors are climbing again, {meter} a minute now.", tamil: "Errors மறுபடியும் ஏறுது, இப்போ நிமிஷத்துக்கு {meter}.", hindi: "Errors फिर से बढ़ रहे हैं, अभी एक मिनट में {meter}।" }),
      ],
    },
    runsOut: { starts: ["broken"], says: { who: "divya", says: { hindi: "App फिर से बंद हो गया। कोई order नहीं कर पा रहा।", english: "The app is down again. Nobody can order." } } },
    answers: {
      problem: selvam(words(form.problem)),
      customers: {
        broken: { who: "divya", says: { hindi: "सब यही बोल रहे हैं, order नहीं हो रहा। करीब 2:27 से।", english: "They all say the same thing, they can't order. Since about 2:27." } },
        working: { who: "divya", says: { hindi: "अभी app चल रहा है। Orders आ रहे हैं।", english: "The app is working now. Orders are coming in." } },
      },
    },
    steps: [
      ...looks.map(look),
      {
        id: "tempting_fix",
        kind: "tempting_fix",
        about: tempting.order.english,
        heardAs: phrases(FIXES[tempting.how].heardAs, tempting.order),
        results: [
          {
            when: [{ part: 1 }],
            screen: { command: FIXES[tempting.how].command, output: "done", page: null },
            stops: ["broken"],
            meterTo: 4,
            says: [selvam(words(tempting.done)), { who: "karthik", says: "Oh, thank God. I'll tell the client it's fixed. Go sleep, all of you." }],
          },
          {
            when: [],
            screen: { command: FIXES[tempting.how].command, output: "done", page: null },
            stops: ["broken"],
            meterTo: 4,
            says: [
              selvam({
                english: "Done. That buys us some minutes, but the errors are climbing again.",
                tamil: "பண்ணிட்டேன். கொஞ்ச நேரம் ஓடும், ஆனா errors மறுபடி ஏறுது.",
                hindi: "कर दिया। थोड़ी देर चलेगा, पर errors फिर से बढ़ रहे हैं।",
              }),
            ],
          },
        ],
      },
      {
        id: "real_fix",
        kind: "real_fix",
        about: real.order.english,
        heardAs: phrases(FIXES[real.how].heardAs, real.order),
        results: [
          {
            when: [{ fact: "cause", is: true }],
            asks: {
              says: { english: "This changes the live app. Sure?", tamil: "இது live app-ஐ மாத்தும். Sure-ஆ?", hindi: "इससे live app बदलेगा। Sure?" },
              yes: "changes the live app now.",
              no: "changes nothing.",
            },
            screen: { command: FIXES[real.how].command, output: "done", page: null },
            stops: ["broken", "cause"],
            meterTo: 2,
            says: [selvam(words(real.done)), { who: "divya", says: { hindi: "रुको... चल गया! Orders आ रहे हैं।", english: "Wait... it works! Orders are coming in." } }],
          },
          { when: [], counts: false, says: [selvam({ english: "That's already done.", tamil: "அது ஏற்கனவே பண்ணியாச்சு.", hindi: "वो पहले ही हो गया है।" })] },
        ],
      },
    ],
    hints: [
      ...looks.map(({ where, order }, index) => ({
        step: `look_${where}`,
        why: WHY[index] ?? WHY[2],
        say: words(order),
        offer: { english: "I could look at one more thing. Should I?", tamil: "இன்னொரு விஷயம் பாக்கலாம். பாக்கட்டுமா?", hindi: "एक और चीज़ देख सकता हूँ। देखूँ?" },
      })),
      {
        step: "real_fix",
        why: "Now you know the cause. Fix it.",
        say: words(real.order),
        offer: { english: "I think I can fix the cause now. Should I?", tamil: "இப்போ cause-ஐ fix பண்ண முடியும்னு நெனைக்கிறேன். பண்ணட்டுமா?", hindi: "लगता है अब असली cause fix कर सकता हूँ। करूँ?" },
      },
    ],
    report: {
      didWell: {
        found_first: "You found the cause before you changed anything.",
        first_call_fix: "You fixed the cause in the first call, so the phone never rang again.",
        looked_first: "You looked before you touched anything.",
        back_again: "You got the app working again.",
        picked_up: "You picked up the phone in the middle of the night.",
      },
      missed: {
        hung_up_while_broken: { text: "You hung up while the app was still broken.", nextTime: "Stay on the call until orders come in again." },
        costly: { text: "Your fix hurt some customers.", nextTime: "Look for a fix that hurts nobody first." },
        fixed_blind: { text: "You got the app working before you found out what had broken it.", nextTime: "Ask why it broke. A quick fix can hide the problem for a few minutes." },
        left_it: { text: "You saw the cause and left it there, so the phone rang again.", nextTime: "Fix the cause before you end the call." },
        hung_up_early: { text: "You hung up with the cause still there.", nextTime: "Fix the cause before you hang up." },
        changed_first: { text: "You changed things before you looked at anything.", nextTime: "Look at one thing before you change anything." },
        never_asked: { text: "You never found out what caused it.", nextTime: "Ask why it broke before you fix it." },
        nothing: { text: "Nothing that mattered.", nextTime: "Set an alert that warns you before customers notice." },
      },
    },
    screen: madeScreen,
  };
}

export function storyFromForm(form: MadeForm): Story {
  const story = storySchema.parse(build(form));
  const steps = story.steps.map((step) => ({ ...step, heardAs: step.heardAs.filter((phrase) => stepIn(story, phrase)?.id === step.id) }));
  return storySchema.parse({ ...story, steps });
}
