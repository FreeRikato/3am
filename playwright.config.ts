import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { writeSilentWav } from "./checks/browser/silent-wav";

const pretendMicrophone = resolve(".verify/microphone.wav");
writeSilentWav(pretendMicrophone);

export default defineConfig({
  testDir: "checks/browser",
  outputDir: ".verify/browser",
  forbidOnly: true,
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
