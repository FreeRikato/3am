import { storySchema, type StoryInput } from "@/game/stories/form";

const paid = (order: string, who: string, amount: string, time: string, isMarked = false) => ({ cells: [order, who, amount, time, "Paid"], isMarked });
const payments = {
  page: "table" as const,
  address: "admin.kadai.example/payments",
  title: "Payments tonight",
  columns: ["Order", "Customer", "Amount", "Time", "Status"],
  rows: [paid("4127", "Asha", "₹600", "2:31"), paid("4127", "Asha", "₹600", "2:32", true), paid("4131", "Ravi", "₹340", "2:33"), paid("4133", "Meena", "₹1,250", "2:34"), paid("4133", "Meena", "₹1,250", "2:35", true)],
};
const rules = (retries: string, isMarked: boolean) => ({
  page: "table" as const,
  address: "admin.kadai.example/payments/rules",
  title: "When a payment is slow",
  columns: ["Rule", "Now"],
  rows: [
    { cells: ["Wait for an answer", "10 seconds"], isMarked: false },
    { cells: ["Then charge again", retries], isMarked },
    { cells: ["Check if the first one went through", "No"], isMarked: true },
  ],
});

const facts = {
  version: 1,
  id: "level-3",
  title: "Customers are charged twice",
  cause: "The payment service got slow. The app waited 10 seconds, then charged again, without checking if the first payment had gone through.",
  startsAt: "02:47",
  minutesPerTurn: 2,
  brokenMinutesBefore: 20,
  ordersPerMinute: 5,
  scoredMinutes: 120,
  facts: {
    people_upset: { means: "People see their money taken twice and complain", atStart: true, breaksTheApp: true, isTheCause: false },
    retrying: { means: "The app charges again by itself when an answer is slow", atStart: true, breaksTheApp: false, isTheCause: true },
    counts_twice: { means: "The same payment can be taken twice", atStart: true, breaksTheApp: false, isTheCause: true },
  },
  meter: { counts: "people charged twice so far", history: [0, 0, 6, 21], minutesBetween: 7, atStart: 38, most: 200, perMinute: 3, growsWhile: "retrying" },
  opening: [
    { who: "karthik", says: "Hey, sorry, wake up. Customers say we took their money twice. Selvam and Divya are here too." },
    { who: "divya", says: { hindi: "हाँ, एक order, और पैसे दो बार कटे। बहुत लोग बोल रहे हैं।", english: "Yeah, one order, and the money went twice. A lot of people are saying it." } },
  ],
  secondCall: {
    afterMinutes: 34,
    ringsEarlyAt: 140,
    opening: [
      { who: "karthik", says: "Hey... the complaints are back. I just told the client it's sorted." },
      {
        who: "selvam",
        says: {
          english: "{meter} people have been charged twice now. We never stopped the reason.",
          tamil: "இப்போ {meter} பேருக்கு ரெண்டு தடவை காசு போயிருக்கு. காரணத்த நாம நிறுத்தவே இல்ல.",
          hindi: "अब तक {meter} लोगों के पैसे दो बार कटे हैं। असली वजह हमने रोकी ही नहीं।",
        },
      },
    ],
  },
  runsOut: { starts: ["people_upset"], says: { who: "divya", says: { hindi: "Bank ने हमारे सारे payments रोक दिए। अब कोई pay नहीं कर पा रहा।", english: "The bank has blocked all our payments. Nobody can pay now." } } },
  answers: {
    problem: {
      who: "selvam",
      says: {
        english: "Some people pay once, but the money goes twice. I don't know why yet.",
        tamil: "சில பேர் ஒரு தடவை தான் pay பண்றாங்க, ஆனா ரெண்டு தடவை காசு போகுது. ஏன்னு இன்னும் தெரியல.",
        hindi: "कुछ लोग एक बार pay करते हैं, पर पैसे दो बार कटते हैं। क्यों, अभी पता नहीं।",
      },
    },
    customers: {
      broken: { who: "divya", says: { hindi: "एक बार Pay दबाया, पैसे दो बार कटे। करीब 2:27 से।", english: "They pressed Pay once, and the money went twice. Since about 2:27." } },
      working: { who: "divya", says: { hindi: "अभी complaints कम हैं। Orders आ रहे हैं।", english: "Fewer complaints right now. Orders are coming in." } },
    },
  },
  steps: [
    {
      id: "see_payments",
      kind: "look",
      about: "open the list of payments, or see who was charged twice",
      heardAs: ["payments", "show payments", "payment list", "see payments", "charged twice", "paid twice", "transactions", "how many people"],
      results: [
        {
          when: [],
          screen: { command: "open admin.kadai.example/payments", output: "{meter} people charged twice", page: payments },
          says: [
            {
              who: "selvam",
              says: {
                english: "See Asha. One order, paid twice, one minute apart. {meter} people like that so far.",
                tamil: "Asha-வ பாரு. ஒரே order, ஒரு நிமிஷ gap-ல ரெண்டு payment. இது மாதிரி {meter} பேர்.",
                hindi: "Asha को देखो। एक order, एक मिनट में दो payments. ऐसे {meter} लोग हैं।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "check_service",
      kind: "look",
      about: "check the payment service, the bank or the payment company, or how fast it answers",
      heardAs: ["payment service", "check payment service", "bank", "gateway", "payment company", "service slow", "error", "errors", "logs"],
      results: [
        {
          when: [],
          screen: { command: "tail -n 4 /var/log/shop/payments.log", output: "{now-1} INFO payment for order 4180 sent\n{now-1} WARN no answer after 10 seconds\n{now} INFO order 4180: first payment went through after 45 seconds\n{now} WARN payment service is slow", page: null },
          says: [
            {
              who: "selvam",
              says: {
                english: "The payment service is slow tonight. It says yes, but only after 45 seconds.",
                tamil: "Payment service இன்னைக்கு slow. Yes சொல்லுது, ஆனா 45 seconds கழிச்சு தான்.",
                hindi: "Payment service आज slow है। Yes बोलता है, पर 45 seconds बाद।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "see_retry",
      kind: "look",
      about: "find out why or when the app charges again, or open the retry setting",
      heardAs: ["try again", "when try again", "charge again", "why charge", "why twice", "why charged twice", "payment slow", "retry", "retry setting", "check retries", "show retries", "setting", "settings", "rule", "rules"],
      results: [
        {
          when: [{ fact: "retrying", is: true }],
          screen: { command: "open admin.kadai.example/payments/rules", output: "charge again: on", page: rules("On, up to 3 times", true) },
          showsCause: true,
          says: [
            {
              who: "selvam",
              says: {
                english: "Here it is. After 10 seconds the app charges again, and never checks if the first one worked.",
                tamil: "இதோ. 10 seconds-ல answer வரலன்னா app மறுபடி charge பண்ணுது. முதல் payment போச்சான்னு பாக்கறதே இல்ல.",
                hindi: "ये रहा। 10 seconds बाद app फिर से charge करता है, पहला payment हुआ या नहीं, देखता ही नहीं।",
              },
            },
          ],
        },
        {
          when: [],
          screen: { command: "open admin.kadai.example/payments/rules", output: "charge again: off", page: rules("Off", false) },
          showsCause: true,
          says: [
            {
              who: "selvam",
              says: {
                english: "Retries are off now. But it still never checks if the first payment worked.",
                tamil: "Retries இப்போ off. ஆனா முதல் payment போச்சான்னு இன்னும் பாக்கறது இல்ல.",
                hindi: "Retries अब off हैं। पर पहला payment हुआ या नहीं, ये अभी भी नहीं देखता।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "see_releases",
      kind: "look",
      about: "find out what changed before it broke, or open the release history",
      heardAs: ["what changed", "change", "when start", "release", "releases", "new version", "update", "deploy", "undo", "undo release", "roll back"],
      results: [
        {
          when: [],
          screen: {
            command: "open releases.kadai.example",
            output: "v42 is live",
            page: { page: "releases", releases: [{ name: "v42", when: "last week", note: "New checkout button.", live: true }, { name: "v41", when: "last month", note: "Faster search.", live: false }] },
          },
          says: [
            {
              who: "selvam",
              says: {
                english: "No release tonight, so nothing to undo. Our app is the same as last week.",
                tamil: "இன்னைக்கு release எதுவும் இல்ல, undo பண்ண ஒண்ணும் இல்ல. App போன வாரம் மாதிரியே தான் இருக்கு.",
                hindi: "आज कोई release नहीं हुआ, तो undo करने को कुछ नहीं। App पिछले हफ़्ते जैसा ही है।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "stop_retries",
      kind: "real_fix",
      about: "stop the retries, so the app does not charge again by itself",
      heardAs: ["stop retries", "stop retry", "stop retrying", "stop trying again", "stop charging again", "turn off retries", "turn off retry", "switch off retries", "disable retries", "dont retry", "dont try again", "dont charge again"],
      results: [
        {
          when: [{ fact: "retrying", is: true }],
          screen: { command: "sudo shop-pay retries off", output: "charge again: off", page: null },
          stops: ["retrying"],
          says: [
            {
              who: "selvam",
              says: {
                english: "Retries are off. But if someone presses Pay again, it can still take money twice.",
                tamil: "Retries off பண்ணிட்டேன். ஆனா யாராவது மறுபடி Pay அழுத்தினா, இன்னும் ரெண்டு தடவை போகலாம்.",
                hindi: "Retries बंद कर दिए। पर कोई फिर से Pay दबाए, तो पैसे अब भी दो बार कट सकते हैं।",
              },
            },
          ],
        },
        {
          when: [],
          counts: false,
          says: [{ who: "selvam", says: { english: "The retries are already off.", tamil: "Retries ஏற்கனவே off-ல தான் இருக்கு.", hindi: "Retries पहले से off हैं।" } }],
        },
      ],
    },
    {
      id: "count_once",
      kind: "real_fix",
      about: "make each payment count only once, check the first payment before charging, or give each payment its own number or key",
      heardAs: ["count once", "payment count once", "payment count only once", "only once", "charge once", "charge only once", "check first payment", "block duplicates", "block second", "second payment", "stop duplicates", "duplicate", "unique number", "own number", "payment number"],
      results: [
        {
          when: [{ fact: "retrying", is: true }],
          counts: false,
          offers: "stop_retries",
          says: [
            {
              who: "selvam",
              says: {
                english: "Yes, but the app is still charging again by itself. Should I stop the retries first?",
                tamil: "சரி, ஆனா app இன்னும் தானா மறுபடி charge பண்ணிட்டு இருக்கு. முதல்ல retries-ஐ நிறுத்தட்டுமா?",
                hindi: "ठीक है, पर app अभी भी खुद फिर से charge कर रहा है। पहले retries रोक दूँ?",
              },
            },
          ],
        },
        {
          when: [],
          asks: {
            says: {
              english: "I'll give each payment its own number. Nobody can pay for one minute while I do it. Sure?",
              tamil: "ஒவ்வொரு payment-க்கும் ஒரு number குடுக்கறேன். அதுக்கு ஒரு நிமிஷம் யாரும் pay பண்ண முடியாது. Sure-ஆ?",
              hindi: "हर payment को अपना number देता हूँ। इसमें एक मिनट कोई pay नहीं कर पाएगा। Sure?",
            },
            yes: "pauses payments for one minute. After that, one order can only be charged once.",
            no: "changes nothing.",
          },
          screen: { command: "sudo shop-pay one-charge-per-order on", output: "each order can be charged once\npayments are open again", page: null },
          stops: ["counts_twice", "people_upset"],
          says: [
            {
              who: "selvam",
              says: {
                english: "Done. The same payment can't go twice now, even on a slow night. That's the real fix.",
                tamil: "Done. இனிமே ஒரே payment ரெண்டு தடவை போகாது, service slow-ஆ இருந்தாலும். இது தான் real fix.",
                hindi: "Done. अब एक payment दो बार नहीं कटेगा, service slow हो तब भी। यही असली fix है।",
              },
            },
            { who: "divya", says: { hindi: "नए orders में पैसे एक ही बार कट रहे हैं। बाकी के refunds मैं सुबह भेज दूँगी।", english: "New orders are charged just once. I'll send the other refunds in the morning." } },
          ],
        },
      ],
    },
    {
      id: "refund_few",
      kind: "tempting_fix",
      about: "refund the people who complained",
      heardAs: ["refund", "refunds", "refund people", "refund customers", "refund complained", "refund charged twice", "refund everyone charged twice", "money back", "give money back", "return money"],
      results: [
        {
          when: [{ part: 1 }],
          screen: { command: "sudo shop-pay refund --who complained", output: "12 refunds sent", page: null },
          stops: ["people_upset"],
          says: [
            { who: "selvam", says: { english: "Done. The 12 people who complained got their money back.", tamil: "Done. Complain பண்ண 12 பேருக்கும் காசு திருப்பி அனுப்பிட்டேன்.", hindi: "Done. जिन 12 लोगों ने complain किया, उनके पैसे वापस भेज दिए।" } },
            { who: "karthik", says: "Oh, nice. I'll tell the client it's sorted. Go sleep, all of you." },
          ],
        },
        {
          when: [],
          screen: { command: "sudo shop-pay refund --who complained", output: "19 refunds sent", page: null },
          says: [
            {
              who: "selvam",
              says: {
                english: "Refunded 19 more. But the app can still charge the next person twice.",
                tamil: "இன்னும் 19 பேருக்கு refund பண்ணிட்டேன். ஆனா அடுத்த ஆளுக்கும் ரெண்டு தடவை போகலாம்.",
                hindi: "19 और लोगों को refund कर दिया। पर अगले आदमी के पैसे भी दो बार कट सकते हैं।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "refund_everyone",
      kind: "costly_fix",
      about: "refund every payment made tonight, for everyone",
      heardAs: ["refund everyone", "refund everybody", "refund all", "refund every payment", "everyone money back"],
      results: [
        {
          when: [],
          asks: {
            says: {
              english: "Everyone who paid tonight? Most of them paid only once, so the shop loses that money. Sure?",
              tamil: "இன்னைக்கு pay பண்ண எல்லாருக்குமா? நிறைய பேர் ஒரு தடவை தான் pay பண்ணாங்க, shop-க்கு நஷ்டம். Sure-ஆ?",
              hindi: "आज जिसने भी pay किया, सबको? ज़्यादातर ने एक ही बार दिया, shop का नुकसान होगा। Sure?",
            },
            yes: "gives everyone their money back, even people who were charged correctly.",
            no: "changes nothing.",
          },
          screen: { command: "sudo shop-pay refund --who everyone", output: "every payment from tonight was refunded", page: null },
          stops: ["people_upset"],
          says: [
            {
              who: "selvam",
              says: {
                english: "Done. Everyone got their money back, even the ones who were charged correctly.",
                tamil: "Done. எல்லாருக்கும் காசு திருப்பி அனுப்பிட்டேன், சரியா pay பண்ணவங்களுக்கும் சேத்து.",
                hindi: "Done. सबके पैसे वापस चले गए, जिनके सही कटे थे उनके भी।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "restart_app",
      kind: "tempting_fix",
      about: "restart the app or the server",
      heardAs: ["restart", "reboot", "restart app", "restart server", "turn it off and on", "switch it off and on"],
      results: [
        {
          when: [],
          screen: { command: "sudo systemctl restart shop", output: "shop.service restarted", page: null },
          says: [
            {
              who: "selvam",
              says: {
                english: "Restarted. Nothing changed. The app follows the same rules as before.",
                tamil: "Restart பண்ணிட்டேன். எதுவும் மாறல. App பழைய rules படி தான் ஓடுது.",
                hindi: "Restart कर दिया। कुछ नहीं बदला। App उन्हीं पुराने rules पर चल रहा है।",
              },
            },
          ],
        },
      ],
    },
  ],
  hints: [
    {
      step: "see_payments",
      why: "See what really happened to one order.",
      say: { english: "Show me the payments", tamil: "Payments-ஐ காட்டு", hindi: "Payments दिखाओ" },
      offer: { english: "Should I open the payments?", tamil: "Payments-ஐ open பண்ணட்டுமா?", hindi: "Payments खोलूँ?" },
    },
    {
      step: "see_retry",
      why: "Who pressed the second time? Maybe the app did.",
      say: { english: "When does the app try again?", tamil: "App எப்போ மறுபடி try பண்ணுது?", hindi: "App फिर से try कब करता है?" },
      offer: { english: "Should I see when the app charges again?", tamil: "App எப்போ மறுபடி charge பண்ணுதுன்னு பாக்கட்டுமா?", hindi: "देखूँ, app फिर से charge कब करता है?" },
    },
    {
      step: "stop_retries",
      why: "The app pays again by itself. Stop that first.",
      say: { english: "Stop the retries", tamil: "Retries-ஐ நிறுத்து", hindi: "Retries बंद करो" },
      offer: { english: "Should I stop the retries?", tamil: "Retries-ஐ நிறுத்தட்டுமா?", hindi: "Retries रोक दूँ?" },
    },
    {
      step: "count_once",
      why: "Now make a second charge impossible.",
      say: { english: "Make each payment count only once", tamil: "ஒவ்வொரு payment-உம் ஒரு தடவை மட்டும் count ஆகணும்", hindi: "हर payment सिर्फ़ एक बार count हो" },
      offer: { english: "Should I make each payment count only once?", tamil: "ஒவ்வொரு payment-உம் ஒரு தடவை மட்டும் count ஆகுற மாதிரி பண்ணட்டுமா?", hindi: "हर payment सिर्फ़ एक बार count हो, ऐसा कर दूँ?" },
    },
  ],
  report: {
    didWell: {
      found_first: "You found the cause before you changed anything.",
      first_call_fix: "You fixed the cause in the first call, so the phone never rang again.",
      looked_first: "You looked before you touched anything.",
      back_again: "You calmed down the people who complained.",
      picked_up: "You picked up the phone in the middle of the night.",
    },
    missed: {
      hung_up_while_broken: { text: "You hung up while people could still be charged twice.", nextTime: "Stay on the call until each payment counts only once." },
      costly: { text: "You refunded everyone, even people who were charged correctly.", nextTime: "Refund only the second charge, and fix the cause first." },
      fixed_blind: { text: "You gave money back before you found out why it was taken twice.", nextTime: "Ask why the app charged again. A refund does not stop the next one." },
      left_it: { text: "You saw the cause and left it there, so the phone rang again.", nextTime: "Stop the retries, then make each payment count once, before you end the call." },
      hung_up_early: { text: "You hung up with the cause still there.", nextTime: "Stop the retries, then make each payment count only once." },
      changed_first: { text: "You changed things before you looked at anything.", nextTime: "Look at the payments first." },
      never_asked: { text: "You never found out why the app charged again.", nextTime: "Ask when the app tries again, and what it checks first." },
      nothing: { text: "Nothing that mattered.", nextTime: "Set an alert for two payments on the same order." },
    },
  },
  screen: {
    choice: "Charged twice",
    calling: "Customers are being charged twice.",
    callingAgain: "More people are complaining.",
    counter: [
      { when: [{ fact: "counts_twice", is: true }], small: "Charged twice", big: "{meter} people", isGood: false },
      { when: [], small: "Payments are", big: "safe again", isGood: true },
    ],
    endings: {
      none: { title: "Still charging people twice", next: "One star needs the complaints to stop before the call ends." },
      one: { title: "It will happen again", next: "Two stars need the cause fixed. The app can still charge people twice." },
      two: { title: "Fixed, but money was lost", next: "Three stars need a fix that does not give correct payments back." },
      three: { title: "Fixed for good", next: "Each payment counts only once now, even when the payment service is slow." },
    },
  },
} as const satisfies StoryInput;

export const level3 = storySchema.parse(facts);
