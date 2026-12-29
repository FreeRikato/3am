import { expect, test } from "vitest";
import { postFor } from "@/components/call/share";

test("the shared post names the language and stars, and links to the game", () => {
  const post = new URL(postFor({ language: "tamil", stars: 3, origin: "https://game.example" }));
  expect(post.origin + post.pathname).toBe("https://x.com/intent/post");
  expect(post.searchParams.get("text")).toBe("I fixed a 2:47 AM outage in Tamil, 3 stars out of 3. Can you beat me?");
  expect(post.searchParams.get("url")).toBe("https://game.example");
  expect(postFor({ language: "odia", stars: 1, origin: "https://game.example" })).toContain("1+star+out+of+3");
});
