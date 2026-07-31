import { execStream } from "../utils/exec.js";
import path from "path";
import fs from "fs";

export async function chunkAudio(url, id, TEMP_DIR) {
  const mp3 = path.join(TEMP_DIR, `${id}.mp3`);
  const wav = path.join(TEMP_DIR, `${id}.wav`);
  const chunkPattern = path.join(TEMP_DIR, `${id}_%03d.wav`);

  console.log(`\n📥 [1/3] Downloading YouTube audio...`);
  await execStream("yt-dlp", ["-f", "bestaudio/best", "--extractor-args", "youtube:player_client=android", "-x", "--audio-format", "mp3", "-o", mp3, url]);
  
  console.log(`🔄 [2/3] Converting audio format...`);
  await execStream("ffmpeg", ["-y", "-i", mp3, "-ar", "16000", "-ac", "1", wav]);
  
  console.log(`✂️ [3/3] Chunking into segments...`);
  await execStream("ffmpeg", ["-y", "-i", wav, "-f", "segment", "-segment_time", "30", chunkPattern]);

  const chunks = fs
    .readdirSync(TEMP_DIR)
    .filter(f => f.startsWith(id + "_") && f.endsWith(".wav"))
    .map(f => path.join(TEMP_DIR, f));
    
  console.log(`✅ Prepared ${chunks.length} audio chunks for transcription.\n`);
  return chunks;
}
