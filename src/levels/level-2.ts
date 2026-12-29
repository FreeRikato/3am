import { storySchema, type StoryInput } from "@/game/stories/form";

const chart = { page: "chart", address: "status.kadai.example/database", title: "Connections to the database" } as const;
const newRelease = { name: "v43", when: "today, 2:05 AM", note: "Night offers on the home page. Opens a new database connection for every visitor." };
const oldRelease = { name: "v42", when: "last week", note: "New checkout button." };

const facts = {
  version: 1,
  id: "level-2",
  title: "The app loads forever",
  cause: "Tonight's release opened a new database connection for every visitor and never gave one back. When all 100 were taken, the app could only wait.",
  startsAt: "02:47",
  minutesPerTurn: 2,
  brokenMinutesBefore: 20,
  ordersPerMinute: 5,
  scoredMinutes: 120,
  facts: {
    stuck: { means: "Every connection is taken, so every page loads forever", atStart: true, breaksTheApp: true, isTheCause: false },
    leaking: { means: "The new release never gives its connections back", atStart: true, breaksTheApp: false, isTheCause: true },
  },
  meter: { counts: "database connections in use, out of 100", history: [4, 4, 31, 74, 100], minutesBetween: 11, atStart: 100, most: 100, perMinute: 2, growsWhile: "leaking" },
  opening: [
    { who: "karthik", says: "Hey, sorry to wake you. The app opens, and then it just keeps loading. Selvam and Divya are here too." },
    { who: "divya", says: { hindi: "हाँ, सब यही बोल रहे हैं, app घूमता ही रहता है।", english: "Yeah, everyone says the same thing. It just keeps spinning." } },
  ],
  secondCall: {
    afterMinutes: 27,
    ringsEarlyAt: 70,
    opening: [
      { who: "karthik", says: "Hey... it's getting slow again. I just told the client it's fixed." },
      {
        who: "selvam",
        says: {
          english: "{meter} of the 100 connections are taken again, and it's climbing.",
          tamil: "100 connections-ல {meter} மறுபடியும் busy, இன்னும் ஏறுது.",
          hindi: "100 में से {meter} connections फिर से busy हैं, और बढ़ रहे हैं।",
        },
      },
    ],
  },
  runsOut: { starts: ["stuck"], says: { who: "divya", says: { hindi: "App फिर से अटक गया। कुछ नहीं खुल रहा।", english: "The app is stuck again. Nothing opens." } } },
  answers: {
    problem: {
      who: "selvam",
      says: {
        english: "The app opens, but then it waits for something and never finishes. I don't know what yet.",
        tamil: "App open ஆகுது, ஆனா எதுக்கோ wait பண்ணிட்டே இருக்கு. எதுக்குன்னு இன்னும் தெரியல.",
        hindi: "App खुलता है, पर किसी चीज़ का wait करता रहता है। किसका, अभी पता नहीं।",
      },
    },
    customers: {
      broken: { who: "divya", says: { hindi: "App खुलता है, फिर बस loading. करीब 2:27 से।", english: "The app opens, then it only says loading. Since about 2:27." } },
      working: { who: "divya", says: { hindi: "अभी app खुल रहा है। Orders आ रहे हैं।", english: "The app is opening now. Orders are coming in." } },
    },
  },
  steps: [
    {
      id: "check_errors",
      kind: "look",
      about: "read the app's newest log lines or errors, or find out what the app is waiting for",
      heardAs: ["waiting for", "error", "errors", "log", "logs", "stuck on", "why slow", "why loading"],
      results: [
        {
          when: [{ fact: "stuck", is: true }],
          screen: {
            command: "tail -n 4 /var/log/shop/app.log",
            output: "{now-1} ERROR GET /home timed out: no free database connection\n{now-1} ERROR GET /cart timed out: no free database connection\n{now} ERROR GET /home timed out: no free database connection\n{now} ERROR GET /pay timed out: no free database connection",
            page: null,
          },
          says: [
            {
              who: "selvam",
              says: {
                english: "It's waiting for the database. Every line says no free connection.",
                tamil: "Database-க்காக wait பண்ணுது. எல்லா line-லயும் free connection இல்லன்னு வருது.",
                hindi: "Database का wait कर रहा है। हर line में लिखा है, कोई free connection नहीं।",
              },
            },
          ],
        },
        {
          when: [],
          screen: { command: "tail -n 4 /var/log/shop/app.log", output: "{now-1} INFO GET /home 200\n{now-1} INFO POST /orders 201 created\n{now} WARN database connection opened, none given back\n{now} INFO GET /home 200", page: null },
          says: [
            {
              who: "selvam",
              says: {
                english: "No errors right now. But it keeps opening database connections and gives none back.",
                tamil: "இப்போ error இல்ல. ஆனா database connections open பண்ணிட்டே இருக்கு, எதையும் திருப்பி தரல.",
                hindi: "अभी error नहीं है। पर database connections खोलता जा रहा है, वापस एक भी नहीं देता।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "count_connections",
      kind: "look",
      about: "count the database connections, open the connection graph, or check the database",
      heardAs: ["connection", "connections", "how many connections", "graph", "check database", "how database", "database full", "database okay", "database down"],
      results: [
        {
          when: [{ fact: "stuck", is: true }],
          screen: { command: "open status.kadai.example/database", output: "{meter} of 100 connections in use", page: chart },
          says: [
            {
              who: "selvam",
              says: {
                english: "All 100 connections are taken, like 100 phone lines, all busy. Normally it's about 4.",
                tamil: "100 connections-உம் busy. 100 phone line-உம் busy மாதிரி. எப்பவும் 4 தான் இருக்கும்.",
                hindi: "सारे 100 connections busy हैं, जैसे 100 phone lines busy हों। वैसे 4 ही रहते हैं।",
              },
            },
          ],
        },
        {
          when: [],
          screen: { command: "open status.kadai.example/database", output: "{meter} of 100 connections in use", page: chart },
          says: [
            {
              who: "selvam",
              says: {
                english: "{meter} of 100 are taken, and the line only goes up. Nobody gives one back.",
                tamil: "100-ல {meter} busy. ஏறிட்டே போகுது, எதுவும் திரும்பி வரல.",
                hindi: "100 में से {meter} busy हैं, और बढ़ते ही जा रहे हैं। वापस कोई नहीं आता।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "check_machine",
      kind: "look",
      about: "check the CPU, the memory, the disk or the server itself",
      heardAs: ["cpu", "memory", "disk", "space", "check server", "how server", "server okay"],
      results: [
        {
          when: [],
          screen: { command: "uptime && free -h | head -n 2", output: "{now} up 41 days, load average: 0.12, 0.15, 0.14\n       total   used   free\nMem:   7.8Gi   2.1Gi  5.7Gi", page: null },
          says: [
            {
              who: "selvam",
              says: {
                english: "The server is fine. CPU, memory, disk, all normal. It's only waiting.",
                tamil: "Server நல்லா இருக்கு. CPU, memory, disk எல்லாம் normal. சும்மா wait பண்ணுது.",
                hindi: "Server ठीक है। CPU, memory, disk सब normal. बस wait कर रहा है।",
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
      heardAs: ["what changed", "change", "when start", "release", "releases", "new version", "update", "deploy", "since when", "who taking", "what taking"],
      results: [
        {
          when: [{ fact: "leaking", is: true }],
          screen: { command: "open releases.kadai.example", output: "v43 is live", page: { page: "releases", releases: [{ ...newRelease, live: true }, { ...oldRelease, live: false }] } },
          showsCause: true,
          says: [
            {
              who: "selvam",
              says: {
                english: "A release went out at 2:05, for night offers. It opens a connection for every visitor and never closes it.",
                tamil: "2:05-க்கு ஒரு release போயிருக்கு, night offers-க்கு. ஒவ்வொருத்தருக்கும் connection open பண்ணுது, close பண்றதே இல்ல.",
                hindi: "2:05 पर एक release गया, night offers वाला। हर visitor के लिए connection खोलता है, बंद नहीं करता।",
              },
            },
          ],
        },
        {
          when: [],
          screen: { command: "open releases.kadai.example", output: "v42 is live", page: { page: "releases", releases: [{ ...newRelease, live: false }, { ...oldRelease, live: true }] } },
          says: [{ who: "selvam", says: { english: "We're back on last week's release.", tamil: "போன வார release-க்கு திரும்பிட்டோம்.", hindi: "हम पिछले हफ़्ते वाले release पर आ गए।" } }],
        },
      ],
    },
    {
      id: "restart_app",
      kind: "tempting_fix",
      about: "restart the app or the server",
      heardAs: ["restart", "reboot", "restart app", "restart server", "turn it off and on", "switch it off and on", "start again"],
      results: [
        {
          when: [{ part: 1 }],
          screen: { command: "sudo systemctl restart shop", output: "shop.service restarted", page: null },
          stops: ["stuck"],
          meterTo: 4,
          says: [
            { who: "selvam", says: { english: "Restarted. It's opening now.", tamil: "Restart பண்ணிட்டேன். இப்போ open ஆகுது.", hindi: "Restart कर दिया। अब खुल रहा है।" } },
            { who: "karthik", says: "Oh, thank God. I'll tell the client it's fixed. Go sleep, all of you." },
          ],
        },
        {
          when: [],
          screen: { command: "sudo systemctl restart shop", output: "shop.service restarted", page: null },
          stops: ["stuck"],
          meterTo: 4,
          says: [
            {
              who: "selvam",
              says: {
                english: "Restarted. That buys us some minutes, but the connections are climbing again.",
                tamil: "Restart பண்ணிட்டேன். கொஞ்ச நேரம் ஓடும், ஆனா connections மறுபடி ஏறுது.",
                hindi: "Restart कर दिया। थोड़ी देर चलेगा, पर connections फिर से बढ़ रहे हैं।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "undo_release",
      kind: "real_fix",
      about: "undo or roll back tonight's release and go back to last week's version",
      heardAs: ["undo", "undo release", "roll back", "rollback", "revert", "old version", "last version", "previous version", "previous release", "go back", "remove release"],
      results: [
        {
          when: [{ fact: "leaking", is: true }],
          asks: {
            says: {
              english: "I'll go back to last week's version. The night offers go away till morning. Sure?",
              tamil: "போன வார version-க்கு போயிடுறேன். Night offers காலை வரைக்கும் இருக்காது. Sure-ஆ?",
              hindi: "पिछले हफ़्ते वाले version पर जाता हूँ। Night offers सुबह तक नहीं दिखेंगे। Sure?",
            },
            yes: "brings back last week's version. The night offers wait till morning.",
            no: "changes nothing.",
          },
          screen: { command: "sudo shop-release v42", output: "v42 is live, shop.service restarted\n4 of 100 database connections in use", page: null },
          stops: ["leaking", "stuck"],
          meterTo: 4,
          says: [
            {
              who: "selvam",
              says: {
                english: "Done, we're on last week's version. Only 4 connections, and it stays at 4. That's the real fix.",
                tamil: "Done, போன வார version-ல இருக்கோம். 4 connections தான், ஏறல. இது தான் real fix.",
                hindi: "Done, पिछले हफ़्ते वाले version पर हैं। सिर्फ़ 4 connections, और बढ़ नहीं रहे। यही असली fix है।",
              },
            },
            { who: "divya", says: { hindi: "रुको... खुल गया! Orders आ रहे हैं।", english: "Wait... it opened! Orders are coming in." } },
          ],
        },
        {
          when: [],
          counts: false,
          says: [{ who: "selvam", says: { english: "We're already on last week's version.", tamil: "ஏற்கனவே போன வார version-ல தான் இருக்கோம்.", hindi: "पहले से पिछले हफ़्ते वाले version पर हैं।" } }],
        },
      ],
    },
    {
      id: "restart_database",
      kind: "costly_fix",
      about: "restart the database, or cut off or kill all its connections",
      heardAs: ["restart database", "reboot database", "kill connections", "close connections", "cut connections", "clear connections", "drop connections", "free connections"],
      results: [
        {
          when: [],
          asks: {
            says: {
              english: "That cuts off everyone in the middle of paying, and those orders are lost. Sure?",
              tamil: "இப்போ pay பண்ணிட்டு இருக்கறவங்க எல்லாம் cut ஆயிடுவாங்க, அந்த orders போயிடும். Sure-ஆ?",
              hindi: "जो अभी pay कर रहे हैं, सब cut हो जाएँगे, वो orders चले जाएँगे। Sure?",
            },
            yes: "cuts off everyone who is paying now. Their orders are lost.",
            no: "changes nothing.",
          },
          screen: { command: "sudo systemctl restart postgresql", output: "postgresql.service restarted\n12 payments were cut off halfway", page: null },
          stops: ["stuck"],
          meterTo: 4,
          says: [
            {
              who: "selvam",
              says: {
                english: "Done. The app opens again, but 12 payments were cut off halfway.",
                tamil: "Done. App மறுபடி open ஆகுது, ஆனா 12 payments பாதில cut ஆயிடுச்சு.",
                hindi: "Done. App फिर से खुल रहा है, पर 12 payments बीच में cut हो गए।",
              },
            },
          ],
        },
      ],
    },
    {
      id: "more_connections",
      kind: "tempting_fix",
      about: "allow more database connections, or get a bigger server",
      heardAs: ["more connections", "increase connections", "increase limit", "raise limit", "add connections", "bigger server", "bigger database", "add server"],
      results: [
        {
          when: [],
          counts: false,
          says: [
            {
              who: "selvam",
              says: {
                english: "I could allow more, but those would fill up too. Something is taking them and not giving them back.",
                tamil: "அதிகமா குடுக்கலாம், ஆனா அதுவும் full ஆயிடும். ஏதோ ஒண்ணு எடுத்துட்டு திருப்பி தரல.",
                hindi: "ज़्यादा दे सकता हूँ, पर वो भी भर जाएँगे। कोई ले रहा है और वापस नहीं दे रहा।",
              },
            },
          ],
        },
      ],
    },
  ],
  hints: [
    {
      step: "check_errors",
      why: "The app is waiting for something. Find out what.",
      say: { english: "Selvam, what is the app waiting for?", tamil: "Selvam, app எதுக்காக wait பண்ணுது?", hindi: "Selvam, app किसका wait कर रहा है?" },
      offer: { english: "Should I check what the app is waiting for?", tamil: "App எதுக்கு wait பண்ணுதுன்னு பாக்கட்டுமா?", hindi: "देखूँ, app किसका wait कर रहा है?" },
    },
    {
      step: "count_connections",
      why: "Connections are like phone lines. Are they all busy?",
      say: { english: "How many connections are in use?", tamil: "எத்தனை connections use-ல இருக்கு?", hindi: "कितने connections use में हैं?" },
      offer: { english: "Should I count the connections?", tamil: "எத்தனை connections இருக்குன்னு பாக்கட்டுமா?", hindi: "देखूँ, कितने connections हैं?" },
    },
    {
      step: "see_releases",
      why: "It worked yesterday, so something is new.",
      say: { english: "What changed tonight?", tamil: "இன்னைக்கு night என்ன மாறுச்சு?", hindi: "आज रात क्या बदला?" },
      offer: { english: "Should I see what changed tonight?", tamil: "இன்னைக்கு night என்ன மாறுச்சுன்னு பாக்கட்டுமா?", hindi: "देखूँ, आज रात क्या बदला?" },
    },
    {
      step: "undo_release",
      why: "The new release takes every line. Take it back.",
      say: { english: "Undo the release", tamil: "அந்த release-ஐ undo பண்ணு", hindi: "वो release undo करो" },
      offer: { english: "Should I undo tonight's release?", tamil: "இன்னைக்கு release-ஐ undo பண்ணட்டுமா?", hindi: "आज वाला release undo कर दूँ?" },
    },
  ],
  report: {
    didWell: {
      found_first: "You found the cause before you changed anything.",
      first_call_fix: "You fixed the cause in the first call, so the phone never rang again.",
      looked_first: "You looked before you touched anything.",
      back_again: "You got the app opening again.",
      picked_up: "You picked up the phone in the middle of the night.",
    },
    missed: {
      hung_up_while_broken: { text: "You hung up while the app was still stuck.", nextTime: "Stay on the call until the app opens again." },
      costly: { text: "You cut off people who were paying, and lost their orders.", nextTime: "Find the fix that hurts nobody, before you cut anyone off." },
      fixed_blind: { text: "You got the app moving before you found out what had stopped it.", nextTime: "Ask what changed. A restart only hides the problem for a few minutes." },
      left_it: { text: "You saw the cause and left it there, so the phone rang again.", nextTime: "Undo the release before you end the call." },
      hung_up_early: { text: "You hung up with the cause still there.", nextTime: "Undo the release before you hang up." },
      changed_first: { text: "You changed things before you looked at anything.", nextTime: "Ask what the app is waiting for first." },
      never_asked: { text: "You never found out what changed.", nextTime: "Ask what changed before it broke. It is often the last release." },
      nothing: { text: "Nothing that mattered.", nextTime: "Set an alert for when 80 of the 100 connections are taken." },
    },
  },
  screen: {
    choice: "Loads forever",
    calling: "The shop’s app never stops loading.",
    callingAgain: "The app is getting slow again.",
    counter: [
      { when: [{ fact: "stuck", is: true }], small: "App stuck for", big: "{minutes} minutes", isGood: false },
      { when: [{ fact: "leaking", is: true }], small: "Connections taken", big: "{meter} of 100", isGood: false },
      { when: [], small: "The app is", big: "opening", isGood: true },
    ],
    endings: {
      none: { title: "The app is still stuck", next: "One star needs the app opening when the call ends." },
      one: { title: "It will get stuck again", next: "Two stars need the cause fixed. The new release is still taking connections." },
      two: { title: "Fixed, but orders were lost", next: "Three stars need a fix that cuts nobody off while they pay." },
      three: { title: "Fixed for good", next: "The bad release is gone, and nobody was cut off." },
    },
  },
} as const satisfies StoryInput;

export const level2 = storySchema.parse(facts);
