import { File, Paths } from "expo-file-system";
import type { Storage } from "./download";

/** The ETag on the first line, then the body. One file keeps the two in step. */
export function fileStorage(
  name: string,
): Storage & { remove(): Promise<void> } {
  return {
    async read() {
      const file = new File(Paths.document, name);
      if (!file.exists) return null;
      const content = await file.text();
      const lineEnd = content.indexOf("\n");
      return {
        etag: content.slice(0, lineEnd) || null,
        body: content.slice(lineEnd + 1),
      };
    },

    async write({ etag, body }) {
      // Writing takes long enough to be interrupted, which would cost the
      // version stored before. Moving is quick.
      const temporary = new File(Paths.cache, name);
      await temporary.write(`${etag ?? ""}\n${body}`);
      await temporary.move(new File(Paths.document, name), { overwrite: true });
    },

    async remove() {
      const file = new File(Paths.document, name);
      if (file.exists) await file.delete();
    },
  };
}
