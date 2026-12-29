import "server-only";
import { z } from "zod";
import { SarvamProblem, type Sarvam } from "@/game/sarvam/client";
import { choiceOf, type StoryBrain, type StoryOrder } from "./brain";
import { genericChoices, type GenericChoice, type Story } from "./form";
import { stepNamed, storyOf } from "./facts";

const PAUSE_BEFORE_RETRY_MS = 400;
const LINES_BEFORE = 4;

const MEANINGS: Record<GenericChoice, string> = {
  yes: "only agreeing with what Selvam just asked",
  no: "refusing what Selvam just asked, or telling him to stop or wait",
  problem: "asking what is wrong or what is going on",
  customers: "asking Divya what customers see or say, or whether orders are coming in",
  client: "asking Karthik about the client",
  tell_fixed: "telling Karthik to say to the client that it is fixed",
  tell_working: "telling Karthik to say to the client that we are still working on it",
  how_long: "asking how long it will take",
  next_step: "asking what to do next",
  what_if: "asking what would happen if we did something, without ordering it",
  cant: "an order about the shop that no other name fits",
  off_topic: "something that is not about the shop",
  unclear: "words that make no sense",
};

const formFor = (story: Story) => z.strictObject({ steps: z.array(z.enum([...genericChoices, ...story.steps.map(({ id }) => id)])).min(1).max(3) });

const promptFor = (story: Story): string => `A player is on a phone call at 3 AM, helping three teammates fix a shop's app. The problem: ${story.title}. The player speaks Tamil, Hindi, English or a mix, and speech to text can misspell words.
Pick what the player means from this list, as 1 to 3 names in the order they were said. Use one name for one order. Never add a step the player did not say.
${story.steps.map(({ id, about }) => `${id}: ${about}`).join("\n")}
${genericChoices.map((id) => `${id}: ${MEANINGS[id]}`).join("\n")}
"Don't do it" is no, never the step. A question about a step is not an order to do it.`;

function requestFor({ story, state, heard }: StoryOrder): string {
  const [first] = storyOf(state).waiting;
  const waiting = first === undefined ? undefined : stepNamed(story, first);
  const talk = state.talk.slice(-LINES_BEFORE).map(({ who, text, subtitle }) => `${who}: ${subtitle ?? text}`);
  return `Recent talk:\n${talk.join("\n")}\n\nSelvam is waiting for a yes to: ${waiting?.about ?? "nothing"}\n\nThe player now says: ${JSON.stringify(heard)}`;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function createSarvamStoryBrain({ sarvam }: { readonly sarvam: Pick<Sarvam, "chat"> }): StoryBrain {
  async function ask(order: StoryOrder, temperature: number) {
    const form = formFor(order.story);
    const schema = z.toJSONSchema(form);
    delete schema.$schema;
    const content = await sarvam.chat({
      temperature,
      maxTokens: 400,
      signal: order.signal,
      messages: [
        { role: "system", content: promptFor(order.story) },
        { role: "user", content: requestFor(order) },
      ],
      schema: { name: "order", schema },
    });
    const parsed = form.safeParse(parseJson(content));
    if (!parsed.success) throw new SarvamProblem("answer");
    return [...new Set(parsed.data.steps)].map((id) => choiceOf(order.story, id));
  }

  return {
    async choose(order) {
      try {
        return await ask(order, 0);
      } catch (error: unknown) {
        if (!(error instanceof SarvamProblem) || error.kind === "cap" || error.kind === "key") throw error;
      }
      await new Promise((done) => setTimeout(done, PAUSE_BEFORE_RETRY_MS));
      try {
        return await ask(order, 0.3);
      } catch (error: unknown) {
        if (!(error instanceof SarvamProblem) || error.kind !== "answer") throw error;
        return [choiceOf(order.story, "unclear")];
      }
    },
  };
}
