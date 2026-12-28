import { expect, SCREENSHOTS, SIZES, test } from "./helpers";

test.describe("engine", () => {
  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`a full win by voice, on a ${name}`, async ({ player }) => {
        const { page } = player;
        await page.goto("/");
        await player.shoot(`${name}-1-asleep`);
        await player.ring();
        await page.getByText("हिन्दी").click();
        await page.getByText("தமிழ்").click();
        await player.shoot(`${name}-2-ringing`);
        await expect(page.getByText("Karthik is calling", { exact: true })).toBeVisible();
        await player.pickUp();
        await expect(page.getByText("Karthik: Hey, sorry, were you sleeping?")).toBeVisible();
        await expect(page.getByText("Yeah, it's a lot of complaints.")).toBeVisible();
        await player.shoot(`${name}-3-picked-up`);
        await player.speak("How is the shop page?");
        await page.screenshot({ path: `${SCREENSHOTS}/${name}-4-thinking.png` });
        await player.yourTurn();
        await player.shoot(`${name}-5-shop-down`);
        await player.speak("How full is the disk?");
        await player.yourTurn();
        const words = page.getByRole("region", { name: "Selvam's screen, in words" });
        await expect(words).toContainText("100%");
        await expect(page.getByText("The disk is full. 100 percent.")).toBeVisible();
        await player.speak("Turn off debug logging, then clear the logs");
        await player.yourTurn();
        await expect(page.getByText("Say yes or no.")).toBeVisible();
        await expect(page.getByText("keeps the last 4 hours and deletes the older logs for good")).toBeVisible();
        await player.shoot(`${name}-9-sure`);
        await player.speak("Yes");
        await expect(page.getByText("Orders are coming in", { exact: true })).toBeVisible();
        await player.shoot(`${name}-10-deleted`);
        await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible();
        await expect(page.getByText("3 of 3 stars")).toBeAttached();
        await player.shoot(`${name}-11-won`);
      });

      test(`the graph, the releases and the team chat open by voice, on a ${name}`, async ({ player }) => {
        const { page } = player;
        const words = page.getByRole("region", { name: "Selvam's screen, in words" });
        await player.ring();
        await player.pickUp();
        await player.speak("Show me the graph", "Enter");
        await player.yourTurn();
        await expect(words).toContainText("The disk graph is at 100 percent.");
        await player.shoot(`${name}-6-graph`);
        await player.speak("Show the release history");
        await player.yourTurn();
        await player.shoot(`${name}-7-releases`);
        await player.speak("Tell the team we are on it");
        await player.yourTurn();
        await player.shoot(`${name}-8-chat`);
      });

      test(`the second call, on a ${name}`, async ({ player }) => {
        const { page } = player;
        await player.ring();
        await player.pickUp();
        await player.speak("Delete the old logs");
        await player.yourTurn();
        await player.speak("Yes");
        await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
        await player.shoot(`${name}-12-second-ring`);
        const rangAt = await page.getByRole("heading", { level: 1 }).innerText();
        await player.pickUp();
        await expect(page.locator("header")).toContainText(rangAt);
        await expect(page.getByText("I just told the client it's fixed.")).toBeVisible();
        await expect(page.getByText("64 percent and climbing")).toBeVisible();
        await player.speak("How full is the disk?");
        await player.yourTurn();
        await player.shoot(`${name}-13-second-call`);
        await page.getByRole("button", { name: "Hang up" }).click();
        await expect(page.getByRole("heading", { name: "The disk is still filling up" })).toBeVisible();
        await player.shoot(`${name}-14-one-star`);
      });
    });
  }

  test("a full loss, when the disk fills up again", async ({ player }) => {
    test.setTimeout(90_000);
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await player.speak("Delete the old logs");
    await player.yourTurn();
    await player.speak("Yes");
    await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
    await player.pickUp();
    for (let turn = 0; turn < 12; turn += 1) {
      await page.getByLabel("Or type it").fill("Any errors?");
      await page.getByLabel("Or type it").press("Enter");
      await expect(page.getByText("You: Any errors?")).toBeVisible();
      await player.yourTurn();
    }
    await player.speak("Any errors?");
    await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("0 points")).toBeVisible();
    await player.shoot("laptop-15-lost");
  });

  test("hanging up halfway through a reply stops the sound, the mic and the requests at once", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      const log = { started: 0, cutOff: 0, tracks: [] as MediaStreamTrack[] };
      Object.assign(window, { callLog: log });
      const { start, stop } = AudioBufferSourceNode.prototype;
      const playing = new WeakSet<AudioBufferSourceNode>();
      AudioBufferSourceNode.prototype.start = function (...args) {
        log.started += 1;
        playing.add(this);
        this.addEventListener("ended", () => playing.delete(this));
        start.apply(this, args);
      };
      AudioBufferSourceNode.prototype.stop = function (...args) {
        if (playing.has(this)) log.cutOff += 1;
        stop.apply(this, args);
      };
      const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (wanted) => {
        const stream = await open(wanted);
        log.tracks.push(...stream.getTracks());
        return stream;
      };
    });
    const read = () =>
      page.evaluate(() => {
        const { started, cutOff, tracks } = (window as unknown as { callLog: { started: number; cutOff: number; tracks: MediaStreamTrack[] } }).callLog;
        return { started, cutOff, mics: tracks.map((track) => track.readyState) };
      });
    await player.ring();
    await player.pickUp();
    await player.speak("How full is the disk?");
    const hungUp = page.evaluate(
      () =>
        new Promise<void>((done) => {
          const look = () => {
            if (document.querySelector("[role=status]")?.textContent !== "Selvam is speaking") return requestAnimationFrame(look);
            setTimeout(() => {
              [...document.querySelectorAll("button")].find((button) => button.ariaLabel === "Hang up")?.click();
              done();
            }, 80);
          };
          look();
        }),
    );
    await hungUp;
    const after = await read();
    expect(after.cutOff).toBe(1);
    expect(after.mics).toEqual(["ended"]);
    await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await read()).started).toBe(after.started);
  });

  test("a reply that comes after hanging up never plays or shows", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      const log = { started: 0 };
      Object.assign(window, { soundLog: log });
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...args) {
        log.started += 1;
        start.apply(this, args);
      };
    });
    const started = () => page.evaluate(() => (window as unknown as { soundLog: { started: number } }).soundLog.started);
    await player.ring();
    await player.pickUp();
    await page.evaluate(() => {
      const send = window.fetch;
      window.fetch = (address, options) =>
        String(address).includes("/api/turn?") ? new Promise((done) => setTimeout(() => done(new Response(null)), 1200)).then(() => lateReply()) : send(address, options);
      const lateReply = () => {
        const ids = { version: 3, callId: "late", turn: 1 };
        const events = [{ ...ids, type: "line", who: "selvam", spokenIn: "tamil", text: "Too late", subtitle: "Too late" }];
        return new Response(`${events.map((event) => JSON.stringify(event)).join("\n")}\n`);
      };
    });
    await player.speak("How full is the disk?");
    await expect(page.getByRole("status")).toHaveText("One moment");
    await page.getByRole("button", { name: "Hang up" }).click();
    await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeVisible();
    const before = await started();
    await page.waitForTimeout(2000);
    expect(await started()).toBe(before);
    await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeVisible();
    await expect(page.getByText("Too late")).toHaveCount(0);
  });

  for (const next of ["a new order", "hanging up"] as const) {
    test(`${next} before the last answer arrives is not lost`, async ({ player }) => {
      const { page } = player;
      await player.ring();
      await player.pickUp();
      const type = async (words: string) => {
        await page.getByLabel("Or type it").fill(words);
        await page.getByLabel("Or type it").press("Enter");
      };
      let saved = () => {};
      const isSaved = new Promise<void>((done) => {
        saved = done;
      });
      await page.route("**/api/turn", async (route) => {
        await route.fetch();
        saved();
      }, { times: 1 });
      await type("How full is the disk?");
      await isSaved;
      if (next === "hanging up") {
        await page.getByRole("button", { name: "Hang up" }).click();
        await expect(page.getByRole("heading", { name: "Morning report" })).toBeVisible();
      } else {
        await type("Any errors?");
        await expect(page.getByText('Every line says "No space left on device".')).toBeVisible();
      }
      await expect(page.getByText("The line broke up")).toHaveCount(0);
    });
  }

  test("hanging up in the quiet moment after winning still shows the win", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const isOver = document.querySelector("[role=status]")?.textContent === "Your turn" && document.body.textContent?.includes("Orders are coming in");
        if (isOver) document.querySelector<HTMLButtonElement>("[aria-label='Hang up']")?.click();
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await player.ring();
    await player.pickUp();
    await player.speak("Turn off debug logging, then clear the logs");
    await player.yourTurn();
    await player.speak("Yes");
    await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole("heading", { name: "Morning report" })).toBeVisible();
  });

  test("a mic allowed too late, after the call is over, is switched off", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      const tracks: MediaStreamTrack[] = [];
      const allow: (() => void)[] = [];
      const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (wanted) => {
        await new Promise<void>((done) => allow.push(done));
        const stream = await ask(wanted);
        tracks.push(...stream.getTracks());
        return stream;
      };
      Object.assign(window, { lateMic: { allow, live: () => tracks.map(({ readyState }) => readyState) } });
    });
    await player.ring();
    await page.getByRole("button", { name: "Open the laptop" }).click();
    await player.yourTurn();
    await page.getByRole("button", { name: "Hang up" }).click();
    await page.getByRole("button", { name: "Play again" }).click();
    await page.evaluate(() => (window as unknown as { lateMic: { allow: (() => void)[] } }).lateMic.allow.forEach((yes) => yes()));
    await expect.poll(() => page.evaluate(() => (window as unknown as { lateMic: { live(): string[] } }).lateMic.live())).toEqual(["ended"]);
  });

  test("with hints on, the screen says what to say next, and saying only that wins", async ({ player }) => {
    test.setTimeout(150_000);
    const { page } = player;
    await player.ring();
    await page.getByText("English", { exact: true }).click();
    await player.pickUp();
    for (const says of ["Selvam, how full is the disk?", "What is taking up the space?", "What is writing so many logs?", "Turn off debug logging", "Delete the old logs"]) {
      await expect(page.locator("[data-slot=hint] b")).toHaveText(`“${says}”`);
      await player.speak(says);
      await player.yourTurn();
    }
    await expect(page.locator("[data-slot=hint]")).toHaveCount(0);
    await player.speak("Yes");
    await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible({ timeout: 25_000 });
  });

  test("with hints off, no hint shows", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await page.getByText("Hints").click();
    await player.pickUp();
    await expect(page.locator("[data-slot=hint]")).toHaveCount(0);
  });

  test("a refused mic gets a plain message, and typing still works", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("No", "NotAllowedError"));
    });
    await player.ring();
    await page.getByRole("button", { name: "Open the laptop" }).click();
    await player.yourTurn();
    await expect(page.getByRole("alert").filter({ hasText: "The mic is blocked" })).toBeVisible();
    await player.shoot("laptop-16-mic-refused");
    await page.getByLabel("Or type it").fill("How full is the disk?");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText("The disk is full. 100 percent.")).toBeVisible();
  });

  test("an ignored mic question does not freeze the call", async ({ player }) => {
    const { page } = player;
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    });
    await player.ring();
    await page.getByRole("button", { name: "Open the laptop" }).click();
    await player.yourTurn();
    await expect(page.getByText("Your browser is asking to use the mic")).toBeVisible();
    await page.getByLabel("Or type it").fill("Any errors?");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText('Every line says "No space left on device".')).toBeVisible();
  });

  test("no key, a used up limit and a dead server each say so and leave a way on", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    const fail = (problem: string, message: string) =>
      page.route("**/api/turn", async (route) => {
        const { callId, turn } = route.request().postDataJSON();
        const event = { version: 3, callId, turn, type: "error", problem, message };
        await route.fulfill({ body: `${JSON.stringify(event)}\n`, contentType: "application/x-ndjson" });
      }, { times: 1 });
    await fail("cap", "The money set aside for Sarvam is used up. You can still type simple English orders.");
    await page.getByLabel("Or type it").fill("How full is the disk?");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText("The money set aside for Sarvam is used up")).toBeVisible();
    await player.shoot("laptop-17-limit-reached");
    await page.getByRole("button", { name: "Carry on without Sarvam" }).click();
    await page.getByLabel("Or type it").fill("How full is the disk?");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText("The disk is full. 100 percent.")).toBeVisible();
    await player.yourTurn();
    await page.route("**/api/turn", (route) => route.fulfill({ body: "not a turn\n" }), { times: 1 });
    await page.getByLabel("Or type it").fill("Any errors?");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText("Can't reach the game")).toBeVisible();
  });

  test("with reduced motion, nothing moves and the output is there at once", async ({ player }) => {
    const { page } = player;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await player.ring();
    await player.pickUp();
    await player.speak("How full is the disk?");
    await player.yourTurn();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(page.locator(".mac pre")).toContainText("100%");
  });

  test("after 10 quiet seconds Karthik asks if you are there, and after 30 Selvam offers the next look, only with hints on", async ({ player, context }) => {
    test.setTimeout(60_000);
    const { page } = player;
    await player.ring();
    await player.pickUp();
    const quiet = await context.newPage();
    await quiet.goto("/");
    await quiet.getByRole("heading", { name: "2:46 AM" }).click();
    await quiet.getByText("Hints").click();
    await quiet.getByRole("button", { name: "Open the laptop" }).click();
    await expect(quiet.getByRole("status")).toHaveText("Your turn");
    await expect(page.getByText("Hello? You there?")).toBeVisible({ timeout: 14_000 });
    await expect(quiet.getByText("Hello? You there?")).toBeVisible({ timeout: 14_000 });
    await expect(page.getByText("Should I check what's taking up the space?")).toBeVisible({ timeout: 40_000 });
    await expect(quiet.getByText("Should I check what's taking up the space?")).toHaveCount(0);
    await player.yourTurn();
    await player.speak("Yes");
    await expect(page.getByText("180 GB of them")).toBeVisible();
  });

  test("the yes or no box says half an hour in words", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await player.speak("Delete the logs, keep the last 0.5 hours");
    await player.yourTurn();
    await expect(page.getByText("Yes keeps the last half hour and deletes the older logs for good.")).toBeVisible();
  });

  for (const [name, viewport] of Object.entries(SIZES)) {
    test(`the box says what a yes will do, and its buttons answer by keyboard, on a ${name}`, async ({ player }) => {
      const { page } = player;
      await page.setViewportSize(viewport);
      await player.ring();
      await player.pickUp();
      await player.speak("Delete the old logs, then restart");
      await player.yourTurn();
      const box = page.getByRole("group", { name: "Selvam needs a yes or a no" });
      const notice = page.locator("[data-slot=notice]");
      await expect(notice).toContainText("Yes keeps the last 4 hours and deletes the older logs for good. Then he does the rest. No deletes nothing.");
      await expect(notice).toBeInViewport({ ratio: 1 });
      const yes = box.getByRole("button", { name: "Yes", exact: true });
      const no = box.getByRole("button", { name: "No", exact: true });
      await expect(yes).toHaveAccessibleDescription(/deletes the older logs for good/);
      await expect(no).toHaveAccessibleDescription(/deletes nothing/);
      for (const button of [yes, no]) {
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      await player.shoot(`${name}-22-yes-no-box`);
      await no.focus();
      await page.keyboard.press("Space");
      await expect(page.getByText("You: No", { exact: true })).toBeVisible();
      await expect(page.getByText("Okay, leaving it.")).toBeVisible();
      await expect(box).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Hold to talk" })).toBeFocused();
      await player.yourTurn();
      await player.speak("Delete the old logs");
      await player.yourTurn();
      await yes.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByText("You: Yes", { exact: true })).toBeVisible();
      await expect(page.getByText("Done. I deleted the older logs")).toBeVisible();
    });
  }

  test("waiting lines never repeat back to back", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await page.getByText("English", { exact: true }).click();
    await player.pickUp();
    const waiting = /One minute, let me look|Hmm, wait|Okay, one second|Hold on, let's see|Hmm, one second|Right, hold on/;
    const said: string[] = [];
    for (let turn = 0; turn < 6; turn += 1) {
      await player.speak("Any errors?");
      said.push(await page.getByText(waiting).innerText());
      await player.yourTurn();
    }
    for (const [index, line] of said.entries()) expect(line).not.toBe(said[index - 1]);
  });
});
