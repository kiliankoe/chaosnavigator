import { File, Paths } from "expo-file-system";
import type { IdStorage } from "./stored-ids";

export function idStorage(name: string): IdStorage {
  const file = () => new File(Paths.document, `${name}.json`);
  // An interrupted write would cost all IDs, so they are written here and then
  // moved. iOS removes the old file first, which can leave only this one.
  const newFile = () => new File(Paths.document, `${name}.new.json`);

  return {
    read() {
      const stored = [file(), newFile()].find(({ exists }) => exists);
      return stored?.textSync() ?? null;
    },
    write(content) {
      const temporary = newFile();
      temporary.writeSync(content);
      temporary.moveSync(file(), { overwrite: true });
    },
  };
}
