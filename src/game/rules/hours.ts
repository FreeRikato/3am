import { isMainLanguage } from "@/game/shapes/talk";
import type { Language } from "@/game/shapes";
import type { MoreLanguage } from "@/game/shapes/talk";

type HoursInput = { readonly hours: number; readonly language: Language; readonly alone?: boolean };

type TimeWords = { readonly half: string; readonly hour: string; readonly hours: string; readonly minutes: string };

const TIME_WORDS: Record<MoreLanguage, TimeWords> = {
  telugu: { half: "అర గంట", hour: "ఒక గంట", hours: "గంటల", minutes: "నిమిషాల" },
  kannada: { half: "ಅರ್ಧ ಗಂಟೆ", hour: "ಒಂದು ಗಂಟೆ", hours: "ಗಂಟೆ", minutes: "ನಿಮಿಷ" },
  malayalam: { half: "അര മണിക്കൂർ", hour: "ഒരു മണിക്കൂർ", hours: "മണിക്കൂർ", minutes: "മിനിറ്റ്" },
  bengali: { half: "আধ ঘণ্টা", hour: "এক ঘণ্টা", hours: "ঘণ্টা", minutes: "মিনিট" },
  marathi: { half: "अर्धा तास", hour: "एक तास", hours: "तास", minutes: "मिनिटं" },
  gujarati: { half: "અડધો કલાક", hour: "એક કલાક", hours: "કલાક", minutes: "મિનિટ" },
  punjabi: { half: "ਅੱਧਾ ਘੰਟਾ", hour: "ਇੱਕ ਘੰਟਾ", hours: "ਘੰਟੇ", minutes: "ਮਿੰਟ" },
  odia: { half: "ଅଧ ଘଣ୍ଟା", hour: "ଏକ ଘଣ୍ଟା", hours: "ଘଣ୍ଟା", minutes: "ମିନିଟ୍" },
};

export function hoursText({ hours, language, alone = false }: HoursInput): string {
  const isMinutes = hours < 1 && hours !== 0.5;
  const count = isMinutes ? Math.max(1, Math.round(hours * 60)) : Number(hours.toFixed(1));
  if (!isMainLanguage(language)) {
    const { half, hour, hours: many, minutes } = TIME_WORDS[language];
    if (isMinutes) return `${count} ${minutes}`;
    return count === 0.5 ? half : count === 1 ? hour : `${count} ${many}`;
  }
  if (language === "tamil") {
    if (isMinutes) return `${count} நிமிஷ`;
    return `${count === 0.5 ? "அரை" : count === 1 ? "ஒரு" : count} மணி நேர`;
  }
  if (language === "hindi") {
    if (isMinutes) return `${count} मिनट`;
    return `${count === 0.5 ? "आधे" : count === 1 ? "एक" : count} घंटे`;
  }
  if (count === 0.5) return alone ? "half an hour" : "half hour";
  if (count === 1) return isMinutes ? `${alone ? "a " : ""}minute` : `${alone ? "an " : ""}hour`;
  return `${count} ${isMinutes ? "minutes" : "hours"}`;
}
