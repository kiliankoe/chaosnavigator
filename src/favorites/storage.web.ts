import type { FavoriteStorage } from "./favorites";

const KEY = "favorites";

export const favoriteStorage: FavoriteStorage = {
  read: () => localStorage.getItem(KEY),
  write: (content) => localStorage.setItem(KEY, content),
  subscribe: (listener) =>
    window.addEventListener("storage", ({ key }) => {
      // Null when everything was cleared.
      if (key === KEY || key === null) listener();
    }),
};
