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
  "awk 'BEGIN{system(\"id\")}'", "bash -c 'rm x'", "sh x", "env", "printenv", "X=1 ls", "ls $HOME", "cat <(ls)",
  "systemctl restart shop", "sudo systemctl stop shop", "kill 1", "reboot", "ssh other", "python3 -c 1", "node -e 1",
  "\\rm x", "'r'm x", "ls\nrm x", "(ls)", "if true; then ls; fi", "cat <<E\nhi\nE", "git log", "sudo", "sudo sudo rm x",
  "", " ", "'", "ls |", "time ls", "! ls",
  "date -s '2020-01-01'", "date --set=tomorrow", "date 010100002030", "date -d now", "date +%N", "hostname evil", "hostname -F /etc/shop/shop.conf", "hostname -b x",
  "echo hi > /etc/shop/shop.conf", "echo hi >> /tmp/x", "echo $HOME", "echo $(id)", "echo `id`", "echo hi | tee /etc/x", "echo rm x | sh",
  "ps aux | xargs kill", "ps aux; kill 1", "ps auxe", "ps -u root", "kill -9 1184", "pkill node", "killall node", "renice -5 1184", "nice ls",
  "top; reboot", "top -b > /tmp/x", "top -Z", "top -n", "free -s 1", "free -h && reboot", "free | tee x", "uptime; reboot", "uptime > x", "whoami && reboot", "whoami x",
  "id; rm x", "nproc --all x", "uname -a; ls", "stat -f /", "stat --printf=%m /", "stat", "wc --files0-from=/etc/shop/shop.conf", "wc -c < /etc/shop/shop.conf",
  "ping example.com", "nc -l 80", "dig example.com", "find / -ls -delete", "top | sh", "htop > x",
];

const allowed: readonly (readonly [string, RegExp])[] = [
  ["df -h", /100%/], ["df -h /", /100%/], ["sudo du -sh /var/log/shop", /180G/], ["du -sh /var/log/shop/", /180G/],
  ["cat /etc/shop/shop.conf", /LOG_LEVEL=debug/], ["grep LOG_LEVEL /etc/shop/shop.conf", /debug/],
  ["tail -n 5 /var/log/shop/app.log", /No space left/], ["tail -f /var/log/shop/app.log", /No space left/],
  ["grep -i error /var/log/shop/app.log | head -n 1", /ERROR/], ["ls /var/log/shop", /app\.log/],
  ["ls -lh /var/log/shop", /app\.log/], ["find /var/log/shop -name '*.log'", /app\.log/], ["pwd", /\//],
  ["echo hello", /^hello$/], ["echo 'hi there'", /^hi there$/], ["whoami", /^selvam$/], ["hostname", /^shop-1$/], ["date", /02:47:00 IST/], ["date +%H:%M", /^02:47$/],
  ["id", /selvam/], ["nproc", /^4$/], ["uname -a", /^Linux shop-1/], ["uptime", /^ ?02:47:00 up 41 days,/], ["uptime -p", /up 41 days/],
  ["free", /^ +total +used +free +shared +buff\/cache +available\nMem: +8131584 /], ["free -h", /^Mem: +7\.8Gi +2\.2Gi/m], ["free -m", /^Swap: +0 +0 +0$/m],
  ["ps", /^ +PID TTY +TIME CMD\n/], ["ps aux", /^USER +PID %CPU %MEM +VSZ +RSS TTY +STAT START +TIME COMMAND\n/], ["ps -ef", /^UID +PID +PPID +C STIME TTY +TIME CMD\n/],
  ["ps aux --sort=-%mem | head -n 3", /postgres|node/], ["ps -eo pid,comm,%cpu,%mem --sort=-%cpu | head -5", /^ +PID COMMAND +%CPU %MEM\n +\d+ node/],
  ["ps aux | grep node", /shop .* node/], ["sudo ps aux", /node/], ["top", /^top - 02:47:00 up 41 days/], ["top -b -n 1", /MiB Mem :/], ["top -bn1 | head -20", /%Cpu\(s\):/], ["top -b -n 1 -o %MEM", /PID USER/],
  ["wc -c /etc/shop/shop.conf", /^\d+ \/etc\/shop\/shop\.conf$/], ["wc /etc/shop/shop.conf", /\d+ +\d+ +\d+ /], ["wc -c /var/log/shop/app-1h-ago.log", /^24159191040 /],
  ["stat /etc/shop/shop.conf", /Size: \d+/], ["stat -c '%n %s' /var/log/shop/app-1h-ago.log", / 24159191040$/], ["du -ah /var/log/shop", /22\.5G\t.*app\.log/],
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

  test("each refusal says what he can look at, and he does not repeat himself", async () => {
    let now = state;
    const said: string[] = [];
    for (const command of ["rm -rf /", "reboot", "kill 1"]) {
      const { state: after, told } = await order(now, { do: "look_up", command });
      const text = told?.facts[0]?.text ?? "";
      said.push(text);
      now = { ...after, talk: [...after.talk, { who: "selvam", text }] };
    }
    for (const text of said) expect(text).toMatch(/errors|disk|files|memory/i);
    expect(said[1]).not.toBe(said[0]);
    expect(said[2]).not.toBe(said[1]);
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
