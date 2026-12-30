import { File, Paths } from "expo-file-system";
import type { ScheduleStorage } from "./refresh";

// The ETag on the first line, then the body. One file keeps the two in step.
const path = [Paths.document, "schedule.txt"] as const;

export const fileStorage: ScheduleStorage = {
  async read() {
    const file = new File(...path);
    if (!file.exists) return null;
    const content = await file.text();
    const lineEnd = content.indexOf("\n");
    return {
      etag: content.slice(0, lineEnd) || null,
      body: content.slice(lineEnd + 1),
    };
  },

  async write({ etag, body }) {
    // Writing takes long enough to be interrupted, which would cost the version
    // stored before. Moving is quick.
    const temporary = new File(Paths.cache, "schedule.txt");
    await temporary.write(`${etag ?? ""}\n${body}`);
    await temporary.move(new File(...path), { overwrite: true });
  },
};
