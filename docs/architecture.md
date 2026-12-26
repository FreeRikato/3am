# Architecture

You talk in the browser, LiveKit carries the call, Sarvam listens, thinks and speaks, and our code keeps the story straight. This is the plan, not built yet.

```mermaid
flowchart TD
    You(["You, on phone or laptop"])
    Web["Call screen<br/>ringing, captions, typing<br/>hosted on Vercel"]
    Live["Live call<br/>LiveKit Cloud"]

    subgraph Game["Our game code, running on LiveKit Cloud"]
        Agent["Call handler<br/>LiveKit Agents"]
        Rules["Story and rules<br/>what broke, disk %, fixed or not"]
        Team["Teammates<br/>Karthik, Selvam, Divya"]
    end

    subgraph Sarvam["Sarvam"]
        STT["Saaras v4<br/>your speech to text"]
        LLM["Sarvam 105B<br/>writes the reply"]
        TTS["Bulbul v4 Flash<br/>speaks the reply"]
    end

    You <-->|"talk and listen"| Web
    Web <-->|"voice and captions"| Live
    Live <--> Agent
    Agent -->|"1. your voice"| STT
    STT -->|"2. your words"| Agent
    Agent <-->|"3. check the facts"| Rules
    Rules --- Team
    Agent -->|"4. facts + who is speaking"| LLM
    LLM -->|"5. reply text"| TTS
    TTS -->|"6. teammate's voice"| Agent
```

## One turn

1. You say "எது space எடுக்குது?"
2. Saaras turns it into text.
3. Our rules supply the fact: 180 GB of logs, disk at 100%.
4. Sarvam 105B writes Selvam's reply in his own words.
5. Bulbul says it in Selvam's voice, and you hear it in the browser.

## Who does what

- **We build:** the story and rules, the teammates' personalities, the look of the call screen.
- **LiveKit handles:** the live call, turn-taking and interruptions.
- **Sarvam handles:** listening, thinking and speaking.

There is no database and no login. Every call starts fresh. The Sarvam key stays on the server and never reaches the browser.
