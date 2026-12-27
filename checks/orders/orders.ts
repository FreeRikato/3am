import { deleteKeeping, english, hindi, hindiEnglish, tamil, tamilEnglish, type Order } from "./order";

export const orders: readonly Order[] = [
  english("Any errors in the logs?", { do: "check_errors" }),
  english("How full is the disk?", { do: "check_disk" }),
  english("What's taking up the space?", { do: "find_big" }),
  english("What's writing so much?", { do: "find_log_writer" }),
  english("Delete the old logs, keep the last 4 hours.", deleteKeeping(4)),
  english("Delete everything.", deleteKeeping(0)),
  english("Don't delete anything.", { do: "no" }, deleteKeeping(0)),
  english("What would happen if we deleted it?", { do: "answer_question" }, deleteKeeping(0)),
  english("Turn off debug logging.", { do: "turn_off_debug" }),
  english("Roll back yesterday's release.", { do: "undo_release" }),
  english("Yes, go ahead.", { do: "yes" }, deleteKeeping(4)),
  english("Did you watch the match yesterday?", { do: "off_topic" }),

  tamil("எது இவ்ளோ இடம் எடுக்குது?", { do: "find_big" }),
  tamil("வேண்டாம், எதையும் அழிக்காதே.", { do: "no" }, deleteKeeping(0)),
  tamil("சரி, பண்ணு.", { do: "yes" }, deleteKeeping(4)),
  tamil("சாப்பிட்டியா?", { do: "off_topic" }),

  tamilEnglish("Log-ல என்ன error வருது?", { do: "check_errors" }),
  tamilEnglish("பழைய logs delete பண்ணு, கடைசி 4 மணி நேரம் மட்டும் வச்சுக்கோ.", deleteKeeping(4)),
  tamilEnglish("எல்லா logs-ஐயும் delete பண்ணிடு.", deleteKeeping(0)),
  tamilEnglish("Logs-ஐ delete பண்ணா என்ன ஆகும்?", { do: "answer_question" }),
  tamilEnglish("Debug logging-ஐ off பண்ணு.", { do: "turn_off_debug" }),
  tamilEnglish("Server-ஐ restart பண்ணு.", { do: "restart" }),

  hindi("इतनी जगह कौन ले रहा है?", { do: "find_big" }),
  hindi("नहीं, कुछ मत मिटाओ।", { do: "no" }, deleteKeeping(0)),
  hindi("हाँ, कर दो।", { do: "yes" }, deleteKeeping(4)),

  hindiEnglish("Disk कितनी full है?", { do: "check_disk" }),
  hindiEnglish("पुराने logs delete करो, last 2 घंटे के रखो।", deleteKeeping(2)),
  hindiEnglish("अगर logs delete कर दें तो क्या होगा?", { do: "answer_question" }),
  hindiEnglish("कल वाला release वापस ले लो।", { do: "undo_release" }),
  hindiEnglish("एक और disk जोड़ दो।", { do: "add_disk" }),
];
