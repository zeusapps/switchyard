// A stand-in for Claude Code and Codex in the browser tests. It is started by the launchers that fake-clients.ts writes, never by the shipped app
// on its own: the tests put the launchers first on the backend's PATH, so the backend finds these and never a real client. What it does is
// read from control.json in the folder named by FAKE_CLIENT_DIR, so a test can sign a client out, make it slow or make it fail.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [name, ...args] = process.argv.slice(2);
const dir = process.env.FAKE_CLIENT_DIR;
const control = JSON.parse(readFileSync(join(dir, "control.json"), "utf8"));
const mine = control[name] ?? {};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function readInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

if (args.includes("--version")) {
  console.log(`${name} 9.9.9 (fake)`);
} else if (name === "claude" && args[0] === "auth") {
  console.log(JSON.stringify({ loggedIn: mine.signedIn !== false }));
} else if (name === "codex" && args[0] === "login") {
  process.exit(mine.signedIn === false ? 1 : 0);
} else {
  // A draft. The input is kept for the tests; it holds the prompt and the staged diff of a scratch repository.
  const input = await readInput();
  writeFileSync(join(dir, `input-${name}.txt`), input);
  writeFileSync(join(dir, `arguments-${name}.txt`), args.join("\n"));
  await wait(mine.delayMs ?? 0);
  if (mine.fail || mine.signedIn === false) {
    console.error("fake failure with secret account details");
    process.exit(1);
  }
  const answer = mine.answer ?? "Add a greeting\n\nSay hello to the user.";
  if (name === "claude") {
    console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, num_turns: mine.toolUse ? 3 : 1, result: answer }));
  } else {
    writeFileSync("last-message.txt", answer);
    console.log(JSON.stringify({ type: "thread.started", thread_id: "fake" }));
    console.log(JSON.stringify({ type: "item.completed", item: { id: "1", type: mine.toolUse ? "command_execution" : "agent_message", text: answer } }));
    console.log(JSON.stringify({ type: "turn.completed", usage: {} }));
  }
}
