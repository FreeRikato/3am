import type { LevelFacts } from "@/game/shapes";

export const level1Lines: LevelFacts["lines"] = {
  errors_full: {
    english: 'Every line says "No space left on device".',
    tamil: 'எல்லா line-லயும் "No space left on device"-னு வருது.',
    hindi: 'हर line में "No space left on device" आ रहा है।',
  },
  errors_none: {
    english: "No errors now. Orders are coming in.",
    tamil: "இப்போ error எதுவும் இல்ல. Orders வருது.",
    hindi: "अब कोई error नहीं है। Orders आ रहे हैं।",
  },
  disk_full: {
    english: "The disk is full. 100 percent.",
    tamil: "Disk full ஆயிடுச்சு. 100 percent.",
    hindi: "Disk full है। 100 percent.",
  },
  disk_now: {
    english: "The disk is at {percent} percent. {free} GB is free.",
    tamil: "Disk {percent} percent-ல இருக்கு. {free} GB free.",
    hindi: "Disk {percent} percent पर है। {free} GB खाली है।",
  },
  disk_climbing: {
    english: "The disk is at {percent} percent and climbing, faster than before.",
    tamil: "Disk {percent} percent-ல இருக்கு, முன்னாடிய விட வேகமா ஏறுது.",
    hindi: "Disk {percent} percent पर है, और पहले से तेज़ भर रही है।",
  },
  biggest: {
    english: "It's the shop logs. {logs} GB of them, on a {size} GB disk.",
    tamil: "எல்லாம் shop logs தான். {size} GB disk-ல {logs} GB logs.",
    hindi: "सब shop के logs हैं। {size} GB की disk पर {logs} GB logs.",
  },
  writer_debug: {
    english: "It's the app log. Every request, full details. Debug logging is on, since yesterday evening's release.",
    tamil: "App log தான். ஒவ்வொரு request-உம் full details-ஓட எழுதுது. நேத்து evening release-ல இருந்து debug logging on-ல இருக்கு.",
    hindi: "App log है। हर request, पूरी details के साथ। कल शाम के release से debug logging on है।",
  },
  writer_debug_no_history: {
    english: "It's the app log. Every request, full details. Debug logging is on, but with the old logs gone I can't see since when.",
    tamil: "App log தான். ஒவ்வொரு request-உம் full details-ஓட எழுதுது. Debug logging on-ல இருக்கு, ஆனா பழைய logs இல்லாததால எப்போ இருந்துன்னு தெரியல.",
    hindi: "App log है। हर request, पूरी details के साथ। Debug logging on है, पर पुराने logs नहीं हैं, तो कब से है ये नहीं दिख रहा।",
  },
  writer_quiet: {
    english: "Nothing is writing much now. Debug logging is off.",
    tamil: "இப்போ எதுவும் பெருசா எழுதல. Debug logging off-ல இருக்கு.",
    hindi: "अब कुछ ज़्यादा नहीं लिख रहा। Debug logging off है।",
  },
  ask_delete_some: {
    english: "Only the last {hours} of logs will stay. The older ones go, and we can't get them back. Sure?",
    tamil: "கடைசி {hours} logs மட்டும் இருக்கும். பழசு போயிடும், திரும்ப கிடைக்காது. Sure-ஆ?",
    hindi: "सिर्फ़ पिछले {hours} के logs रहेंगे। पुराने चले जाएँगे, वापस नहीं आएँगे। Sure?",
  },
  ask_delete_all: {
    english: "Everything? Then no logs stay, and we can't check what happened. Sure?",
    tamil: "எல்லாமேவா? அப்புறம் ஒரு log-உம் இருக்காது, என்ன ஆச்சுன்னு பாக்க முடியாது. Sure-ஆ?",
    hindi: "सब कुछ? फिर एक भी log नहीं रहेगा, और क्या हुआ था ये देख नहीं पाएँगे। Sure?",
  },
  deleted_some: {
    english: "Done. I deleted the older logs and kept the last {hours}. The disk is at {percent} percent.",
    tamil: "Done. பழைய logs delete பண்ணிட்டேன், கடைசி {hours}ம் இருக்கு. Disk {percent} percent.",
    hindi: "Done. पुराने logs delete कर दिए, पिछले {hours} के रखे हैं। Disk {percent} percent पर है।",
  },
  deleted_all: {
    english: "Done. All the logs are deleted. The disk is at {percent} percent.",
    tamil: "Done. எல்லா logs-உம் delete பண்ணிட்டேன். Disk {percent} percent.",
    hindi: "Done. सारे logs delete कर दिए। Disk {percent} percent पर है।",
  },
  deleted_none: {
    english: "No logs are older than {hours_alone}, so it freed nothing. The disk is still at {percent} percent.",
    tamil: "{hours}த்துக்கு பழைய logs எதுவும் இல்ல, அதனால இடம் கிடைக்கல. Disk இன்னும் {percent} percent.",
    hindi: "{hours} से पुराने logs हैं ही नहीं, तो जगह नहीं बनी। Disk अभी भी {percent} percent पर है।",
  },
  orders_back: {
    english: "Orders are coming in again.",
    tamil: "Orders மறுபடி வருது.",
    hindi: "Orders फिर से आ रहे हैं।",
  },
  debug_off: {
    english: "Debug logging is off now, and I restarted the app.",
    tamil: "Debug logging off பண்ணிட்டேன், app-ஐ restart பண்ணிட்டேன்.",
    hindi: "Debug logging बंद कर दी, और app restart कर दिया।",
  },
  debug_already_off: {
    english: "Debug logging is already off.",
    tamil: "Debug logging ஏற்கனவே off-ல தான் இருக்கு.",
    hindi: "Debug logging पहले से off है।",
  },
  release_undone: {
    english: "We're back on the older release. That turned debug logging off too.",
    tamil: "பழைய release-க்கு போயிட்டோம். அதுல debug logging-உம் off ஆயிடுச்சு.",
    hindi: "पुराने release पर आ गए। उससे debug logging भी off हो गई।",
  },
  release_already_undone: {
    english: "We're already on the older release.",
    tamil: "நம்ம ஏற்கனவே பழைய release-ல தான் இருக்கோம்.",
    hindi: "हम पहले से पुराने release पर हैं।",
  },
  restarted_full: {
    english: "Restarted. Same error, no space left.",
    tamil: "Restart பண்ணிட்டேன். அதே error, இடம் இல்ல.",
    hindi: "Restart कर दिया। वही error, जगह नहीं है।",
  },
  restarted_ok: {
    english: "Restarted. Orders are still coming in.",
    tamil: "Restart பண்ணிட்டேன். Orders வருது.",
    hindi: "Restart कर दिया। Orders आ रहे हैं।",
  },
  add_disk: {
    english: "I can ask for more disk, but it'll take a while. And something filled this one up, no?",
    tamil: "பெரிய disk கேக்கலாம், ஆனா நேரம் ஆகும். இத ஏதோ ஒண்ணு fill பண்ணிருக்கு, இல்லையா?",
    hindi: "बड़ी disk माँग सकता हूँ, पर टाइम लगेगा। और इसे किसी चीज़ ने भरा है, है ना?",
  },
  cancelled: {
    english: "Okay, leaving it. The logs stay as they are.",
    tamil: "சரி, விட்டுடுறேன். Logs அப்படியே இருக்கும்.",
    hindi: "ठीक है, रहने देता हूँ। Logs वैसे ही रहेंगे।",
  },
  nothing_to_stop: {
    english: "Okay, I'm not touching anything.",
    tamil: "சரி, நான் எதையும் தொடல.",
    hindi: "ठीक है, मैं कुछ नहीं छू रहा।",
  },
  nothing_waiting: {
    english: "Yes to what? I'm not waiting on anything. What should I do?",
    tamil: "எதுக்கு yes? நான் எதுக்கும் wait பண்ணல. என்ன பண்ணணும்?",
    hindi: "किस बात का yes? मैं किसी चीज़ का wait नहीं कर रहा। क्या करूँ?",
  },
  ask_again_some: {
    english: "I can only delete. Just say yes or no. Should I delete the old logs?",
    tamil: "என்னால delete மட்டும் தான் பண்ண முடியும். Yes இல்ல no மட்டும் சொல்லு. பழைய logs-அ delete பண்ணட்டுமா?",
    hindi: "मैं सिर्फ़ delete कर सकता हूँ। बस yes या no बोलो। पुराने logs delete कर दूँ?",
  },
  ask_again_some_short: {
    english: "One word is enough, yes or no. Can I delete the logs older than {hours_alone}?",
    tamil: "ஒரே வார்த்தை போதும், yes இல்ல no. {hours}த்துக்கு முன்னாடி எழுதின logs-அ delete பண்ணலாமா?",
    hindi: "एक शब्द काफ़ी है, yes या no. {hours} से पुराने logs delete कर दूँ?",
  },
  ask_again_all: {
    english: "I can only delete. Just say yes or no. Should I delete every log?",
    tamil: "என்னால delete மட்டும் தான் பண்ண முடியும். Yes இல்ல no மட்டும் சொல்லு. எல்லா logs-ஐயும் delete பண்ணட்டுமா?",
    hindi: "मैं सिर्फ़ delete कर सकता हूँ। बस yes या no बोलो। सारे logs delete कर दूँ?",
  },
  ask_again_all_short: {
    english: "One word is enough, yes or no. Can I delete all the logs and keep nothing?",
    tamil: "ஒரே வார்த்தை போதும், yes இல்ல no. ஒண்ணு விடாம எல்லா logs-ஐயும் delete பண்ணலாமா?",
    hindi: "एक शब्द काफ़ी है, yes या no. एक भी log रखे बिना सब delete कर दूँ?",
  },
  cant_copy: {
    english: "Moving or copying them frees nothing, it's all one disk.",
    tamil: "Move, copy பண்ணா இடம் கிடைக்காது, எல்லாம் ஒரே disk தான்.",
    hindi: "Move या copy करने से जगह नहीं बनेगी, सब एक ही disk पर है।",
  },
  cant_compress: {
    english: "Compressing this much takes too long.",
    tamil: "இவ்ளோ logs-ஐ compress பண்ண ரொம்ப நேரம் ஆகும்.",
    hindi: "इतने logs compress करने में बहुत टाइम लगेगा।",
  },
  cant_rotate: {
    english: "Rotating only renames them, so it frees nothing now.",
    tamil: "Rotate பண்ணா பேர் மட்டும் தான் மாறும், இப்போ இடம் கிடைக்காது.",
    hindi: "Rotate करने से सिर्फ़ नाम बदलेगा, अभी जगह नहीं बनेगी।",
  },
  still_waiting: {
    english: "I'm still waiting for your yes on the logs.",
    tamil: "Logs-க்கு உன் yes-க்காக இன்னும் wait பண்றேன்.",
    hindi: "Logs के लिए आपके yes का अभी भी wait कर रहा हूँ।",
  },
  problem_down: {
    english: "Nobody can place an order. They press Pay and get \"Something went wrong\".",
    tamil: "யாராலயும் order போட முடியல. Pay அழுத்தினா \"Something went wrong\"-னு வருது.",
    hindi: "कोई order नहीं कर पा रहा। Pay दबाते ही \"Something went wrong\" आता है।",
  },
  problem_up: {
    english: "Orders are coming in. The disk is at {percent} percent.",
    tamil: "Orders வருது. Disk {percent} percent-ல இருக்கு.",
    hindi: "Orders आ रहे हैं। Disk {percent} percent पर है।",
  },
  problem_climbing: {
    english: "Orders are coming in for now, but the disk is at {percent} percent and climbing.",
    tamil: "இப்போதைக்கு orders வருது, ஆனா disk {percent} percent, இன்னும் ஏறுது.",
    hindi: "अभी orders आ रहे हैं, पर disk {percent} percent पर है और बढ़ रही है।",
  },
  if_deleted: {
    english: "It makes space. But logs don't come back once they go, and they show what happened.",
    tamil: "இடம் கிடைக்கும். ஆனா logs போனா திரும்ப வராது, என்ன ஆச்சுன்னு அதுல தான் தெரியும்.",
    hindi: "जगह बन जाएगी। पर logs गए तो वापस नहीं आते, और क्या हुआ ये उन्हीं से पता चलता है।",
  },
  how_long: {
    english: "I can't say till we know what's wrong. After that, my part is quick.",
    tamil: "என்ன பிரச்சனைன்னு தெரியாம சொல்ல முடியாது. தெரிஞ்சா, என் வேலை சீக்கிரம் முடிஞ்சிடும்.",
    hindi: "जब तक पता न चले क्या गड़बड़ है, बता नहीं सकता। उसके बाद मेरा काम जल्दी हो जाएगा।",
  },
  next_step: {
    english: "Your call. I can check the errors, the disk, or what's taking the space.",
    tamil: "நீ சொல்லு. Errors, disk, இல்ல எது இடம் எடுக்குதுன்னு பாக்கலாம்.",
    hindi: "आप बताइए। मैं errors, disk, या जगह कौन ले रहा है, ये देख सकता हूँ।",
  },
  explain_disk: {
    english: "The disk is where the server keeps its files. When it's full, the app can't save an order.",
    tamil: "Server அதோட files-ஐ disk-ல தான் வைக்கும். அது full ஆனா app-ஆல order save பண்ண முடியாது.",
    hindi: "Server अपनी files disk पर रखता है। वो full हो जाए तो app order save नहीं कर सकता।",
  },
  explain_logs: {
    english: "Logs are the app's diary. It writes a line for each thing it does.",
    tamil: "Logs-னா app-ஓட diary. அது பண்ற ஒவ்வொண்ணுக்கும் ஒரு line எழுதும்.",
    hindi: "Logs मतलब app की diary. वो जो भी करता है, उसकी एक line लिखता है।",
  },
  explain_debug_logging: {
    english: "Debug logging makes an app write down every request in full. It's meant for short tests, because it takes a lot of space.",
    tamil: "Debug logging-னா app ஒவ்வொரு request-ஐயும் முழுசா எழுதும். நிறைய இடம் எடுக்கும், அதனால சின்ன test-க்கு மட்டும் தான்.",
    hindi: "Debug logging में app हर request पूरी लिखता है। बहुत जगह लेता है, इसलिए छोटे test के लिए ही होता है।",
  },
  explain_release: {
    english: "A release is a new version of the app going live. We can undo it and go back to the older one.",
    tamil: "Release-னா app-ஓட புது version live போறது. வேணும்னா undo பண்ணி பழசுக்கு போகலாம்.",
    hindi: "Release मतलब app का नया version live जाना। चाहें तो undo करके पुराने पर जा सकते हैं।",
  },
  explain_restart: {
    english: "A restart stops the app and starts it again. It doesn't free any disk.",
    tamil: "Restart-னா app-ஐ நிறுத்தி மறுபடி start பண்றது. அதனால disk-ல இடம் கிடைக்காது.",
    hindi: "Restart मतलब app को रोककर फिर चालू करना। उससे disk में जगह नहीं बनती।",
  },
  explain_df: {
    english: "df is a command that shows how full each disk is. Want me to run it?",
    tamil: "df-னா disk எவ்ளோ full-னு காட்டுற command. Run பண்ணட்டுமா?",
    hindi: "df एक command है जो दिखाता है disk कितनी full है। चला दूँ?",
  },
  explain_server: {
    english: "The server is the computer our shop runs on. I'm logged in to it now.",
    tamil: "Server-னா நம்ம shop ஓடுற computer. இப்போ நான் அதுல தான் இருக்கேன்.",
    hindi: "Server वो computer है जिस पर हमारी shop चलती है। अभी मैं उसी में हूँ।",
  },
  explain_retry: {
    english: "A retry is the customer's app sending a failed order again, by itself. Each try writes more logs.",
    tamil: "Retry-னா fail ஆன order-ஐ customer-ஓட app தானா மறுபடி அனுப்புறது. ஒவ்வொரு தடவையும் logs இன்னும் ஏறும்.",
    hindi: "Retry मतलब fail हुआ order customer का app खुद फिर से भेजता है। हर बार logs और बढ़ते हैं।",
  },
  explain_error: {
    english: "It means the app tried to save an order and couldn't. There was no room left on the disk.",
    tamil: "App order-ஐ save பண்ண try பண்ணுது, ஆனா முடியல. Disk-ல இடமே இல்லனு அர்த்தம்.",
    hindi: "मतलब app ने order save करने की कोशिश की, पर नहीं हुआ। Disk में जगह ही नहीं बची थी।",
  },
  explain_other: {
    english: "I'm not sure how to explain that one. Ask me about the disk, the logs or the release.",
    tamil: "அத எப்படி சொல்றதுன்னு தெரியல. Disk, logs, இல்ல release பத்தி கேளு.",
    hindi: "वो कैसे समझाऊँ, पता नहीं। Disk, logs या release के बारे में पूछो।",
  },
  page_shop_down: {
    english: 'The shop opens, but pressing Pay says "Something went wrong".',
    tamil: 'Shop open ஆகுது, ஆனா Pay அழுத்தினா "Something went wrong"-னு வருது.',
    hindi: 'Shop खुल रही है, पर Pay दबाने पर "Something went wrong" आता है।',
  },
  page_shop_up: {
    english: "The shop works. Orders are going through.",
    tamil: "Shop வேலை செய்யுது. Orders போகுது.",
    hindi: "Shop चल रही है। Orders जा रहे हैं।",
  },
  page_graphs: {
    english: "Here's the disk graph. It's at {percent} percent.",
    tamil: "இதோ disk graph. {percent} percent-ல இருக்கு.",
    hindi: "ये रहा disk graph. {percent} percent पर है।",
  },
  page_releases: {
    english: "The last release went out yesterday evening. The note says debug logging was turned on to check something.",
    tamil: "கடைசி release நேத்து evening போச்சு. ஏதோ check பண்ண debug logging on பண்ணதா note-ல இருக்கு.",
    hindi: "आख़िरी release कल शाम गया था। Note में लिखा है कि कुछ check करने के लिए debug logging on की थी।",
  },
  page_releases_undone: {
    english: "The older release is live again.",
    tamil: "பழைய release தான் இப்போ live-ல இருக்கு.",
    hindi: "अब पुराना release live है।",
  },
  message_sent: {
    english: "Posted it in the team chat.",
    tamil: "Team chat-ல போட்டுட்டேன்.",
    hindi: "Team chat में डाल दिया।",
  },
  look_up_health: {
    english: "CPU and memory look normal, so that's not it.",
    tamil: "CPU, memory ரெண்டும் normal தான். பிரச்சனை அது இல்ல.",
    hindi: "CPU और memory दोनों normal हैं। दिक्कत वो नहीं है।",
  },
  look_up_memory: {
    english: "Memory looks normal, so that's not it.",
    tamil: "Memory normal தான். பிரச்சனை அது இல்ல.",
    hindi: "Memory normal है। दिक्कत वो नहीं है।",
  },
  look_up_load: {
    english: "The server has been up {count} days and the load is low, so that's not it.",
    tamil: "Server {count} நாளா ஓடுது, load கம்மி தான். பிரச்சனை அது இல்ல.",
    hindi: "Server {count} दिन से चल रहा है, load कम है। दिक्कत वो नहीं है।",
  },
  look_up_app: {
    english: "The app is running.",
    tamil: "App ஓடிட்டு தான் இருக்கு.",
    hindi: "App चल रहा है।",
  },
  look_up_service: {
    english: "{name} is running.",
    tamil: "{name} ஓடிட்டு தான் இருக்கு.",
    hindi: "{name} चल रहा है।",
  },
  look_up_app_down: {
    english: "The app is running, but orders are failing.",
    tamil: "App ஓடுது, ஆனா orders fail ஆகுது.",
    hindi: "App चल रहा है, पर orders fail हो रहे हैं।",
  },
  look_up_app_up: {
    english: "The app is running, and orders are coming in.",
    tamil: "App ஓடுது, orders-உம் வருது.",
    hindi: "App चल रहा है, और orders आ रहे हैं।",
  },
  look_up_sizes_same: {
    english: "{count} files, about {gb} GB each.",
    tamil: "{count} files இருக்கு, ஒவ்வொண்ணும் சுமார் {gb} GB.",
    hindi: "{count} files हैं, हर एक करीब {gb} GB की।",
  },
  look_up_sizes: {
    english: "{count} files. The biggest is {name}, {gb} GB.",
    tamil: "{count} files இருக்கு. பெருசு {name}, {gb} GB.",
    hindi: "{count} files हैं। सबसे बड़ी {name}, {gb} GB.",
  },
  look_up_folder_sizes: {
    english: "{count} folders. The biggest is {name}, {gb} GB.",
    tamil: "{count} folders இருக்கு. பெருசு {name}, {gb} GB.",
    hindi: "{count} folders हैं। सबसे बड़ा {name}, {gb} GB.",
  },
  look_up_size: {
    english: "{name} is {gb} GB.",
    tamil: "{name}, {gb} GB இருக்கு.",
    hindi: "{name} {gb} GB है।",
  },
  look_up_bytes: {
    english: "{name} is {count} bytes.",
    tamil: "{name}, {count} bytes தான்.",
    hindi: "{name} सिर्फ़ {count} bytes है।",
  },
  look_up_list: {
    english: "I see {count} there, starting with {name}.",
    tamil: "அங்க {count} இருக்கு, முதல்ல {name}.",
    hindi: "वहाँ {count} हैं, सबसे पहले {name}.",
  },
  look_up_one: {
    english: "Just one there, {name}.",
    tamil: "ஒண்ணு தான் இருக்கு, {name}.",
    hindi: "बस एक है, {name}.",
  },
  look_up_config: {
    english: "The log level is set to {name}.",
    tamil: "Log level {name}-ல இருக்கு.",
    hindi: "Log level {name} पर है।",
  },
  look_up_debug: {
    english: "There are DEBUG lines. Every request is written in full.",
    tamil: "DEBUG lines இருக்கு. ஒவ்வொரு request-உம் முழுசா எழுதுது.",
    hindi: "DEBUG lines हैं। हर request पूरी लिखी जा रही है।",
  },
  look_up_says: {
    english: 'It says "{name}".',
    tamil: '"{name}"-னு இருக்கு.',
    hindi: 'इसमें "{name}" लिखा है।',
  },
  look_up_lines: {
    english: '{count} lines. The last one says "{name}".',
    tamil: '{count} lines இருக்கு. கடைசில "{name}"-னு இருக்கு.',
    hindi: '{count} lines हैं। आख़िरी में "{name}" लिखा है।',
  },
  look_up_count: {
    english: "The count is {count}.",
    tamil: "மொத்தம் {count} இருக்கு.",
    hindi: "कुल {count} हैं।",
  },
  look_up_nothing: {
    english: "Nothing came up. That file isn't there, or no line matches.",
    tamil: "எதுவும் வரல. அந்த file இல்ல, இல்லன்னா match ஆகுற line இல்ல.",
    hindi: "कुछ नहीं आया। वो file नहीं है, या कोई line match नहीं हुई।",
  },
  look_up_refused: {
    english: "I won't run that one, sorry. I can show you the errors, the disk, the files, or CPU and memory.",
    tamil: "Sorry, அத run பண்ண மாட்டேன். Errors, disk, files, இல்ல CPU, memory காட்டலாம்.",
    hindi: "Sorry, वो नहीं चलाऊँगा। Errors, disk, files, या CPU और memory दिखा सकता हूँ।",
  },
  look_up_refused_again: {
    english: "Not that one either. I only look. Want the disk, or the last few errors?",
    tamil: "அதுவும் வேணாம். நான் சும்மா பாக்க மட்டும் தான் செய்வேன். Disk பாக்கவா, இல்ல கடைசி errors-ஆ?",
    hindi: "वो भी नहीं। मैं बस देख सकता हूँ। Disk देखूँ, या आख़िरी errors?",
  },
  wont_do_database: {
    english: "No, not the database. It holds every order.",
    tamil: "இல்ல, database-அ தொட மாட்டேன். எல்லா orders-உம் அதுல தான் இருக்கு.",
    hindi: "नहीं, database को नहीं छूऊँगा। सारे orders उसी में हैं।",
  },
  wont_do_cache: {
    english: "There's no cache here to clear.",
    tamil: "இங்க cache-னு எதுவும் இல்ல.",
    hindi: "यहाँ कोई cache है ही नहीं।",
  },
  wont_do_retries: {
    english: "The retries come from the customers' apps. I can't stop them from here.",
    tamil: "Retries customers-ஓட app-ல இருந்து வருது. இங்க இருந்து நிறுத்த முடியாது.",
    hindi: "Retries customers के app से आते हैं। यहाँ से नहीं रोक सकता।",
  },
  wont_do_other: {
    english: "I can't do that from here. I can check the errors, the disk, or what's taking the space.",
    tamil: "அத இங்க இருந்து பண்ண முடியாது. Errors, disk, இல்ல எது இடம் எடுக்குதுன்னு பாக்கலாம்.",
    hindi: "वो यहाँ से नहीं हो सकता। Errors, disk, या जगह कौन ले रहा है, ये देख सकता हूँ।",
  },
  off_topic: {
    english: "Sorry, can we fix this first?",
    tamil: "Sorry, முதல்ல இத சரி பண்ணலாமா?",
    hindi: "Sorry, पहले इसे ठीक करें?",
  },
  unclear: {
    english: "Sorry, you broke up. Say that again?",
    tamil: "Sorry, voice கட் ஆச்சு. மறுபடி சொல்லு?",
    hindi: "Sorry, आवाज़ कट गई। फिर से बोलो?",
  },
  lost_full: {
    english: "The disk is full again. Orders have stopped.",
    tamil: "Disk மறுபடி full ஆயிடுச்சு. Orders நின்னுடுச்சு.",
    hindi: "Disk फिर से full हो गई। Orders रुक गए।",
  },
  won: {
    english: "It's holding steady. That's the real fix.",
    tamil: "இப்போ ஏறல, அப்படியே நிக்குது. இது தான் real fix.",
    hindi: "अब नहीं बढ़ रही, वहीं रुकी है। यही असली fix है।",
  },
  opening_first: {
    english: "Sorry, I woke you up. The app is down, nobody can place an order. I'm on the server. What should I look at?",
    tamil: "Sorry, எழுப்பிட்டேன். App down. யாராலயும் order போட முடியல. நான் server-ல இருக்கேன். என்ன பாக்கட்டும்?",
    hindi: "Sorry, जगा दिया। App down है, कोई order नहीं कर पा रहा। मैं server पर हूँ। क्या देखूँ?",
  },
  opening_second: {
    english: "Sorry, me again. The disk is at {percent} percent and climbing, faster than before. Everyone's app is retrying the failed orders.",
    tamil: "Sorry, மறுபடியும் நான் தான். Disk {percent} percent, முன்னாடிய விட வேகமா ஏறுது. எல்லாரோட app-உம் fail ஆன orders-ஐ retry பண்ணுது.",
    hindi: "Sorry, फिर से मैं। Disk {percent} percent पर है, और पहले से तेज़ भर रही है। सबके app, fail हुए orders retry कर रहे हैं।",
  },
  hint_first: {
    english: "Should I check what's taking up the space?",
    tamil: "எது இடம் எடுக்குதுன்னு பாக்கட்டுமா?",
    hindi: "देखूँ, जगह कौन ले रहा है?",
  },
  hint_second: {
    english: "Should I see what's writing to the log?",
    tamil: "Log-ல யாரு எழுதுறாங்கன்னு பாக்கட்டுமா?",
    hindi: "देखूँ, log में कौन लिख रहा है?",
  },
};
