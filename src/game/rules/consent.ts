const NO_WORDS = [
  /\b(don['’]?t|do not|no|nope|not|never|stop|wait|cancel|leave it|hold on)\b/i,
  /\b(venda|vendam|venam|pannadha|pannatha|mat|nahi|nahin|ruko)\b/i,
  /வேண்டாம்|வேணாம்|வேண்டா|பண்ணாத|அழிக்காத|செய்யாத|நிறுத்து|இல்ல/,
  /नहीं|नही|रुको|रुकिए|रुक जा|(^|[\s,])मत($|[\s,।.!])/,
];

const YES_WORDS = /^\W*(yes|yeah|yep|sure|haan|aama)\b|^[\s,.]*(ஆமா|हाँ|हां)/i;

export const startsWithYes = (heard: string): boolean => YES_WORDS.test(heard);

const NOT_ABOUT_THE_ORDER =
  /(don['’]?t|do not|no need to) (worry|check|wait|ask|bother)|no (problem|worries)|((check|wait|verify)\s*பண்ண|பாக்க|பார்க்க|கேக்க|யோசிக்க)\s*(வேணாம்|வேண்டாம்)|(waste|வேஸ்ட்|late)\s*பண்ணாத|(check|wait|verify|waste|चेक|वेट|वेस्ट)\s*मत\s*कर\S*|मत\s*(check|wait|waste|चेक|वेट|वेस्ट|देख|पूछ|सोच|रुक)\S*/gi;

export function soundsLikeNo(heard: string): boolean {
  const aboutTheOrder = heard.replace(NOT_ABOUT_THE_ORDER, " ");
  return NO_WORDS.some((words) => words.test(aboutTheOrder));
}
