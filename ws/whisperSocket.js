import crypto from "crypto";
import path from "path";
import fs from "fs";

import { chunkAudio } from "../whisper/chunkAudio.js";
import { runWhisper } from "../whisper/runWhisper.js";

const ROOT = process.cwd();
const TEMP_DIR = path.join(ROOT, "temp");
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR);

export function handleWhisperSocket(ws) {
  let cancelled = false;

  ws.on("message", async (raw) => {
    const msg = JSON.parse(raw.toString());

    if (msg.type === "cancel") {
      cancelled = true;
      ws.send(JSON.stringify({ type: "cancelled" }));
      return;
    }

    if (msg.type !== "start") return;

    const { url } = msg;
    const id = crypto.randomUUID();

    try {
      ws.send(JSON.stringify({ type: "status", message: "Downloading audio" }));

      const chunks = await chunkAudio(url, id, TEMP_DIR);

      for (let i = 0; i < chunks.length; i++) {
        if (cancelled) break;

        ws.send(JSON.stringify({
          type: "progress",
          chunk: i + 1,
          total: chunks.length
        }));

        const text = await runWhisper(chunks[i]);
        ws.send(JSON.stringify({
          type: "partial",
          text
        }));
      }

      ws.send(JSON.stringify({ type: "done" }));
    } catch (err) {
      ws.send(JSON.stringify({
        type: "error",
        error: err.message
      }));
    }
  });
}
