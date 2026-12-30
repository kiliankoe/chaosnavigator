export const C3NAV_OPTIONS = {
  // c3nav's own key for guests.
  headers: {
    "X-API-Key": "anonymous",
    // Like the app. c3nav would answer in the language of the phone.
    "Accept-Language": "en",
  },
  // Asking for the version sets a cookie that would change what the tiles show
  // for a minute.
  credentials: "omit",
  timeoutMs: 30_000,
} as const;
