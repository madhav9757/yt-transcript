import { spawn } from "child_process";
import path from "path";

export function execStream(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let errorLog = "";

    p.stdout.on("data", (d) => {
      if (options.onData) options.onData(d.toString());
    });
    p.stderr.on("data", (d) => { errorLog += d.toString(); });

    p.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        // Keep the error clean by picking out non-help lines
        const cleanErr = errorLog.split("\n")
          .filter(line => !line.trim().startsWith("usage:") && !line.trim().startsWith("options:"))
          .slice(-10)
          .join("\n").trim();
        
        if (!options.silent) {
          console.error(`\n❌ [Error] ${path.basename(cmd)} failed.\nDetails: ${cleanErr || "No output"}`);
        }
        reject(new Error(`Command ${path.basename(cmd)} failed with code ${code}`));
      }
    });
  });
}