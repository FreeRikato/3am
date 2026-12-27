import type { LevelFacts } from "@/game/shapes";

export const level1Notes: LevelFacts["notes"] = {
  pay_fails: {
    spokenIn: "telugu",
    text: "హలో, రెండున్నర నుంచి Pay button నొక్కుతూనే ఉన్నాను. Something went wrong అనే వస్తోంది. కొంచెం చూడండి.",
    english: "Hello, I've been pressing the Pay button since half past two. It only says Something went wrong. Please have a look.",
    means: { hindi: "Pay करीब {since} से fail होने लगा था।", english: "So Pay started failing at about {since}." },
  },
  cart_kept: {
    spokenIn: "bengali",
    text: "আমার cart-এ সব জিনিস আছে, কিন্তু order হচ্ছে না। আবার প্রথম থেকে শুরু করতে হবে নাকি?",
    english: "Everything is still in my cart, but the order won't go through. Do I have to start all over again?",
    means: { hindi: "मतलब cart बचा हुआ है, बस order save नहीं हो पाया।", english: "So the cart is still there. Only the order couldn't be saved." },
  },
  app_retries: {
    spokenIn: "marathi",
    text: "मी एकदाच Pay दाबलं, पण app आपोआप परत परत try करतंय. दोनदा पैसे जाणार नाहीत ना?",
    english: "I pressed Pay only once, but the app keeps trying again on its own. I won't be charged twice, will I?",
    means: { hindi: "मतलब app fail हुए orders खुद बार-बार भेज रहा है।", english: "So the app keeps resending the failed orders by itself." },
  },
};
