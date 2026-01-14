import express from "express";
import cors from "cors";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3000;

// Absolute paths (VERY IMPORTANT on Windows)
const ROOT = process.cwd();
const TEMP_DIR = path.join(ROOT, "temp");
const WHISPER_DIR = path.join(ROOT, "Whisper", "Release");
const WHISPER_EXE = path.join(WHISPER_DIR, "whisper-cli.exe");

// Choose model: tiny.en (fast) or base.en (more accurate)
const MODEL_PATH = path.join(WHISPER_DIR, "ggml-tiny.en.bin");

// Ensure temp folder exists
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR);
}

app.post("/transcript", async (req, res) => {
  const { url } = req.body;

  if (!url) {
    return res.status(400).json({ error: "YouTube URL required" });
  }

  const id = crypto.randomUUID();
  const mp3Path = path.join(TEMP_DIR, `${id}.mp3`);
  const wavPath = path.join(TEMP_DIR, `${id}.wav`);
  const txtPath = path.join(TEMP_DIR, `${id}.txt`);

  try {
    console.log("⬇️ Downloading audio...");
    execSync(
      `yt-dlp -f bestaudio -x --audio-format mp3 -o "${mp3Path}" "${url}"`,
      { stdio: "inherit" }
    );

    if (!fs.existsSync(mp3Path)) throw new Error("MP3 download failed");

    console.log("🎵 Converting to WAV...");
    execSync(
      `ffmpeg -y -i "${mp3Path}" -ar 16000 -ac 1 -c:a pcm_s16le "${wavPath}"`,
      { stdio: "inherit" }
    );

    if (!fs.existsSync(wavPath)) throw new Error("WAV conversion failed");

    console.log("🧠 Running Whisper...");
    execSync(
      `cmd /c "${WHISPER_EXE}" -m "${MODEL_PATH}" -f "${wavPath}" -otxt -of "${txtPath}" -t 4`,
      { stdio: "inherit" }
    );

    if (!fs.existsSync(txtPath)) throw new Error("Whisper transcription failed");

    const transcript = fs.readFileSync(txtPath, "utf8").trim();

    res.json({
      success: true,
      transcript,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      error: err.message,
    });
  } finally {
    // Cleanup temp files
    [mp3Path, wavPath, txtPath].forEach((file) => {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
