import path from "path";
import fs from "fs";
import { execStream } from "../utils/exec.js";

const ROOT = process.cwd();
const WHISPER_EXE = path.join(ROOT, "Whisper/Release/whisper-cli.exe");
const MODEL = path.join(ROOT, "Whisper/Release/ggml-tiny.en.bin");

export async function runWhisperStreaming(wavPath, onPartial) {
  const base = wavPath.replace(".wav", "");

  console.log(`🎙️ Transcribing chunk: ${path.basename(wavPath)}...`);

  try {
    await execStream(
      WHISPER_EXE,
      [
        "-m", MODEL,
        "-f", wavPath,
        "-otxt",
        "-of", base,
        "-t", "6",
        "--no-timestamps"
      ],
      { silent: true }
    );

    const txtFile = `${base}.txt`;
    if (fs.existsSync(txtFile)) {
      const txt = fs.readFileSync(txtFile, "utf8");
      const displayTxt = txt.length > 80 ? txt.substring(0, 77).replace(/\n/g, ' ') + "..." : txt.replace(/\n/g, ' ');
      if (displayTxt.trim()) console.log(`   📝 "${displayTxt.trim()}"`);
      onPartial(txt.trim());
      // fs.unlinkSync(txtFile); // Optional cleanup
    }
  } catch (err) {
    console.log(`   ⚠️ Skipped or failed to transcribe ${path.basename(wavPath)}`);
  }
}

// Export as runWhisper for compatibility with whisperSocket.js
export const runWhisper = async (wavPath) => {
    let result = "";
    await runWhisperStreaming(wavPath, (text) => { result = text; });
    return result;
};