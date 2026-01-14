import { spawn } from "child_process";

export function execStream(cmd, args, onData) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true });

    p.stdout.on("data", (d) => onData?.(d.toString()));
    // Log stderr to console for debugging but don't treat it as a fatal error 
    // because ffmpeg/yt-dlp often use stderr for progress logs.
    p.stderr.on("data", (d) => console.error(`[Process Log]: ${d}`));

    p.on("close", (code) => {
      code === 0 ? resolve() : reject(new Error(`Command ${cmd} failed with code ${code}`));
    });
  });
}