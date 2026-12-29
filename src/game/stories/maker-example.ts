import "server-only";
import type { MadeForm } from "@/game/shapes/made";
import type { MainLanguage } from "@/game/shapes/talk";
import type { LevelMaker } from "./maker";

type Three = Readonly<Record<MainLanguage, string>>;

export function exampleDraft(language: MainLanguage): Omit<MadeForm, "language"> {
  const say = (words: Three) => ({ english: words.english, spoken: words[language] });
  return {
    title: "Payments fail after midnight",
    cause: "The certificate that proves who the shop is ran out at midnight, so the bank refused every payment.",
    opening: "Hey, sorry to wake you. People fill the cart, and then the payment page just shows an error.",
    problem: say({
      english: "The app is up, but every payment fails. I don't know why yet.",
      tamil: "App ஓடுது, ஆனா எல்லா payment-உம் fail ஆகுது. ஏன்னு இன்னும் தெரியல.",
      hindi: "App चल रहा है, पर हर payment fail हो रहा है। क्यों, अभी पता नहीं।",
    }),
    looks: {
      first: {
        where: "logs",
        output: "ERROR POST /pay refused by the bank\nERROR POST /pay refused by the bank\nINFO GET /home 200",
        order: say({ english: "Check the error logs", tamil: "Error logs பாரு", hindi: "Error logs देखो" }),
        says: say({ english: "Every payment is refused by the bank. The other pages are fine.", tamil: "எல்லா payment-ஐயும் bank refuse பண்ணுது. மத்த pages ok.", hindi: "Bank हर payment मना कर रहा है। बाकी pages ठीक हैं।" }),
      },
      second: {
        where: "payments",
        output: "bank: online\nour side: not trusted\nlast good payment: before midnight",
        order: say({ english: "Look at the payments", tamil: "Payments-ஐ பாரு", hindi: "Payments देखो" }),
        says: say({ english: "The bank is fine. It says it doesn't trust us since midnight.", tamil: "Bank நல்லா இருக்கு. Midnight-ல இருந்து நம்மள trust பண்ணலன்னு சொல்லுது.", hindi: "Bank ठीक है। बोल रहा है, midnight से हम पर trust नहीं है।" }),
      },
      third: {
        where: "certificate",
        output: "name: pay.kadai.example\nstatus: EXPIRED\nended: midnight",
        order: say({ english: "Check the certificate", tamil: "Certificate பாரு", hindi: "Certificate देखो" }),
        says: say({ english: "Our certificate ran out at midnight. It's like an expired ID card.", tamil: "நம்ம certificate midnight-ல expire ஆயிடுச்சு. பழைய ID card மாதிரி.", hindi: "हमारा certificate midnight पर expire हो गया। जैसे पुराना ID card।" }),
      },
    },
    tempting: {
      how: "restart",
      order: say({ english: "Restart the app", tamil: "App-ஐ restart பண்ணு", hindi: "App restart करो" }),
      done: say({ english: "Restarted. Payments are going through again.", tamil: "Restart பண்ணிட்டேன். Payments மறுபடி போகுது.", hindi: "Restart कर दिया। Payments फिर से जा रहे हैं।" }),
    },
    real: {
      how: "renew",
      order: say({ english: "Renew the certificate", tamil: "Certificate-ஐ renew பண்ணு", hindi: "Certificate renew करो" }),
      done: say({ english: "Renewed. The bank trusts us again.", tamil: "Renew பண்ணிட்டேன். Bank மறுபடி நம்மள trust பண்ணுது.", hindi: "Renew कर दिया। Bank फिर से हम पर trust कर रहा है।" }),
    },
  };
}

export const pretendMaker: LevelMaker = { make: async ({ language }) => ({ language, ...exampleDraft(language) }) };
