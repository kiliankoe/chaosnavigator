import { File, Paths } from "expo-file-system";
import type { FavoriteStorage } from "./favorites";

const file = () => new File(Paths.document, "favorites.json");
// An interrupted write would cost all favorites, so they are written here and
// then moved. iOS removes the old file first, which can leave only this one.
const newFile = () => new File(Paths.document, "favorites.new.json");

export const favoriteStorage: FavoriteStorage = {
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
