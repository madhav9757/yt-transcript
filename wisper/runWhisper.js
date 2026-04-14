import path from "path";
import fs from "fs";
import { execStream } from "../utils/exec.js";

const ROOT = process.cwd();
const WHISPER_EXE = path.join(ROOT, "Whisper/Release/whisper-cli.exe");
const MODEL = path.join(ROOT, "Whisper/Release/ggml-tiny.en.bin");

export async function runWhisperStreaming(wavPath, onPartial) {
  const base = wavPath.replace(".wav", "");

  await execStream(
    WHISPER_EXE,
    [
      "-m", MODEL,
      "-f", wavPath,
      "-otxt",
      "-of", base,
      "-t", "6",
      "--no-timestamps"
    ]
  );

  const txtFile = `${base}.txt`;
  if (fs.existsSync(txtFile)) {
    const txt = fs.readFileSync(txtFile, "utf8");
    console.log(`[Transcription] ${path.basename(txtFile)}:`, txt.trim());
    onPartial(txt.trim());
    // Cleanup the text file immediately
    // fs.unlinkSync(txtFile);
  }
}

// Export as runWhisper for compatibility with whisperSocket.js
export const runWhisper = async (wavPath) => {
    let result = "";
    await runWhisperStreaming(wavPath, (text) => { result = text; });
    return result;
};