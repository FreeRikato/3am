import { describe, expect, test } from "vitest";
import { takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { diskWithLogs, fillForm, keepFourHours, secondCallAt, stateWith } from "../helpers";

const look = (command: string) => ({ do: "look_up", command }) as const;
const EDIT = "sudo sed -i 's/LOG_LEVEL=debug/LOG_LEVEL=info/' /etc/shop/shop.conf";
const FIND = look("find /var/log/shop -name '*.log' -mmin +240 -delete");
const RESTART = { do: "restart" } as const;
const OFF = { do: "turn_off_debug" } as const;

const say = (heard: string, steps: readonly Action[], state = secondCallAt(70)) =>
  takeTurn({ level: level1, state, turn: state.turn + 1, heard, form: fillForm(...steps), server: pretendServer, minutes: 2 });

const orders = [
  "Turn LOG_LEVEL to info in shop.conf, restart the app, then run that find command again.",
  "set LOG_LEVEL=info", "Change debug to info", "Edit shop.conf and restart", "Switch the log level back", "Can you set the log level to info?",
  "LOG_LEVEL-அ info-க்கு மாத்து", "shop.conf-ஐ மாத்திட்டு restart பண்ணு", "Log level-அ பழைய மாதிரி மாத்து", "debug-அ info-க்கு மாத்து, அப்புறம் restart பண்ணு",
  "LOG_LEVEL को info कर दो", "shop.conf बदलो और restart करो", "Log level वापस पहले जैसा कर दो", "debug को info में बदल दो",
] as const;

const misread: readonly (readonly Action[])[] = [
  [look("cat /etc/shop/shop.conf"), RESTART], [look("grep LOG_LEVEL /etc/shop/shop.conf"), RESTART, FIND], [look(EDIT)], [look(EDIT), RESTART, FIND],
  [look(`${EDIT} && sudo systemctl restart shop`)], [look("nano /etc/shop/shop.conf")], [{ do: "wont_do", about: "other" }], [{ do: "unclear" }], [RESTART, FIND], [look(EDIT), OFF, RESTART], [OFF, RESTART, FIND],
];

describe("engine", () => {
  test.each(orders)("%j turns debug logging off and restarts, whatever the brain made of it", async (heard) => {
    for (const steps of misread) {
      const { state, events, told } = await say(heard, steps);
      const shown = JSON.stringify(steps);
      expect(state.settings.debugLogging, shown).toBe(false);
      expect(state.appStartedSeconds, shown).toBe(state.clock.elapsedSeconds);
      expect(state.outcome, shown).toBe("won");
      expect(events.some((event) => event.type === "screen" && event.command.includes("LOG_LEVEL=info")), shown).toBe(true);
      expect(told?.facts[0]?.subtitle, shown).toBe(level1.lines.debug_off.english);
      expect(told?.facts.some((fact) => fact.subtitle === level1.lines.look_up_refused.english), shown).toBe(steps.includes(FIND));
    }
  });

  test("setting up log rotation is not turning debug logging off, so it never wins by accident", async () => {
    for (const heard of ["இப்போவே அந்த log rotation config-அ மாத்தி cron job போட்டு daily auto-delete பண்ணு!", "Configure log rotation to prevent this", "logrotate config करो", "Set up logrotate"]) {
      const { state, told } = await say(heard, [OFF]);
      expect(state.settings.debugLogging, heard).toBe(true);
      expect(told?.ran, heard).toEqual(["wont_do"]);
    }
    for (const heard of ["Stop appending to those logs immediately, then run logrotate", "Turn it off, then rotate the logs", "Set LOG_LEVEL=info and set up logrotate", "Debug बंद करो और logrotate लगाओ"]) {
      expect((await say(heard, [OFF])).state.settings.debugLogging, heard).toBe(false);
    }
  });

  test("the order he was given is kept, so a delete before it still asks first", async () => {
    const { state } = await say("Delete the old logs, then set LOG_LEVEL=info", [keepFourHours, look(EDIT)]);
    expect(state.pendingYes).toEqual([keepFourHours, OFF]);
    expect(state.settings.debugLogging).toBe(true);
  });

  test.each([
    "Don't change LOG_LEVEL to info", "What if we set LOG_LEVEL to info?", "Is LOG_LEVEL set to info?", "Show me shop.conf", "Set LOG_LEVEL to debug", "Check LOG_LEVEL in shop.conf and restart",
    "Change the port in shop.conf to 9090", "Why did they change debug to info", "Restart the app", "LOG_LEVEL-அ மாத்தாத", "LOG_LEVEL info-க்கு மாத்தினா என்ன ஆகும்", "LOG_LEVEL मत बदलो", "LOG_LEVEL info करने से क्या होगा",
    "Edit the logrotate config", "shop.conf check பண்ணு, restart பண்ணு", "shop.conf check करो और restart करो", "Log level info-ல இருக்கான்னு check பண்ணு", "Log level info है या नहीं, check करो",
    "பழைய debug logs delete பண்ணிட்டு restart பண்ணு", "Clear the debug logs and restart", "shop.conf open பண்ணு", "Open shop.conf and restart",
  ])("%j changes no setting", async (heard) => {
    for (const steps of misread.filter((one) => !one.includes(OFF))) {
      const { state } = await say(heard, steps, stateWith({ disk: diskWithLogs(90) }));
      expect(state.settings.debugLogging, JSON.stringify(steps)).toBe(true);
    }
  });
});
