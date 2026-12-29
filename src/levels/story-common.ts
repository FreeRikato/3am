import type { StoryLine } from "@/game/stories/form";
import type { Words } from "./words";

const selvam = (says: Words): StoryLine => ({ who: "selvam", says });
const karthik = (says: string): StoryLine => ({ who: "karthik", says });

export const commonLines = {
  nudge: karthik("Hello? You there?"),
  want_update: karthik("What do I tell the client?"),
  told_too_early: karthik("Wait, is that done already? I'll just say we're on it."),
  told_working: karthik("Okay, that I can tell them. Thanks."),
  how_long: karthik("That's what the client is asking me. I don't know yet."),
  client_broken: karthik("They're awake. They want to know when this will be fixed."),
  client_working: karthik("It looks okay to them for now. They're asking if it'll stay that way."),
  off_topic: karthik("Sorry, can we fix this first?"),
  cancelled: selvam({ english: "Okay, leaving it. I'm not changing that.", tamil: "சரி, விட்டுடுறேன். அத மாத்தல.", hindi: "ठीक है, रहने देता हूँ। वो नहीं बदल रहा।" }),
  nothing_to_stop: selvam({ english: "Okay, I'm not touching anything.", tamil: "சரி, நான் எதையும் தொடல.", hindi: "ठीक है, मैं कुछ नहीं छू रहा।" }),
  nothing_waiting: selvam({
    english: "Yes to what? I'm not waiting on anything. What should I do?",
    tamil: "எதுக்கு yes? நான் எதுக்கும் wait பண்ணல. என்ன பண்ணணும்?",
    hindi: "किस बात का yes? मैं किसी चीज़ का wait नहीं कर रहा। क्या करूँ?",
  }),
  what_if: selvam({
    english: "I can't say before we try. Tell me if I should do it.",
    tamil: "பண்ணிப் பாக்காம சொல்ல முடியாது. பண்ணணும்னா சொல்லு.",
    hindi: "करके देखे बिना नहीं बता सकता। करना है तो बोलो।",
  }),
  cant: selvam({ english: "I can't do that from here.", tamil: "அத இங்க இருந்து பண்ண முடியாது.", hindi: "वो यहाँ से नहीं हो सकता।" }),
  unclear: selvam({ english: "Sorry, you broke up. Say that again?", tamil: "Sorry, voice கட் ஆச்சு. மறுபடி சொல்லு?", hindi: "Sorry, आवाज़ कट गई। फिर से बोलो?" }),
  yes_or_no: selvam({ english: "Just say yes or no.", tamil: "Yes இல்ல no மட்டும் சொல்லு.", hindi: "बस yes या no बोलो।" }),
} as const satisfies Record<string, StoryLine>;
export type CommonLine = keyof typeof commonLines;
