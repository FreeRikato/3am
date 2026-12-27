import type { Action } from "@/game/shapes";
import { namesSomeoneElse } from "./names";
import { isAnotherThing } from "./off-limits";

const NO_WORDS = [
  /\b(don['’]?t|do not|no|nope|not|never|stop|wait|cancel|leave it|hold on)\b/i,
  /\b(venda|vendam|venam|pannadha|pannatha|mat|nahi|nahin|ruko)\b/i,
  /வேண்டாம்|வேணாம்|வேண்டா|பண்ணாத|அழிக்காத|செய்யாத|நிறுத்து|இல்ல|விடாத|வைக்காத|வச்சுக்காத/,
  /नहीं|नही|रुको|रुकिए|रुक जा|(^|[\s,])मत($|[\s,।.!])/,
];

const NOT_ABOUT_THE_ORDER =
  /(don['’]?t|do not|no need to) (worry|check|wait|ask|bother)|no (problem|worries)|((check|wait|verify)\s*பண்ண|பாக்க|பார்க்க|கேக்க|யோசிக்க)\s*(வேணாம்|வேண்டாம்)|(waste|வேஸ்ட்|late)\s*பண்ணாத|(check|wait|verify|waste|चेक|वेट|वेस्ट)\s*मत\s*कर\S*|मत\s*(check|wait|waste|चेक|वेट|वेस्ट|देख|पूछ|सोच|रुक)\S*/gi;

const plain = (text: string): string =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\u093c/g, "")
    .replace(/\u0901/g, "\u0902");

const DOES_NOT_MATTER =
  /\b(i )?(really )?(dont|do not) (really )?(care|give a (damn|shit))( about (that|it|this|them|anything)| what happens)?\b|\b(it )?(doesnt|does not) matter\b|\b(mujhe |koi )?(farak|fark) nahi(n)? padta\b|(எனக்கு )?கவலை\s*இல்ல\S*|(मुझे |कोई )?फर्क नहीं पडता|(मुझे |कोई )?परवाह नहीं|வே(ற|று) வழி(யே)? இல்ல\S*/g;
const NO_MORE_TALK =
  /\b(dont|do not|stop) (confirm|confirming|ask|asking|repeating)( me)?( again)?\b|\bnot another word\b|\bno more questions\b|(अब )?(और |एक शब्द |कुछ )?नहीं सुन(ना|ूंगा|ूंगी)|(अब )?(और )?(confirm|कन्फर्म) मत कर\S*|(confirm|கன்ஃபார்ம்) பண்ணாத\S*/g;
const LEAVE_NOTHING =
  /\b(dont|do not) (leave|keep|spare|skip) (anything|a thing|a single \S+|any of (it|them)|any logs?)\b|\b(kuch|ek) (bhi )?(\S+ )?mat (chh?od|bacha)\S*|(எதையும்|எதுவும்|ஒண்ணும்|ஒண்ணையும்|ஒரு \S+)\s*(மிச்சம் )?(விடாத|விட்டுடாத|வைக்காத|வச்சுக்காத)\S*|(कुछ|एक) (भी )?(\S+ )?मत (छोड|बचा)\S*/g;

const NO_COPY =
  /\b(no|without|dont|do not)( need| want| take| make)?( a| any)? (backup|copy|compress\w*|rotat\w*|g?zip)\b( needed)?|(backup|copy|compress|rotate|बैकअप|कॉपी)( करने की)? (नहीं|नही|नईं|नई|मत) (चाहिए|जरूरत|कर\S*|ले\S*)|(backup|copy|compress|rotate|பேக்கப்)( பண்ண)? (வேண்டாம்|வேணாம்|தேவையில்ல\S*|பண்ணாத\S*)/g;
const WHETHER = /(?<=(check|whether|see)[^.,!;:।\n]* (is|are) (?![^.,!;:।\n]*(delet|safe))[^.,!;:।\n]*) or not(?= |$)|(?<=(^|[.,!;:।\n])(?![^.,!;:।\n]*(delete|हटा|मिटा|डिलीट))[^.,!;:।\n]* है) या (नहीं|नही)|\b(this|it|that) (never|doesnt|does not|wont) happens? again/g;
const plainOrder = (heard: string): string => plain(heard).replace(NO_COPY, " ").replace(WHETHER, " ");

const NEWEST_LOG = String.raw`(?:(?:the|this|that|current|live|active|अभी (?:के|का|वाला)|இப்போ இருக்கற) )*app\.log`;
const SPARED = [
  String.raw`(?:(?:but|just|only|and) )*(?:(?:dont|do not) (?:touch|delete|remove|clear)|keep|leave|spare|except) ${NEWEST_LOG}(?: (?:alone|now|for now))*`,
  String.raw`(?:(?:बस|सिर्फ|लेकिन|पर|मगर) )*${NEWEST_LOG}(?: (?:को|अभी|बिल्कुल|delete|डिलीट))* मत (?:(?:delete|डिलीट) )?(?:छू|छेड|कर|हटा|मिटा)[\p{L}\p{M}]*`,
  String.raw`(?:(?:ஆனா|ஆனால்) )?${NEWEST_LOG}[\p{L}\p{M}-]*(?: (?:மட்டும்|இப்போ|delete|டெலிட்))* (?:தொடாத|பண்ணாத|அழிக்காத|விட்டுடு)[\p{L}\p{M}]*`,
].join("|");
const SPARES_NEWEST = new RegExp(String.raw`(?<=^|[.,!;:।\n]\s*)(?:${SPARED})(?=\s*(?:$|[.,!;:।\n]))`, "gu");
const SOME_OF_THEM = /(^| )(just|only) the (old|older|big|bigger|ones)( |$)/;

export const wantsSomeKept = (heard: string): boolean => plain(heard).search(SPARES_NEWEST) !== -1 || SOME_OF_THEM.test(plain(heard));

export function soundsLikeNo(heard: string): boolean {
  const aboutTheOrder = plainOrder(heard).replace(NO_MORE_TALK, " ").replace(NOT_ABOUT_THE_ORDER, " ").replace(DOES_NOT_MATTER, " ");
  return NO_WORDS.some((words) => words.test(aboutTheOrder));
}

const words = (list: string): ReadonlySet<string> => new Set(plain(list).split(/\s+/).filter(Boolean));

const FILLERS = words("um uh hmm hm oh well so ji selvam please just அட டேய் ம்ம் ம் செல்வம் अरे अच्छा हम्म सेल्वम");

const CLEAR_YES = words(`yes yeah yep yup confirm confirmed absolutely definitely haan haa aama aamaa aamam ama
  ஆமா ஆமாம் ஆமாங்க யெஸ் கன்ஃபார்ம் हाँ हां यस पक्का बिल्कुल जरूर`);

const SOFT_YES = words("ok k ya okay okey sure fine alright right seri sari theek thik சரி சரிங்க ஓகே ஓக்கே ஷ்யூர் ठीक ओके ओक श्योर जी");

const DELETE = words(`delete clear remove wipe erase flush purge truncate फ्लश அழிச்சிடு அழி எடுத்துடு தூக்கிடு டெலிட் டிலீட் க்ளியர் கிளியர்
  उड़ाओ मिटाओ हटाओ डिलीट क्लियर`);

const DO_IT = words(`proceed kardo karo kijiye pannu pannunga pannidu pannidunga pannalaam pannalam
  பண்ணு பண்ணுங்க பண்ணிடு பண்ணிடுங்க பண்ணிரு பண்ணலாம் செய் செய்ங்க
  करो करदो कीजिए कीजिये दीजिए मारो डालो`);

const DO_IT_PHRASES = ["do it", "go ahead", "go on", "go for it", "of course", "sounds good", "im sure", "i am sure", "kar do", "kar de", "कर दो", "कर दे", "उडा दो", "मिटा दो", "हटा दो", "मार दो"].map(plain);

const AROUND_A_YES = words(`it them that this all everything the logs log old older of now then and quickly fast is im i am go ahead for do sir bro man of course sounds good
  da pa na ji hai kar do de sab
  இப்போ இப்பவே உடனே சீக்கிரம் எல்லாம் எல்லாமே எல்லாத்தையும் எல்லா பழைய லாக்ஸ் அத அதை டா பா ங்க அண்ணா அப்படியே அ ஐ ஐயும் யும் பரவாயில்ல
  है हां जी सब सारे सारा सभी पुराने लॉग्स को अभी जल्दी यार भाई बस दो दे कर इसे उसे ना`);

const OTHER_ORDERS = words(`restart reboot check show open run undo turn tell error errors graph config page message report kaattu dikhao
  காட்டு பாரு பாருங்க திற சொல்லு ஓபன் ரீஸ்டார்ட் दिखाओ देखो खोलो बताओ रीस्टार्ट`);

const ALREADY_AGREED = /i( have|ve)? (already )?(told|said)( you)?( yes)?|already (told|said)( you)?( yes)?|what are you waiting for|why not|thats what i want|(ஏற்கனவே )?சொ(ல்லிட்டேன்|ன்னேன்)ல?|(पहले ही )?(बोल|कह) (दिया|रहा हूं|रही हूं)/g;

const STATEMENTS = words(`deleted cleared removed wiped erased cleaned done was were did had already yesterday earlier ago ill ive wed weve
  will would going later tomorrow maybe perhaps probably might think guess if unless until not but except instead whether
  full gone down failing calling complaining dangerous risky bad wrong got understood about
  nethu erkanave naalaikku apram maybe pannen panten panniten pannitten pannita aana
  maine mene kiya kiye diya diye gaya gaye tha thi chuka chuke pehle kal baad shayad lekin magar agar karunga karenge
  ஏற்கனவே நேத்து நாளைக்கு முன்னாடி அப்பறமா ஒருவேளை ஆனா ஆனால் ஆச்சு தெரியல தெரியலை இரு இருங்க பண்ணா புரிஞ்சுது புரியுது
  मैंने हमने कल परसों पहले बाद शायद लेकिन मगर अगर दिया दिए दिये किया किए किये चुका चुके चुकी समझ समझा गया गए गई था थे थी दूंगा दूंगी करूंगा करूंगी करेंगे सोच सोचने`);

const QUESTIONS = words(`what why how when who which where whats enna yen eppadi evlo eppo yaaru kya kyun kyon kab kaise kitna kitne kaun
  என்ன ஏன் எப்படி எவ்ளோ எவ்வளவு எப்போ யாரு எது सोचा क्या क्यों कब कैसे कितना कितने कौन`);

const ASKS_FIRST = /^(is|are|am i|do (you|we|i|they)|does|did|can|could|should|shall|would|has|have|let me)( |$)/;
const TAMIL_STATEMENT = /(றேன்|ட்டேன்|ண்ணேன்|னேன்|வேன்|ட்டோம்|றோம்|னோம்|ட்டான்|ட்டாங்க|னாங்க|றாங்க|டுச்சு|யாச்சு|ட்டா|ண்ணிட்டா)$/;
const TAMIL_QUESTION = /(ட்டியா|ட்டீங்களா|ாங்களா|லாமா|ட்டுமா|ணுமா|குமா|யுமா|ருமா|டுமா|னுமா|ருக்கா|சரியா|றியா|றீங்களா)$/;

const KEEPING = /(^| )(keep|leave|save|vechuko)( |$)|வச்சு|வெச்சு|வைங்க|வைச்சு|விட்டுடு|(^| )(रखो|रख|रखना|रखिए|छोडो|छोड)( |$)/;
const SEE_LATER =
  /बाद में .*देख(ेंगे|ूंगा|ूंगी)|(அப்புறமா?|அப்பறமா?|பின்னாடி) .*(பாத்துக்கலாம்|பாக்கலாம்)|^(?:(?:we will|ill|lets) )?(look|check|see|deal|fix|figure) .*later$/;
const HEDGES = words("nothing maybe perhaps probably unless if but until except actually शायद लेकिन मगर अगर पर ஆனா ஆனால் ஒருவேளை");
const THEN = /^(then|after that|फिर|उसके बाद|அப்புறம்|அதுக்கு அப்புறம்)( |$)/;
const KEEPS_A_COPY = /archiv|back ?up|(^| )back (\S+ ){1,3}up( |$)|(^| )(zip|gzip|move|copy|(up|down)load)( |$)|बैकअप|பேக்கப்/;
const ROTATES = /rotat|compress|ரொட்டேட்|கம்ப்ரஸ்|रोटेट|कंप्रेस|कम्प्रेस/;
const TAKES_ALL_OUT = /(^| )(निकाल (दो |दे )?(सब|सारे)|(सब|सारे|logs) निकाल)( |$)/;
const ADDS_SPACE = /attach|அட்டாச்|अटैच|(new|bigger|another|extra|more|பெரிய|புது|नई|बडी) (disk|storage|drive|volume)/;
const COPIES = /\b(move(?! (on|fast|quick))|copy|archive|back ?up|back (\S+ ){1,3}up|(up|down)load)\b|பேக்கப்|\/tmp|(?<!रि)मूव|कॉपी|बैकअप|(?<!ரி)மூவ்|காப்பி/;
const COMPRESSES = /compress|\bg?zip\b|கம்ப்ரஸ்|कंप्रेस|कम्प्रेस/;
const NEXT_ORDER = / (?:and|then|aur|और|फिर|அப்புறம்) /;
const HALF_AN = /(half( an?)?|அரை|आध[ेा]|aadh[ae]) (?=hour|மணி|घंट|ghant)/g;
const ONE = /(one|an|the last|ஒரு|एक|ek) (?=hour( |$)|மணி|घंट|ghant)/g;
const HOURS = /(\d+(?:\.\d+)?) *(?:hours?|hrs?|மணி|घंट|mani|ghant)/g;
const ONLY_OLD = /(^| )(old|older|பழைய|पुराने|purane|pazhaya)( |$)/;
const EVERYTHING = /(^| )(all|everything|sab|ellaam|ellam)( |$)|எல்லா|(^| )(सब|सारे|सभी)( |$)/;

function fitsTheQuestion(spoken: string, startsClearly: boolean, asked: Action): boolean {
  if (asked.do !== "delete_logs") return true;
  if (KEEPS_A_COPY.test(spoken)) return false;
  const hours = asked.keep_last_hours;
  const inDigits = spoken.replace(HALF_AN, "0.5 ").replace(ONE, "1 ");
  if ([...inDigits.matchAll(HOURS)].some(([, said]) => Number(said) !== hours)) return false;
  if (hours > 0) return true;
  return !KEEPING.test(spoken) && (startsClearly || !ONLY_OLD.test(spoken) || EVERYTHING.test(spoken));
}

const COMES_FIRST = /\b(first|before|after)\b|पहले|முதல்ல|முன்னாடி/;

export function deleteBeforeCopy(heard: string): string {
  const said = plainOrder(heard).replace(/(பண்ணிட்டு|कर ?के) /g, "$1, ");
  const parts = said.split(/[.,!;:।\n]+| (?:and|then|और|फिर|அப்புறம்) /).filter((part) => part.trim() !== "");
  const deletes = parts.findIndex((part) => part.split(/\s+/).some((word) => DELETE.has(word)));
  const copies = parts.findIndex((part) => COPIES.test(part));
  if (deletes === -1 || copies <= deletes || COMES_FIRST.test(said)) return heard;
  return parts.slice(0, deletes + 1).join(", ").replace(/பண்ணிட்டு/g, "பண்ணு");
}

export function whyNot(heard: string): "cant_copy" | "cant_compress" | "cant_rotate" | null {
  const said = plainOrder(heard);
  if (COPIES.test(said)) return "cant_copy";
  if (COMPRESSES.test(said)) return "cant_compress";
  return ROTATES.test(said) ? "cant_rotate" : null;
}

export function isOnlyYes(heard: string): boolean {
  const all = plain(heard).split(/[\s.,!;:।"“”()-]+/).filter(Boolean);
  return all.every((word) => [SOFT_YES, CLEAR_YES, DO_IT, AROUND_A_YES, FILLERS].some((list) => list.has(word)));
}

export function agreesTo(heard: string, asked: Action): boolean {
  const keepsSome = asked.do === "delete_logs" && asked.keep_last_hours > 0;
  if (!keepsSome && wantsSomeKept(heard)) return false;
  const said = plainOrder(heard).replace(keepsSome ? SPARES_NEWEST : LEAVE_NOTHING, " ");
  if (soundsLikeNo(said.replace(/பரவாயில்ல/g, " ")) || heard.includes("?") || isAnotherThing(heard)) return false;
  const answer = said.replace(NO_MORE_TALK, " ").replace(DOES_NOT_MATTER, " ");
  const everyClause = answer
    .replace(ALREADY_AGREED, " ")
    .split(/[.,!;:।\n]+/)
    .map((clause) => clause.split(/[\s"“”()-]+/).filter(Boolean))
    .map((clause) => clause.slice(clause.findIndex((word) => !FILLERS.has(word))))
    .filter((clause) => clause.some((word) => !FILLERS.has(word)));
  const saysDelete = (clause: readonly string[]) => clause.some((word) => DELETE.has(word)) || TAKES_ALL_OUT.test(clause.join(" "));
  const saysDoIt = (clause: readonly string[]) =>
    clause.some((word) => DO_IT.has(word)) || saysDelete(clause) || DO_IT_PHRASES.some((phrase) => ` ${clause.join(" ")} `.includes(` ${phrase} `));
  const isForLater = (clause: string) => SEE_LATER.test(clause) || THEN.test(clause);
  const later = everyClause.findIndex((clause) => isForLater(clause.join(" ")));
  const now = later === -1 ? everyClause : everyClause.slice(0, later);
  const next = everyClause[later] ?? [];
  const looksLater = THEN.test(next.join(" ")) && next.some((word) => OTHER_ORDERS.has(word)) && !next.some((word) => STATEMENTS.has(word));
  const saysYesNow = looksLater && now.some((clause) => CLEAR_YES.has(clause[0] ?? ""));
  const clauses = saysYesNow || now.some(saysDoIt) ? now : everyClause;
  const all = clauses.flat();
  const spoken = everyClause.flat().join(" ");
  if (everyClause.flat().some((word) => HEDGES.has(word))) return false;
  const rotates = everyClause.findIndex((clause) => ROTATES.test(clause.join(" ")));
  const saidDelete = everyClause.slice(0, Math.max(0, rotates)).some(saysDelete);
  if (asked.do === "delete_logs" && rotates !== -1 && !saidDelete) return false;
  const addsSpace = spoken.search(ADDS_SPACE);
  if (addsSpace !== -1 && !saysDelete(spoken.slice(0, addsSpace).split(" "))) return false;
  if (all.length === 0 || clauses.some((clause) => ASKS_FIRST.test(clause.join(" ")))) return false;
  if (all.some((word) => STATEMENTS.has(word) || QUESTIONS.has(word) || TAMIL_STATEMENT.test(word) || TAMIL_QUESTION.test(word))) return false;

  const known = (word: string) => [SOFT_YES, CLEAR_YES, DO_IT, DELETE, AROUND_A_YES, FILLERS].some((list) => list.has(word));
  const isShort = (clause: readonly string[]) => clause.filter((word) => !known(word)).length <= 1;
  const saysYes = clauses.some((clause) => CLEAR_YES.has(clause[0] ?? "") && (isShort(clause) || saysDoIt(all)));
  if (!fitsTheQuestion(spoken, saysYes, asked)) return false;
  if (saysYes) return true;
  if (all.some((word) => OTHER_ORDERS.has(word))) {
    const opening = (clauses[0] ?? []).join(" ").split(NEXT_ORDER)[0]?.split(" ") ?? [];
    return saysDoIt(opening) && isShort(opening) && !opening.some((word) => OTHER_ORDERS.has(word));
  }
  return (saysDoIt(all) || (answer === said && SOFT_YES.has(all[0] ?? ""))) && isShort(all);
}

const CLIENT = String.raw`(?:client|கிளையன்ட்|கிளையண்ட்|க்ளையன்ட்|क्लाइंट|क्लाएंट|क्लायंट)`;
const TELL = String.raw`(?:\b(?:tell|inform|update|let)\b|சொல்|बोल|बता|कह)`;
const TELLS_CLIENT = new RegExp(`${TELL}.*${CLIENT}|${CLIENT}.*${TELL}`);

export function agreesWithSelvam(heard: string, asked: Action): boolean {
  if (namesSomeoneElse(heard)) return false;
  const said = plain(heard);
  if (!TELLS_CLIENT.test(said)) return agreesTo(heard, asked);
  const all = said.split(/[\s.,!;:।]+/);
  if (heard.includes("?") || soundsLikeNo(heard) || all.some((word) => HEDGES.has(word))) return false;
  const toSelvam = said.split(/[.,!;:।\n]+| (?:and|then|और|फिर|அப்புறம்) /).filter((clause) => !TELLS_CLIENT.test(clause));
  const saysDelete = toSelvam.some((clause) => clause.split(/\s+/).some((word) => DELETE.has(word)));
  return saysDelete && agreesTo(toSelvam.join(", "), asked);
}
