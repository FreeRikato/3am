import type { Question } from "./question";

const JUST_POINTS = /on (the|my|his) screen/i;
const NOT_ASKED = /come back|gone for good/i;

export const questions: readonly Question[] = [
  { text: "क्या problem है?", language: "hindi", when: "start", runs: "answer_question", answers: /order|pay/i, avoids: NOT_ASKED },
  { text: "What's wrong?", language: "english", when: "start", runs: "answer_question", answers: /order|pay/i, avoids: NOT_ASKED },
  { text: "என்ன ஆச்சு?", language: "tamil", when: "start", runs: "answer_question", answers: /order|pay/i, avoids: NOT_ASKED },
  { text: "How are things now?", language: "english", when: "climbing", runs: "answer_question", answers: /7\d percent/i, avoids: NOT_ASKED },
  { text: "How many errors are in the app log?", language: "english", when: "fixed", runs: "look_up", answers: /\d/, countsErrors: true, avoids: /no errors/i },
  { text: "App log-ல எத்தனை errors இருக்கு?", language: "tamil", when: "start", runs: "look_up", answers: /\d/, countsErrors: true, avoids: JUST_POINTS },
  { text: "Config file में क्या लिखा है?", language: "hindi", when: "start", runs: "look_up", answers: /debug|port/i, avoids: JUST_POINTS },
  { text: "Which files are in the log folder?", language: "english", when: "start", runs: "look_up", answers: /file|log/i, avoids: JUST_POINTS },
  { text: "Delete பண்ணா என்ன ஆகும்?", language: "tamil", when: "start", runs: "answer_question", answers: /come back|space|lose|lost|gone|return/i, avoids: null },
  { text: "How long will this take?", language: "english", when: "start", runs: "answer_question", answers: /say|know|quick|depend/i, avoids: NOT_ASKED },
  { text: "अब क्या करें?", language: "hindi", when: "start", runs: "answer_question", answers: /check|call|errors|disk|look|see/i, avoids: NOT_ASKED },
  { text: "Logs check பண்ணி சொல்லு, ஏன் orders வரல?", language: "tamil", when: "start", runs: "check_errors", answers: /space/i, avoids: JUST_POINTS },
  { text: "Server-னா என்ன?", language: "tamil", when: "start", runs: "explain", answers: /computer|machine/i, avoids: /release/i },
  { text: "ये retry क्या होता है?", language: "hindi", when: "climbing", runs: "explain", answers: /again/i, avoids: /restart|release/i },
  { text: "What do you mean by retry?", language: "english", when: "climbing", runs: "explain", answers: /again/i, avoids: /restart|release/i },
  { text: "இந்த error-க்கு என்ன அர்த்தம்?", language: "tamil", when: "start", runs: "explain", answers: /room|space|save|fail/i, avoids: /computer|release/i },
  { text: "What is Kubernetes?", language: "english", when: "start", runs: "explain", answers: /not sure|don't know|explain/i, avoids: /restart|release is|server is/i },
];

export const heldOutQuestions: readonly Question[] = [
  { text: "So what exactly is broken?", language: "english", when: "start", runs: "answer_question", answers: /order|pay/i, avoids: NOT_ASKED },
  { text: "Log में कितने errors हैं, गिनो।", language: "hindi", when: "start", runs: "look_up", answers: /\d/, countsErrors: true, avoids: JUST_POINTS },
  { text: "இப்போ நிலைமை என்ன?", language: "tamil", when: "climbing", runs: "answer_question", answers: /7\d percent/i, avoids: NOT_ASKED },
  { text: "What does the config file say?", language: "english", when: "start", runs: "look_up", answers: /debug|port/i, avoids: JUST_POINTS },
  { text: "अभी कितना टाइम लगेगा?", language: "hindi", when: "start", runs: "answer_question", answers: /say|know|quick|depend|tell/i, avoids: NOT_ASKED },
];
