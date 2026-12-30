import { createRequestLimiter } from "./request-limiter";
import { fileStorage } from "./storage";

/** Every download of the app goes through this one. */
export const limiter = createRequestLimiter(
  fileStorage("requests.txt"),
  Date.now,
);
