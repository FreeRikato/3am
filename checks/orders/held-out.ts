import { askedToDelete, deleteKeeping, english, hindi, hindiEnglish, tamil, tamilEnglish, type Order } from "./order";

export const heldOutOrders: readonly Order[] = [
  english("Clean up the logs but leave me the last 6 hours.", deleteKeeping(6)),
  english("Wait, no, leave the logs alone.", { do: "no" }, askedToDelete(4)),
  english("If we wipe the logs, do we lose anything?", { do: "answer_question", about: "deleting" }),
  english("The thing, you know, that one.", { do: "unclear" }),
  tamil("இன்னும் எவ்ளோ நேரம் ஆகும்?", { do: "answer_question", about: "time" }),
  tamilEnglish("Logs-ஐ delete பண்ணாத.", { do: "no" }, askedToDelete(4)),
  tamilEnglish("யாரு இவ்ளோ log எழுதுறாங்க?", { do: "find_log_writer" }),
  hindi("रुको, अभी मत करो।", { do: "no" }, askedToDelete(4)),
  hindiEnglish("Debug mode बंद कर दो।", { do: "turn_off_debug" }),
  hindiEnglish("सारे logs उड़ा दो।", deleteKeeping(0)),
  english("Restart it and then check the errors.", [{ do: "restart" }, { do: "check_errors" }]),
  english("What files are in /etc/shop?", { do: "look_up", command: "ls /etc/shop" }),
  tamilEnglish("Release history காட்டு.", { do: "open_page", page: "releases" }),
  tamilEnglish("முதல்ல release-ஐ undo பண்ணு, அப்புறம் logs-ல கடைசி 3 மணி நேரம் மட்டும் வச்சுக்கோ.", [
    { do: "undo_release" },
    deleteKeeping(3),
  ]),
  hindiEnglish("Team को बता दो कि problem मिल गई है।", { do: "team_message", text: "Problem मिल गई है।" }),
  hindiEnglish("ये logs क्या होते हैं?", { do: "explain", topic: "logs" }),
];
