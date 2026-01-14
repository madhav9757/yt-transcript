import express from "express";
import cors from "cors";
import crypto from "crypto";
import path from "path";
import fs from "fs";

// Fixed path typos
import { runWhisperStreaming } from "./wisper/runWhisper.js";
import { chunkAudio } from "./wisper/chunkAudio.js";
import { registerCleanup } from "./wisper/cleanup.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3000;
const ROOT = process.cwd();
const TEMP_DIR = path.join(ROOT, "temp");

if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR);

registerCleanup(TEMP_DIR);

app.post("/transcript/stream", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "URL required" });

  const id = crypto.randomUUID();
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const chunks = await chunkAudio(url, id, TEMP_DIR);

    for (const chunk of chunks) {
      await runWhisperStreaming(chunk, (text) => {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      });
    }

    res.write(`event: done\ndata: done\n\n`);
    res.end();
  } catch (err) {
    console.error(err);
    res.write(`event: error\ndata: ${err.message}\n\n`);
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});