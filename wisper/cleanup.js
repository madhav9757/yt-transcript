import fs from "fs";
import path from "path";

export function registerCleanup(TEMP_DIR) {
  const clean = () => {
    if (!fs.existsSync(TEMP_DIR)) return;
    fs.readdirSync(TEMP_DIR).forEach(f => {
      fs.unlinkSync(path.join(TEMP_DIR, f));
    });
  };

  process.on("exit", clean);
  process.on("SIGINT", () => process.exit());
  process.on("SIGTERM", () => process.exit());
  process.on("uncaughtException", () => process.exit());
}
