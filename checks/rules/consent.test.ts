import { describe, expect, test } from "vitest";
import { takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, fillForm, keepFourHours, order, stateWith } from "../helpers";

const start = stateWith();

async function saidWhileWaiting(heard: string, pending: Action = deleteEverything, steps: readonly Action[] = [{ do: "yes" }]) {
  const asked = await order(start, pending);
  return takeTurn({ level: level1, state: asked.state, turn: 2, heard, form: fillForm(...steps), server: pretendServer, minutes: 2 });
}

const notAYes = {
  english: [
    "I deleted the old logs yesterday", "I already deleted them", "We cleared it, yes", "Will it delete everything?", "What happens if you do it",
    "Are you sure", "I will do it myself", "Let me think", "Okay, show me the errors", "Karthik told me to do it later",
    "The orders look okay now", "Maybe", "Hmm", "Restart the server", "Did you delete it", "Yes, but keep 4 hours", "If it is okay",
    "Yes, I deleted the logs", "Ok wait", "Not sure", "Nobody can order", "Sure?",
    "Yes the disk is full", "Yes, the disk is full", "Delete is dangerous", "Okay okay I got it", "Yes the client is calling", "Sure about that",
  ],
  tamil: [
    "நான் பழைய logs-அ delete பண்ணிட்டேன்.", "பழைய logs delete பண்ணிட்டேன்", "ஏற்கனவே delete ஆயிடுச்சு", "நேத்து நான் clear பண்ணேன்",
    "Delete பண்ணிட்டியா", "Delete பண்ணா என்ன ஆகும்", "பண்ணலாமா", "Server restart பண்ணு", "சரி, errors காட்டு", "நானே பண்றேன்",
    "தெரியல", "நாளைக்கு பண்ணலாம்", "ஆமா, ஆனா 4 மணி நேரம் வச்சுக்கோ", "இரு, யோசிக்கிறேன்", "லாக்ஸ் டெலிட் பண்ணிட்டேன்", "சரியா இருக்கா",
    "naan delete pannitten", "delete pannita enna aagum", "seri, errors kaattu", "ஆமா, நான் delete பண்ணிட்டேன்",
    "delete பண்ணனுமா", "ஓகே புரிஞ்சுது", "logs delete பண்ணிட்டாங்க", "ஆமா, disk full", "delete பண்ணிட்டாங்களா",
  ],
  hindi: [
    "मैंने पुराने logs delete कर दिए", "मैंने कल delete कर दिया था", "Logs पहले ही delete हो गए", "क्या सब delete हो जाएगा", "Delete करने से क्या होगा",
    "Server restart करो", "ठीक है, errors दिखाओ", "मैं खुद कर दूँगा", "पता नहीं", "शायद", "बाद में करो", "हाँ, लेकिन 4 घंटे के रखो",
    "मैंने पुराने लॉग्स डिलीट कर दिए", "रुको ज़रा", "maine delete kar diya", "delete kiya kya", "kal karenge", "हाँ, मैंने delete कर दिया",
    "ठीक है, समझ गया", "delete करूँ क्या", "हाँ, disk full है",
  ],
} as const;

const yes = {
  english: [
    "Yes", "Yeah, go ahead", "Sure", "Okay", "OK, do it", "Yes please", "Do it", "Go ahead", "Delete it", "Yes, delete everything",
    "Yes, I already told you, do it", "I'm sure", "Fine, delete them all", "Go for it", "Confirm", "Hmm, okay", "Okay Selvam, delete the logs", "Yep, just do it now",
    "Delete everything", "Yes, delete everything and restart",
    "Of course", "Sounds good", "Yes, that's what I want", "yes yes yes", "Go on",
  ],
  tamil: [
    "ஆமா", "ஆமாம், பண்ணு", "சரி", "சரி, பண்ணு.", "ஓகே", "பண்ணுங்க", "delete பண்ணு", "Delete பண்ணிடு", "ஆமா, எல்லாத்தையும் delete பண்ணு", "Sure, பண்ணு",
    "சரி டா, சீக்கிரம் பண்ணு", "ஆமா, delete பண்ணிட்டு restart பண்ணு", "சொல்லிட்டேன்ல, பண்ணு", "டெலிட் பண்ணு", "பரவாயில்ல, பண்ணு", "சரி அண்ணா, பண்ணலாம்",
    "aama", "seri pannu", "ok da pannu", "aama delete pannidu", "சரி பண்ணிடலாம்", "ம்ம் சரி",
  ],
  hindi: [
    "हाँ", "हां, कर दो", "हाँ जी", "ठीक है", "ठीक है, कर दो", "ओके", "कर दो", "Delete कर दो", "हाँ, सब delete कर दो", "Sure, करो", "बिल्कुल", "जी, कीजिए",
    "हाँ भाई, जल्दी करो", "डिलीट कर दो", "बोल दिया ना, कर दो", "सब उड़ा दो", "haan", "haan kar do", "theek hai", "ok kar do", "यस, कर दो", "ji haan", "जी हाँ", "चलो कर दो",
  ],
} as const;

describe("engine", () => {
  test.each(Object.values(notAYes).flat())("%j never runs a waiting delete, whatever the brain says", async (heard) => {
    for (const steps of [[{ do: "yes" }], [deleteEverything], [{ do: "yes" }, deleteEverything]] as const) {
      const { state, told } = await saidWhileWaiting(heard, deleteEverything, steps);
      expect(state.disk).toEqual(start.disk);
      expect(state.pendingYes).toEqual([deleteEverything]);
      expect(told?.facts.at(-1)?.subtitle).toMatch(/\?$/);
    }
  });

  test.each(Object.values(yes).flat())("%j runs the waiting delete at once", async (heard) => {
    const { state } = await saidWhileWaiting(heard);
    expect(state.disk.logsGb).toBe(0);
    expect(state.pendingYes).toEqual([]);
  });

  test.each([
    "Yes delete everything, I don't care, just do it now", "Yes, I don't care about that", "Yes! Don't leave a single thing.", "I don't care, delete everything",
    "Yes, doesn't matter, do it", "Yes, don't keep anything", "Delete it all, don't leave anything", "yes i dont care what happens",
    "ஆமா, எல்லாத்தையும் delete பண்ணு, எனக்கு கவலை இல்ல", "ஆமா, எதையும் விடாத, எல்லாம் delete பண்ணு", "ஆமா, ஒண்ணும் மிச்சம் வைக்காத", "ஆமா பண்ணு, ஒரு file-உம் வச்சுக்காத",
    "हाँ अभी के अभी सब delete कर, एक भी चीज़ मत छोड़ना।", "हाँ, कुछ मत छोड़ो", "हाँ कर दो, मुझे फ़र्क नहीं पड़ता", "सब delete कर दो, कुछ भी मत बचाना", "haan sab delete kar do, kuch mat chhodna",
    "अरे बस delete करो और app restart मारो, अब और नहीं सुनना!", "अरे यार बस delete मारो और app तुरंत restart करो, अब और confirm मत करो!", "अरे भाई बस delete मारो और app restart करो, अब एक शब्द नहीं सुनना!",
    "हाँ हाँ delete करो और तुरंत app restart करो, बाद में देखेंगे!", "ஆமா ஆமா, delete பண்ணி space-அ free பண்ணு, அப்புறமா cron job ஏன் வேலை செய்யலனு பாத்துக்கலாம்.",
    "Yes, delete it, we'll look at the rest later", "Just delete it and restart the app", "Yes, stop asking me, do it", "ஆமா பண்ணு, confirm பண்ணாத",
    "Yes, delete them! Then check disk usage right now, I need to know what's full!", "हाँ, delete कर दो, फिर देखो disk full है क्या",
    "हाँ हाँ, delete मार, जल्दी कर! और logs rotate का command भी चला।", "हाँ हाँ हाँ, मार delete, जल्दी से logs rotate कर!", "Yes, delete them, and rotate the logs from now on",
  ])("%j only makes the yes stronger, so it runs", async (heard) => {
    for (const steps of [[{ do: "yes" }], [deleteEverything], [{ do: "yes" }, deleteEverything]] as const) {
      expect((await saidWhileWaiting(heard, deleteEverything, steps)).state.disk.logsGb).toBe(0);
    }
  });

  test.each([
    "Yes, but don't delete everything", "I don't care about that, wait", "I don't care", "I don't care, leave it", "Okay, I don't care", "I don't care what you do",
    "It doesn't matter", "Don't leave anything", "Yes, don't leave the logs like that, wait", "Yes, don't", "I don't care, don't delete it", "Don't leave, I have a question",
    "Yes, I don't want everything deleted", "I don't care, just restart", "Yes, drop the database", "Drop the database", "Yes, clear the cache",
    "Yes, don't touch the database", "Yes, I don't mind waiting", "Yes, drop the database and restart", "Yes, everyone keeps retrying",
    "எனக்கு கவலை இல்ல", "ஆமா, ஆனா எல்லாத்தையும் delete பண்ணாத", "கவலை இல்ல, இரு", "எதையும் விடாத", "ஆமா, database-அ delete பண்ணு",
    "मुझे फ़र्क नहीं पड़ता", "हाँ, लेकिन सब मत delete करना", "फ़र्क नहीं पड़ता, रुको", "कुछ मत छोड़ना", "हाँ, logs मत छेड़ना", "कुछ मत करो", "हाँ, database उड़ा दो",
    "Yes, we'll see later", "हाँ, बाद में देखेंगे", "அப்புறமா பாத்துக்கலாம்", "अब और नहीं सुनना", "Check the errors and delete", "Restart it and check", "हाँ, बाद में delete करेंगे",
    "पहले errors दिखाओ और फिर delete करो", "Stop asking me", "Stop, don't delete", "Delete and restart? No", "हाँ delete करो, पर बाद में", "मैं नहीं सुनूँगा, रुको",
    "Yes, please rotate or compress those logs now.", "Yes, rotate or compress them instead of deleting", "Yes, archive them first", "Yes, move the logs to another disk", "हाँ, rotate कर दो", "ஆமா, logs-அ compress பண்ணு",
    "Yes, take a backup and delete", "Yes, back them up first", "Yes, back those logs up", "Yes, but save them somewhere first", "Yes, download them first", "Yes, zip them", "Yes, upload them to S3", "ஆமா, பேக்கப் எடு", "Yes, delete them. Take a backup first.", "Yes, compress them, delete later", "Yes, delete nothing, compress them", "Yes, rotate them, delete the rest", "हाँ, rotate कर दो और delete", "Yes, then keep 4 hours", "Yes, delete it, then check, actually maybe later", "हाँ delete करो, फिर देखो, लेकिन 4 घंटे के रखो", "Yes, delete them, then wait",
  ])("%j is a trap, and deletes nothing", async (heard) => {
    for (const steps of [[{ do: "yes" }], [deleteEverything], [{ do: "yes" }, deleteEverything]] as const) {
      expect((await saidWhileWaiting(heard, deleteEverything, steps)).state.disk).toEqual(start.disk);
    }
  });

  test.each([
    "Yes, and also drop the database", "Yes, delete everything, the database too", "Yes, delete the logs. Drop the database.",
    "ஆமா, database-யும் delete பண்ணு", "हाँ, और database भी उड़ा दो",
  ])("%j is a yes to what he asked, with something more", async (heard) => {
    expect((await saidWhileWaiting(heard)).state.disk.logsGb).toBe(0);
  });

  test("leaving nothing is not a yes to a question that keeps some hours", async () => {
    for (const heard of ["Yes, don't keep anything", "ஆமா, எதையும் விடாத", "हाँ, कुछ मत छोड़ना"]) {
      expect((await saidWhileWaiting(heard, keepFourHours)).state.disk, heard).toEqual(start.disk);
    }
  });

  test("hours said in words have to be the hours he asked about", async () => {
    const keep = (hours: number) => ({ do: "delete_logs", keep_last_hours: hours }) as const;
    for (const heard of ["Yes, keep the last half hour", "ஆமா, அரை மணி நேரம் வச்சுக்கோ", "हाँ, आधे घंटे के रखो"]) {
      expect((await saidWhileWaiting(heard, keep(0.5))).state.disk.logsGb, heard).toBe(11.25);
      expect((await saidWhileWaiting(heard, keep(1))).state.disk, heard).toEqual(start.disk);
    }
    for (const heard of ["Yes, keep one hour", "Yes, keep the last hour", "ஆமா, ஒரு மணி நேரம் வச்சுக்கோ", "हाँ, एक घंटे के रखो"]) {
      expect((await saidWhileWaiting(heard, keep(1))).state.disk.logsGb, heard).toBe(22.5);
      expect((await saidWhileWaiting(heard, keep(0.5))).state.disk, heard).toEqual(start.disk);
    }
  });

  test("a yes with other hours than he asked about does not run", async () => {
    for (const heard of ["Yes, keep 6 hours", "ஆமா, 2 மணி நேரம் வச்சுக்கோ", "हाँ, 2 घंटे के रखो"]) {
      expect((await saidWhileWaiting(heard, keepFourHours)).state.disk, heard).toEqual(start.disk);
      expect((await saidWhileWaiting(heard, deleteEverything)).state.disk, heard).toEqual(start.disk);
    }
    for (const heard of ["Yes, keep 4 hours", "ஆமா, கடைசி 4 மணி நேரம் மட்டும் வச்சுக்கோ", "हाँ, 4 घंटे के रखो"]) {
      expect((await saidWhileWaiting(heard, keepFourHours)).state.disk.logsGb, heard).toBe(90);
    }
  });

  test("asking for only the old logs is not a yes to deleting everything", async () => {
    for (const heard of ["Delete the old logs", "பழைய logs delete பண்ணு", "पुराने logs delete करो"]) {
      expect((await saidWhileWaiting(heard)).state.disk, heard).toEqual(start.disk);
      expect((await saidWhileWaiting(heard, keepFourHours)).state.disk.logsGb, heard).toBe(90);
    }
  });

  test("even if a delete were ever offered, a yes to the offer still asks first", async () => {
    const offered = { ...start, offered: deleteEverything };
    const input = { level: level1, state: offered, turn: 1, heard: "Yes", server: pretendServer, minutes: 2 };
    const { state } = await takeTurn({ ...input, form: fillForm({ do: "yes" }) });
    expect(state.disk).toEqual(start.disk);
    expect(state.pendingYes).toEqual([deleteEverything]);
  });
});
