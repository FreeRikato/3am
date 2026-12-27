import { describe, expect, test } from "vitest";
import { lineIsTrue } from "@/game/rules";
import { languageSchema, type GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { diskWithLogs, order, secondCallAt, stateWith } from "../helpers";

const start = stateWith();
async function answer(command: string, state: GameState = start) {
  const result = await order(state, { do: "look_up", command });
  const { told } = result;
  if (!told) throw new Error("Nothing was told");
  return { ...result, told, line: told.facts[0]?.subtitle ?? "" };
}

const NORMAL = "CPU and memory look normal, so that's not it.";
const answers: readonly (readonly [string, string])[] = [
  ["ls -lh /var/log/shop", "8 files, about 22.5 GB each."],
  ["du -h /var/log/shop/*", "8 files, about 22.5 GB each."],
  ["du -ah /var/log/shop", "8 files, about 22.5 GB each."],
  ["du -sh /var/log/shop/*.log | sort -hr | head -n 3", "3 files, about 22.5 GB each."],
  ["stat -c '%n %s' /var/log/shop/*", "8 files, about 22.5 GB each."],
  ["wc -c /var/log/shop/app.log", "app.log is 22.5 GB."],
  ["du -sh /var/log/shop", "/var/log/shop is 180 GB."],
  ["du -sh /var/* /srv", "2 folders. The biggest is /var/log, 180 GB."],
  ["du -sh /var/log/* /tmp/*", "/var/log/shop is 180 GB."],
  ["cat /nothing /tmp/none", "Nothing came up. That file isn't there, or no line matches."],
  ["systemctl status postgresql", "postgresql is running."],
  ["wc -c /etc/shop/shop.conf", "shop.conf is 26 bytes."],
  ["stat /etc/shop/shop.conf", "shop.conf is 26 bytes."],
  ["ls /var/log/shop", "I see 8 there, starting with app-1h-ago.log."],
  ["find /var/log/shop -name 'app.log'", "Just one there, app.log."],
  ["ls -lh /etc/shop", "Just one there, shop.conf."],
  ["cat /etc/shop/shop.conf", "The log level is set to debug."],
  ["grep PORT /etc/shop/shop.conf", 'It says "PORT=8080".'],
  ["wc -l /var/log/shop/app.log", "The count is 23."],
  ["df -h", "The disk is full. 100 percent."],
  ["ps aux", NORMAL], ["top -b -n 1", NORMAL], ["top -bn1 | head -5", NORMAL],
  ["free -h", "Memory looks normal, so that's not it."],
  ["uptime", "The server has been up 41 days and the load is low, so that's not it."],
  ["ps -ef | grep node", "The app is running."],
  ["systemctl status shop", "The app is running, but orders are failing."],
  ["tail -n 5 /var/log/shop/app.log", 'Every line says "No space left on device".'],
  ["cat /var/log/shop/app-2h-ago.log", "There are DEBUG lines. Every request is written in full."],
  ["echo hello", 'It says "hello".'], ["whoami", 'It says "selvam".'], ["date +%H:%M", 'It says "02:49".'],
  ["cat /srv/shop/releases.txt", '2 lines. The last one says "v41 last week Faster search.".'],
];

describe("engine", () => {
  test.each(answers)("%j gets a plain answer", async (command, line) => {
    expect((await answer(command)).line).toBe(line);
  });

  test("the answer follows the disk", async () => {
    const some = stateWith({ disk: diskWithLogs(50) });
    expect((await answer("ls -lh /var/log/shop", some)).line).toMatch(/^3 files\. The biggest is app-1h-ago\.log, 22\.5 GB\.$/);
    expect((await answer("df -h", secondCallAt(70))).line).toMatch(/73 percent and climbing/);
    expect((await answer("systemctl status shop", some)).line).toBe("The app is running, and orders are coming in.");
  });

  test("in every language it says something, and passes its own check", async () => {
    for (const language of languageSchema.options) {
      for (const base of [start, secondCallAt(70)]) {
        for (const [command] of answers) {
          const { told, state } = await answer(command, { ...base, language });
          const [line] = told.facts;
          if (!line) throw new Error("No line");
          expect(line.text).not.toMatch(/[{}]/);
          expect(lineIsTrue({ level: level1, state, line, told, heard: "" }), `${command}: ${line.text} / ${line.subtitle}`).toBe(true);
        }
      }
    }
  });

  test("a written line that only points at the screen, or blames CPU or memory, is not used", async () => {
    const { told, state } = await answer("top");
    const says = (subtitle: string) => lineIsTrue({ level: level1, state, told, heard: "", line: { text: subtitle, subtitle } });
    for (const bad of ["I ran it. It's on the screen.", "You can see it on my screen.", "The memory is almost full.", "CPU is very high."]) expect(says(bad), bad).toBe(false);
    expect(says("CPU and memory are both fine, so it's something else.")).toBe(true);
  });
});
