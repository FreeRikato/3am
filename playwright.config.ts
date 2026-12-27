import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { writePretendSpeech } from "./checks/browser/pretend-wav";

const pretendMicrophone = resolve(".verify/microphone.wav");
writePretendSpeech(pretendMicrophone);

export default defineConfig({
  testDir: "checks/browser",
  outputDir: ".verify/browser",
  forbidOnly: true,
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 8,
  use: {
    baseURL: "http://localhost:3060",
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-audio-capture=${pretendMicrophone}`,
      ],
    },
  },
  webServer: {
    command: "bun run build && bun run start --port 3060",
    url: "http://localhost:3060",
    env: { NEXT_TELEMETRY_DISABLED: "1", SARVAM_API_KEY: "", PRETEND_SARVAM: "1" },
    timeout: 180_000,
  },
});
