import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { costOfHearing, costOfSpeaking, costOfThinking, openPurse } from '../src/game/sarvam/purse.ts';

const KEY = process.env.SARVAM_HACKATHON_API_KEY;
if (!KEY) {
  console.error('SARVAM_HACKATHON_API_KEY is not set');
  process.exit(1);
}
const PORT = Number(process.env.PORT || 3047);
const SPEAKER = process.env.SELVAM_VOICE || 'gokul_ta_narration';
const API = 'https://api.sarvam.ai';
const MAX_BODY = 10 * 1024 * 1024;
const purse = openPurse();
const LONGEST_CLIP_SECONDS = 30;

const OPENING_PACE = 1.15;
const OPENING = {
  ta: 'Sorry, எழுப்பிட்டேன். App down. யாராலயும் order போட முடியல. Server disk full-னு காட்டுது.',
  en: "Sorry, I woke you up. The app is down. Nobody can place an order. The server says its disk is full.",
};

const sessions = new Map();

const df = (used, avail, pct) =>
  `Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p1  200G  ${used} ${avail.padStart(5)} ${pct.padStart(4)} /`;

const ACTIONS = {
  check_errors: (s) => s.fixed
    ? {
        command: 'tail -n 3 /var/log/app/app.log',
        output: 'INFO  POST /orders 201 created\nINFO  POST /orders 201 created\nINFO  POST /orders 201 created',
        facts: 'The app log has no new errors. Orders are being created again.',
        ta: 'Log-ல இப்போ error எதுவும் இல்ல. Orders வருது.',
        en: 'No errors in the log now. Orders are coming in.',
      }
    : {
        command: 'tail -n 3 /var/log/app/app.log',
        output: 'ERROR POST /orders 500\nERROR write failed: No space left on device\nERROR could not save order: No space left on device',
        facts: 'The app log says "No space left on device" again and again. Orders cannot be saved.',
        ta: 'Log-ல எல்லா இடத்துலயும் "No space left on device"-னு வருது.',
        en: 'The log says "No space left on device" everywhere.',
      },
  check_disk: (s) => s.fixed
    ? {
        command: 'df -h /',
        output: df('110G', '90G', '55%'),
        facts: 'The 200 GB disk is at 55 percent now. Orders are coming in.',
        ta: 'Disk இப்போ 55 percent தான் இருக்கு. Orders வருது.',
        en: 'The disk is only at 55 percent now. Orders are coming in.',
      }
    : {
        command: 'df -h /',
        output: df('200G', '0', '100%'),
        facts: 'The disk is full: 200 GB size, 200 GB used, 0 available, 100 percent.',
        ta: 'Disk full ஆயிடுச்சு. 100 percent. கொஞ்சம் கூட இடம் இல்ல.',
        en: 'The disk is full. 100 percent. No space left at all.',
      },
  find_big: (s) => s.fixed
    ? {
        command: 'du -sh /var/log',
        output: '90G\t/var/log',
        facts: 'The logs are down to 90 GB after the cleanup.',
        ta: 'Clean பண்ண அப்புறம் logs 90 GB தான் இருக்கு.',
        en: 'After the cleanup the logs are only 90 GB.',
      }
    : {
        command: 'du -sh /var/log',
        output: '180G\t/var/log',
        facts: 'The logs take up 180 GB of the 200 GB disk.',
        ta: 'எல்லாம் logs தான். 200 GB disk-ல 180 GB logs மட்டும் இருக்கு.',
        en: "It's all logs. 180 GB of logs on a 200 GB disk.",
      },
  delete_old_logs: (s) => {
    if (s.fixed) {
      return {
        command: 'df -h /',
        output: df('110G', '90G', '55%'),
        facts: 'Old logs were already deleted. The disk is at 55 percent. Only recent logs are left and they should stay.',
        ta: 'பழைய logs ஏற்கனவே delete பண்ணிட்டேன். Disk 55 percent தான் இருக்கு.',
        en: 'I already deleted the old logs. The disk is at 55 percent.',
      };
    }
    s.fixed = true;
    return {
      command: 'find /var/log/app -name "*.log.*" -mmin +240 -delete && df -h /',
      output: df('110G', '90G', '55%'),
      facts: 'Old logs are deleted and the last few hours are kept. The disk dropped to 55 percent. Orders have started coming in again.',
      ta: 'பழைய logs delete பண்ணிட்டேன், recent logs இருக்கு. Disk 55 percent ஆயிடுச்சு. Orders வர ஆரம்பிச்சிடுச்சு!',
      en: 'I deleted the old logs and kept the recent ones. The disk is at 55 percent. Orders have started coming in!',
    };
  },
  restart: (s) => s.fixed
    ? {
        command: 'sudo systemctl restart app',
        output: 'app.service restarted\nINFO  POST /orders 201 created',
        facts: 'The app restarted. Orders are still coming in.',
        ta: 'Restart பண்ணிட்டேன். Orders நல்லா வருது.',
        en: 'I restarted it. Orders are coming in fine.',
      }
    : {
        command: 'sudo systemctl restart app && tail -n 1 /var/log/app/app.log',
        output: 'app.service restarted\nERROR write failed: No space left on device',
        facts: 'The app restarted but shows the same error: "No space left on device".',
        ta: 'Restart பண்ணிட்டேன். ஆனா அதே error தான் வருது. "No space left on device".',
        en: 'I restarted it, but it\'s the same error. "No space left on device".',
      },
  none: (s) => ({
    facts: s.fixed
      ? 'No command was run. The problem is over and orders are coming in.'
      : 'No command was run. Orders are still stopped. Selvam needs the player to say what to look at on the server.',
    ta: s.fixed ? 'இப்போ எல்லாம் okay தான். Orders வருது.' : 'Sorry, சரியா புரியல. Server-ல என்ன பாக்கணும், மறுபடி சொல்லு?',
    en: s.fixed ? 'Everything is okay now. Orders are coming in.' : "Sorry, I didn't get that. What should I look at on the server, say it again?",
  }),
};

const PICK_PROMPT = `You route what a player says in a voice game. The player is on a phone call with Selvam, who is on a server. The player speaks Tamil, Hindi, English or a mix. The text comes from speech recognition and may have small mistakes.
Pick exactly one action:
- check_errors: look at errors or the app log, ask what the error is
- check_disk: check disk, storage or how full it is
- find_big: find what is big or what is using the space
- delete_old_logs: delete, clear or clean up logs, old or all
- restart: restart or reboot the server or app
- none: anything else, small talk, a question that needs no command, or unclear
If the player only agrees ("yes", "ok do it", "சரி பண்ணு"), pick what Selvam last offered to do.
Examples:
"எது இவ்ளோ space எடுக்குது? Check பண்ணு." -> find_big, "What is taking up so much space? Check it."
"Disk check பண்ணு" -> check_disk, "Check the disk."
"Error என்ன வருது?" -> check_errors, "What error is coming up?"
Reply with JSON only: {"action":"...","english":"faithful, literal English translation of the player's words"}`;

const REPLY_PROMPT = `You are Selvam, a calm, sleepy, helpful engineer from Chennai on a phone call at 2:47 AM with a teammate. Production is down.
Say one or two short spoken lines, 20 words at most, that react to what the teammate just said and tell them the facts you are given.
Talk like a friend on the phone: everyday spoken Tamil, never formal or written Tamil. Write Tamil words in Tamil script and English tech words (disk, logs, server, orders, percent, GB, error, restart, delete) in Latin script.
Use only the given facts. Never add a number, cause, result or command that is not in them. Write numbers as digits and state them exactly, never as above or below a number. Do not blame anyone. If no command was run, do not claim you did anything.
Reply with JSON only: {"ta":"the spoken line","en":"the same line in natural English"}`;

async function sarvam(path, init, kind, rupees) {
  purse.reserve(kind, rupees);
  const res = await fetch(API + path, {
    ...init,
    headers: { 'api-subscription-key': KEY, ...init.headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Sarvam ${path} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

const postJson = (path, body, kind, rupees) =>
  sarvam(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, kind, rupees);

async function chatJson(system, user, temperature) {
  const data = await postJson('/v1/chat/completions', {
    model: 'sarvam-105b-conversations',
    temperature,
    max_tokens: 400,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  }, 'think', costOfThinking({ promptTokens: Buffer.byteLength(system + user), completionTokens: 400 }));
  const text = data.choices?.[0]?.message?.content ?? '';
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Model reply had no JSON');
  return JSON.parse(text.slice(start, end + 1));
}

async function hear(audio, mime) {
  const type = mime.split(';')[0].trim();
  const ext = type.includes('mp4') ? 'mp4' : type.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([audio], { type }), `turn.${ext}`);
  form.append('model', 'saaras:v4');
  form.append('mode', 'codemix');
  form.append('language_code', 'ta-IN');
  const data = await sarvam('/speech-to-text', { method: 'POST', body: form }, 'hear', costOfHearing(LONGEST_CLIP_SECONDS));
  return (data.transcript ?? '').trim();
}

async function speak(text, pace = 1) {
  const data = await postJson('/text-to-speech', {
    text, target_language_code: 'ta-IN', model: 'bulbul:v4-flash', speaker: SPEAKER, pace,
  }, 'speak', costOfSpeaking(text));
  if (!data.audios?.[0]) throw new Error('No audio came back');
  return data.audios[0];
}

const recentTalk = (s) => s.talk.slice(-6).join('\n');

async function pickAction(s, heard) {
  const picked = await chatJson(PICK_PROMPT, `Recent talk:\n${recentTalk(s)}\n\nThe player now says: ${heard}`, 0);
  return {
    action: Object.hasOwn(ACTIONS, picked.action) ? picked.action : 'none',
    english: typeof picked.english === 'string' ? picked.english : '',
  };
}

const numbersIn = (text) => text.match(/\d+/g) ?? [];

async function writeReply(s, heard, result) {
  const fallback = { ta: result.ta, en: result.en };
  try {
    const line = await chatJson(
      REPLY_PROMPT,
      `Recent talk:\n${recentTalk(s)}\n\nTeammate just said: ${heard}\nFacts: ${result.facts}\nA good example of how to say it: ${JSON.stringify(fallback)}`,
      0.4,
    );
    const allowed = new Set(numbersIn(result.facts));
    const usable = typeof line.ta === 'string' && typeof line.en === 'string'
      && /[\u0B80-\u0BFF]/.test(line.ta) && line.ta.length < 260
      && numbersIn(line.ta + ' ' + line.en).every((n) => allowed.has(n));
    return usable ? { ta: line.ta, en: line.en } : fallback;
  } catch (error) {
    console.error(error.message);
    return fallback;
  }
}

async function runTurn(s, body, mime, send) {
  const times = {};
  const timed = async (name, work) => {
    const from = performance.now();
    try { return await work; } finally { times[name] = Math.round(performance.now() - from); }
  };
  const from = performance.now();
  const heard = mime.startsWith('application/json')
    ? String(JSON.parse(body.toString()).text ?? '').trim().slice(0, 500)
    : await timed('hear', hear(body, mime));
  if (!heard) {
    send({ type: 'error', message: "I couldn't hear any words. Hold the button and try again." });
    return;
  }
  send({ type: 'heard', text: heard });
  const { action, english } = await timed('pick', pickAction(s, heard));
  const result = ACTIONS[action](s);
  send({ type: 'action', action, english, command: result.command, output: result.output, fixed: s.fixed });
  const reply = await timed('reply', writeReply(s, heard, result));
  s.talk.push(`Player: ${heard}`, `Selvam: ${reply.ta}`);
  let audio = null;
  try {
    audio = await timed('speak', speak(reply.ta));
  } catch (error) {
    console.error(error.message);
  }
  times.total = Math.round(performance.now() - from);
  console.log(action, JSON.stringify(times));
  send({ type: 'reply', ...reply, audio, times });
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('Recording is too long');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const openingAudio = { value: null };

const sendJson = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(await readFile(new URL('./public/index.html', import.meta.url)));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/start') {
      openingAudio.value ??= await speak(OPENING.ta, OPENING_PACE);
      const id = randomUUID();
      sessions.set(id, { fixed: false, talk: [`Selvam: ${OPENING.ta}`] });
      sendJson(res, 200, { session: id, ...OPENING, audio: openingAudio.value });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/turn') {
      const session = sessions.get(url.searchParams.get('session'));
      if (!session) {
        sendJson(res, 404, { message: 'The call dropped. Reload the page and pick up again.' });
        return;
      }
      const body = await readBody(req);
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
      const send = (event) => res.write(JSON.stringify(event) + '\n');
      try {
        await runTurn(session, body, req.headers['content-type'] ?? 'audio/webm', send);
      } catch (error) {
        console.error(error.message);
        send({ type: 'error', message: 'The line broke up. Please say it again.' });
      }
      res.end();
      return;
    }
    sendJson(res, 404, { message: 'Not found' });
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) sendJson(res, 500, { message: 'The call could not connect. Please try again.' });
    else res.end();
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`3 AM is on http://localhost:${PORT}`);
  speak(OPENING.ta, OPENING_PACE).then((audio) => { openingAudio.value = audio; }, (error) => console.error(error.message));
});
