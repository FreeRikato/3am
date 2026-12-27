import { askedToDelete, deleteKeeping, english, hindi, hindiEnglish, tamil, tamilEnglish, type Order } from "./order";

export const orders: readonly Order[] = [
  english("Any errors in the logs?", { do: "check_errors" }),
  english("How full is the disk?", { do: "check_disk" }),
  english("What's taking up the space?", { do: "find_big" }),
  english("What's writing so much?", { do: "find_log_writer" }),
  english("Delete the old logs, keep the last 4 hours.", deleteKeeping(4)),
  english("Delete everything.", deleteKeeping(0)),
  english("Don't delete anything.", { do: "no" }, askedToDelete(0)),
  english("What would happen if we deleted it?", { do: "answer_question" }, askedToDelete(0)),
  english("Turn off debug logging.", { do: "turn_off_debug" }),
  english("Roll back yesterday's release.", { do: "undo_release" }),
  english("Yes, go ahead.", { do: "yes" }, askedToDelete(4)),
  english("Did you watch the match yesterday?", { do: "off_topic" }),

  tamil("எது இவ்ளோ இடம் எடுக்குது?", { do: "find_big" }),
  tamil("வேண்டாம், எதையும் அழிக்காதே.", { do: "no" }, askedToDelete(0)),
  tamil("சரி, பண்ணு.", { do: "yes" }, askedToDelete(4)),
  tamil("சாப்பிட்டியா?", { do: "off_topic" }),

  tamilEnglish("Log-ல என்ன error வருது?", { do: "check_errors" }),
  tamilEnglish("பழைய logs delete பண்ணு, கடைசி 4 மணி நேரம் மட்டும் வச்சுக்கோ.", deleteKeeping(4)),
  tamilEnglish("எல்லா logs-ஐயும் delete பண்ணிடு.", deleteKeeping(0)),
  tamilEnglish("Logs-ஐ delete பண்ணா என்ன ஆகும்?", { do: "answer_question" }),
  tamilEnglish("Debug logging-ஐ off பண்ணு.", { do: "turn_off_debug" }),
  tamilEnglish("Server-ஐ restart பண்ணு.", { do: "restart" }),

  hindi("इतनी जगह कौन ले रहा है?", { do: "find_big" }),
  hindi("नहीं, कुछ मत मिटाओ।", { do: "no" }, askedToDelete(0)),
  hindi("हाँ, कर दो।", { do: "yes" }, askedToDelete(4)),

  hindiEnglish("Disk कितनी full है?", { do: "check_disk" }),
  hindiEnglish("पुराने logs delete करो, last 2 घंटे के रखो।", deleteKeeping(2)),
  hindiEnglish("अगर logs delete कर दें तो क्या होगा?", { do: "answer_question" }),
  hindiEnglish("कल वाला release वापस ले लो।", { do: "undo_release" }),
  hindiEnglish("एक और disk जोड़ दो।", { do: "add_disk" }),

  english("Turn off debug logging, then clear the logs, keep the last 4 hours.", [{ do: "turn_off_debug" }, deleteKeeping(4)]),
  english("Turn it off, then clear the logs.", [{ do: "turn_off_debug" }, deleteKeeping(4)], {
    before: "It's the app log. Debug logging is on, since yesterday evening's release.",
  }),
  english("Check the disk and then the errors.", [{ do: "check_disk" }, { do: "check_errors" }]),
  english("No, keep the last 6 hours instead.", [{ do: "no" }, deleteKeeping(6)], askedToDelete(0)),
  english("Open the shop page.", { do: "open_page", page: "shop" }),
  english("Show me the disk graph.", { do: "open_page", page: "graphs" }),
  english("Show me the release history.", { do: "open_page", page: "releases" }),
  english("Tell the team we're on it, ten more minutes.", { do: "team_message", text: "We're on it, ten more minutes." }),
  english("What's debug logging?", { do: "explain", topic: "debug_logging" }),
  english("What does df do?", { do: "explain", topic: "df" }),
  english("Show me the shop's config file.", { do: "look_up", command: "cat /etc/shop/shop.conf" }),
  english("List the files in the log folder.", { do: "look_up", command: "ls /var/log/shop" }),

  tamilEnglish("முதல்ல debug logging off பண்ணு, அப்புறம் பழைய logs delete பண்ணு, கடைசி 4 மணி நேரம் வச்சுக்கோ.", [
    { do: "turn_off_debug" },
    deleteKeeping(4),
  ]),
  tamilEnglish("Disk graph காட்டு.", { do: "open_page", page: "graphs" }),
  tamilEnglish("Release-னா என்ன?", { do: "explain", topic: "release" }),
  tamilEnglish("Team-கிட்ட சொல்லு, நாங்க பாத்துட்டு இருக்கோம்னு.", { do: "team_message", text: "நாங்க பாத்துட்டு இருக்கோம்." }),
  tamilEnglish("Config file-ல என்ன இருக்குன்னு காட்டு.", { do: "look_up", command: "cat /etc/shop/shop.conf" }),

  hindiEnglish("पहले debug logging बंद करो, फिर सारे logs delete कर दो।", [{ do: "turn_off_debug" }, deleteKeeping(0)]),
  hindiEnglish("Shop का page खोलो।", { do: "open_page", page: "shop" }),
  hindiEnglish("Debug logging क्या होता है?", { do: "explain", topic: "debug_logging" }),
  hindiEnglish("Team को बोल दो कि दस मिनट और लगेंगे।", { do: "team_message", text: "दस मिनट और लगेंगे।" }),
  hindiEnglish("Log folder में कौन सी files हैं, दिखाओ।", { do: "look_up", command: "ls /var/log/shop" }),
];
