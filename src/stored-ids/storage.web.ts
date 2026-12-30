import type { IdStorage } from "./stored-ids";

export function idStorage(name: string): IdStorage {
  return {
    read: () => localStorage.getItem(name),
    write: (content) => localStorage.setItem(name, content),
    subscribe: (listener) =>
      window.addEventListener("storage", ({ key }) => {
        // Null when everything was cleared.
        if (key === name || key === null) listener();
      }),
  };
}
