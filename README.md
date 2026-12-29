# Congress Navigator

Another app for finding your way around Chaos Communication Congress. The idea is to combine the full schedule, your favorites from it, _and_ your angel shifts in one calendar. And of course include streams/recordings, c3nav and the guru phonebook. Let's see what's possible.

Runs on iOS and Android.

## Development

The nix flake provides everything except Xcode 27. Use direnv or the nix dev shell.

```sh
pnpm install
pnpm ios
pnpm start
pnpm lint
pnpm typecheck
```

## License

MIT
