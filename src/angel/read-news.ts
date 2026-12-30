import { useSyncExternalStore } from "react";
import { idStorage } from "@/stored-ids/storage";
import { createStoredIds } from "@/stored-ids/stored-ids";
import type { News } from "./news";

// Outlasts a disconnect, so that a new key does not make all news unread.
const read = createStoredIds(idStorage("read-news"));

// An update makes news unread again, since it may move a meeting.
const versionOf = ({ id, updated }: News) => `${id} ${updated}`;

export function markAsRead(news: News[]) {
  read.add(news.map(versionOf));
}

/** The news that were not opened since their last update. */
export function useUnread(news: News[]): News[] {
  const ids = useSyncExternalStore(read.subscribe, read.current);
  return news.filter((item) => !ids.has(versionOf(item)));
}
