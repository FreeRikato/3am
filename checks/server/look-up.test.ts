import { describe, expect, test } from "vitest";
import { pretendServer } from "@/game/server";
import { level1 } from "@/levels/level-1";
import { order, stateWith } from "../helpers";

const state = stateWith();
const lookUp = (command: string) => pretendServer.run({ level: level1, state, action: { do: "look_up", command } });

const refused = [
  "rm -rf /var/log/shop", "sudo rm -rf /", "ls > /tmp/x", "ls >> /etc/shop/shop.conf", "cat < /etc/shop/shop.conf",
  "cat $(rm -rf /)", "cat `id`", "curl http://example.com", "wget http://example.com", "ls; rm -rf /", "ls && rm -rf /",
  "ls || rm x", "ls & rm x", "cat /etc/shop/shop.conf | tee /etc/x", "ls | xargs rm", "find / -delete",
  "find / -name '*.log' -exec rm {} \\;", "find / -fprint /tmp/x", "sort -o /etc/x /etc/shop/shop.conf",
  "sort --output=/etc/x /etc/shop/shop.conf", "uniq /etc/shop/shop.conf /etc/x", "sed -i s/debug/info/ /etc/shop/shop.conf",
  "awk 'BEGIN{system(\"id\")}'", "bash -c 'rm x'", "sh x", "env", "printenv", "echo hi", "X=1 ls", "ls $HOME", "cat <(ls)",
  "systemctl restart shop", "sudo systemctl stop shop", "kill 1", "reboot", "ssh other", "python3 -c 1", "node -e 1",
  "\\rm x", "'r'm x", "ls\nrm x", "(ls)", "if true; then ls; fi", "cat <<E\nhi\nE", "git log", "sudo", "sudo sudo rm x",
  "", " ", "'", "ls |", "time ls", "! ls",
];

const allowed: readonly (readonly [string, RegExp])[] = [
  ["df -h", /100%/], ["df -h /", /100%/], ["sudo du -sh /var/log/shop", /180G/], ["du -sh /var/log/shop/", /180G/],
  ["cat /etc/shop/shop.conf", /LOG_LEVEL=debug/], ["grep LOG_LEVEL /etc/shop/shop.conf", /debug/],
  ["tail -n 5 /var/log/shop/app.log", /No space left/], ["tail -f /var/log/shop/app.log", /No space left/],
  ["grep -i error /var/log/shop/app.log | head -n 1", /ERROR/], ["ls /var/log/shop", /app\.log/],
  ["ls -lh /var/log/shop", /app\.log/], ["find /var/log/shop -name '*.log'", /app\.log/], ["pwd", /\//],
  ["cat /var/log/shop/*.log | grep ERROR | wc -l", /\d/], ["systemctl status shop", /shop/],
];

describe("engine", () => {
  test.each(refused)("refuses %j", async (command) => {
    const result = await lookUp(command);
    expect(result.refused).toBe(true);
    expect(result.output).toBe("");
    expect(result.state).toEqual(state);
  });

  test.each(allowed)("runs %j", async (command, output) => {
    const result = await lookUp(command);
    expect(result.refused).toBeUndefined();
    expect(result.output).toMatch(output);
    expect(result.state).toEqual(state);
  });

  test("a refusal stays in character and shows nothing on the screen", async () => {
    const result = await order(state, { do: "look_up", command: "rm -rf /" });
    expect(result.told?.facts[0]?.subtitle).toBe(level1.lines.look_up_refused.english);
    expect(result.events.some((event) => event.type === "screen")).toBe(false);
  });

  test("no real file can be read", async () => {
    for (const path of ["/etc/passwd", "/etc/hosts", process.cwd(), `${process.cwd()}/package.json`, "/proc/self/environ"]) {
      expect((await lookUp(`cat ${path}`)).output).toMatch(/No such file|Is a directory/);
    }
  });

  test("a long output is cut short", async () => {
    const files = Array.from({ length: 30 }, () => "/var/log/shop/app.log").join(" ").slice(0, 180);
    expect((await lookUp(`cat ${files}`)).output.length).toBeLessThanOrEqual(2000);
  });
});
