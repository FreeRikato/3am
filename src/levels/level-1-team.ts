import type { LevelFacts } from "@/game/shapes";

export const level1Team: LevelFacts["team"] = {
  karthik: {
    opening_first: "Hey, sorry, were you sleeping? Nobody's able to place an order. Selvam and Divya are here too.",
    opening_second: "Hey... you're not going to like this. I just told the client it's fixed.",
    opening_second_fixed: "Hey... it's back. I told the client it's fixed, like we said.",
    opening_second_honest: "Hey... it's back. At least I told the client we're still on it.",
    opening_second_wants_log: "Hey... it's back. And the client wants to see the log from when it broke.",
    opening_second_fixed_wants_log: "Hey... I told the client it's fixed, like we said. Now they want the log from when it broke.",
    nudge: "Hello? You there?",
    not_telling: "I'm not telling the client anything for ten minutes.",
    here: "Yeah, I'm here.",
    hand_over: "{name} is on that.",
    fix_first: "Sorry, can we fix this first?",
    how_long: "That's what the client is asking me. I don't know yet.",
    client_down: "They're awake. They want to know when orders will work.",
    client_up: "They can see orders coming in. They're asking if it'll stay.",
    want_update: "What do I tell the client?",
    update_clear: "Okay, that I can tell them. Thanks.",
    update_fixed: "Okay. I'll tell them it's fixed.",
    update_unsure: "Wait, is that done already? I'll just say we're on it.",
    update_vague: "Okay. I'll just say we're on it.",
  },
  divya: {
    opening_first: { hindi: "Hi. हाँ, बहुत complaints आ रही हैं।", english: "Hi. Yeah, it's a lot of complaints." },
    here: { hindi: "हाँ, बोलो।", english: "Yeah, tell me." },
    hand_over: { hindi: "वो {name} देख रहे हैं।", english: "{name} is on that." },
    fix_first: { hindi: "पहले ये ठीक कर लें?", english: "Can we fix this first?" },
    customers_down: {
      hindi: 'Pay दबाते हैं, और बस "Something went wrong" आता है। करीब {since} से।',
      english: 'They press Pay and just get "Something went wrong". Since about {since}.',
    },
    customers_up: {
      hindi: "Orders हो रहे हैं। पर जो पहले fail हुए थे, app उन्हें खुद बार-बार भेज रहा है।",
      english: "Orders are going through. But the app keeps resending the ones that failed.",
    },
    orders_down: { hindi: "नहीं, orders नहीं आ रहे।", english: "No, orders aren't coming in." },
    orders_up: { hindi: "हाँ, orders आ रहे हैं।", english: "Yeah, orders are coming in." },
    orders_back: { hindi: "रुको, एक order आया। दो। हाँ, आ रहे हैं।", english: "Wait, one order came. Two. Yeah, they're coming." },
    orders_stopped: { hindi: "Orders फिर से रुक गए।", english: "Orders stopped again." },
  },
};
