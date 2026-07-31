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
const OUTPUT_DIR = path.join(ROOT, "output");

if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR);
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

registerCleanup(TEMP_DIR);

app.post("/transcript/stream", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "URL required" });

  const id = crypto.randomUUID();
  console.log(`\n===========================================`);
  console.log(`🚀 New request: ${url}`);
  console.log(`🆔 Job ID: ${id}`);
  console.log(`===========================================`);
  
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const chunks = await chunkAudio(url, id, TEMP_DIR);
    let fullTranscript = "";

    for (const chunk of chunks) {
      await runWhisperStreaming(chunk, (text) => {
        if (text) fullTranscript += text + " ";
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      });
    }

    const safeName = url.includes("v=") ? url.split("v=")[1].split("&")[0] : id;
    const outputFilePath = path.join(OUTPUT_DIR, `${safeName}.txt`);
    fs.writeFileSync(outputFilePath, fullTranscript.trim(), "utf8");
    console.log(`🎉 Full transcript saved to: ${outputFilePath}`);

    res.write(`event: done\ndata: done\n\n`);
    res.end();
  } catch (err) {
    console.error(`❌ [Error] Transcription process failed: ${err.message}`);
    res.write(`event: error\ndata: ${err.message}\n\n`);
    res.end();
  } finally {
    try {
      const files = fs.readdirSync(TEMP_DIR).filter(f => f.startsWith(id));
      for (const f of files) {
        fs.unlinkSync(path.join(TEMP_DIR, f));
      }
      console.log(`🧹 Cleaned up temporary files for ${id}\n`);
    } catch (cleanErr) {
      console.error(`⚠️ Failed to clean up temp files for ${id}:`, cleanErr.message);
    }
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});