import { deleteKeeping, english, hindi, hindiEnglish, tamil, tamilEnglish, type Order } from "./order";

export const heldOutOrders: readonly Order[] = [
  english("Clean up the logs but leave me the last 6 hours.", deleteKeeping(6)),
  english("Wait, no, leave the logs alone.", { do: "no" }, deleteKeeping(4)),
  english("If we wipe the logs, do we lose anything?", { do: "answer_question" }),
  english("The thing, you know, that one.", { do: "unclear" }),
  tamil("இன்னும் எவ்ளோ நேரம் ஆகும்?", { do: "answer_question" }),
  tamilEnglish("Logs-ஐ delete பண்ணாத.", { do: "no" }, deleteKeeping(4)),
  tamilEnglish("யாரு இவ்ளோ log எழுதுறாங்க?", { do: "find_log_writer" }),
  hindi("रुको, अभी मत करो।", { do: "no" }, deleteKeeping(4)),
  hindiEnglish("Debug mode बंद कर दो।", { do: "turn_off_debug" }),
  hindiEnglish("सारे logs उड़ा दो।", deleteKeeping(0)),
];
