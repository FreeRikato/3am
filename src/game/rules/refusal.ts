const NO_WORDS = [
  /\b(don['’]?t|do not|no|nope|not|never|stop|wait|cancel|leave it|hold on)\b/i,
  /\b(venda|vendam|venam|pannadha|pannatha|mat|nahi|nahin|ruko)\b/i,
  /வேண்டாம்|வேணாம்|வேண்டா|பண்ணாத|அழிக்காத|செய்யாத|நிறுத்து|இல்ல/,
  /नहीं|नही|रुको|रुकिए|रुक जा|(^|[\s,])मत($|[\s,।.!])/,
];

export const soundsLikeNo = (heard: string): boolean => NO_WORDS.some((words) => words.test(heard));
