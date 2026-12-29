import type { Action, GameState, LevelFacts, Page } from "@/game/shapes";
import { graphsPage, releasesPage, shopPage } from "./files";
import { readOnlyVersion } from "./guard";
import { runInShell } from "./shell";

export type ServerInput = {
  readonly level: LevelFacts;
  readonly state: GameState;
  readonly action: Action;
};

export type ServerResult = {
  readonly state: GameState;
  readonly command: string;
  readonly output: string;
  readonly page?: Page;
  readonly refused?: true;
};

export interface PretendServer {
  run(input: ServerInput): Promise<ServerResult>;
}

const pages = { shop: shopPage, graphs: graphsPage, releases: releasesPage } as const;

function pageText(page: Exclude<Page, { page: "chart" | "table" }>): string {
  switch (page.page) {
    case "shop":
      return page.message;
    case "graphs":
      return page.points.map((point) => `${point.time}  ${point.diskPercent}%`).join("\n");
    case "releases":
      return page.releases.map((one) => `${one.live ? "*" : " "} ${one.name}  ${one.when}  ${one.note}`).join("\n");
    case "chat":
      return page.text;
  }
}

function deleteOldLogs({ level, state }: ServerInput, hours: number): ServerResult {
  const { folder, growthGbPerHour } = level.logs;
  const logsGb = Math.min(state.disk.logsGb, hours * growthGbPerHour);
  const age = hours === 0 ? "" : ` -mmin +${Math.round(hours * 60)}`;
  const freed = Math.round(state.disk.logsGb - logsGb);
  return {
    state: { ...state, disk: { ...state.disk, logsGb } },
    command: `sudo find ${folder} -name '*.log'${age} -delete`,
    output: `${freed}G freed`,
  };
}

async function run(input: ServerInput): Promise<ServerResult> {
  const { level, state, action } = input;
  const { file, line, lineWhenOff } = level.debugSetting;
  const restarted = { ...state, appStartedSeconds: state.clock.elapsedSeconds };
  const look = async (command: string) => ({ state, command, output: await runInShell({ level, state }, command) });
  switch (action.do) {
    case "check_errors":
      return look(`tail -n 4 ${level.logs.folder}/app.log`);
    case "check_disk":
      return look("df -h /");
    case "find_big":
      return look(`du -sh ${level.logs.folder} /srv`);
    case "find_log_writer":
      return look(`grep LOG_LEVEL ${file}`);
    case "delete_logs":
      return deleteOldLogs(input, action.keep_last_hours);
    case "turn_off_debug":
      return {
        state: { ...restarted, settings: { ...state.settings, debugLogging: false } },
        command: `sudo sed -i 's/${line}/${lineWhenOff}/' ${file} && sudo systemctl restart shop`,
        output: "shop.service restarted",
      };
    case "undo_release":
      return {
        state: { ...restarted, settings: { debugLogging: false, releaseUndone: true } },
        command: `sudo shop-release ${level.releases.previous.name}`,
        output: `${level.releases.previous.name} is live`,
      };
    case "restart":
      return { state: restarted, command: "sudo systemctl restart shop", output: "shop.service restarted" };
    case "open_page": {
      const page = pages[action.page]({ level, state });
      return { state, command: `open ${action.page}`, output: pageText(page), page };
    }
    case "team_message":
      return { state, command: "team chat", output: action.text, page: { page: "chat", text: action.text } };
    case "look_up": {
      const command = readOnlyVersion(action.command);
      return command === null ? { state, command: "", output: "", refused: true } : look(command);
    }
    default:
      return { state, command: "", output: "" };
  }
}

export const pretendServer: PretendServer = { run };
