import { spawn } from "child_process";

export function execStream(cmd, args, onData) {
  return new Promise((resolve, reject) => {
    console.log(`[Info] Running process: ${cmd}`);
    const p = spawn(cmd, args, { windowsHide: true });
    let errorLog = "";

    p.stdout.on("data", (d) => onData?.(d.toString()));
    p.stderr.on("data", (d) => { errorLog += d.toString(); });

    p.on("close", (code) => {
      if (code === 0) {
        console.log(`[Info] Process completed: ${cmd}`);
        resolve();
      } else {
        console.error(`[Error] Command ${cmd} failed:\n${errorLog}`);
        reject(new Error(`Command ${cmd} failed with code ${code}`));
      }
    });
  });
}