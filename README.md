# 👾 Chaosnavigator

_Very WIP_

Another app for finding your way around chaos events, primarily Chaos Communication Congress. The idea is to combine the full schedule, your favorites from it, _and_ your angel shifts in one calendar. And of course include streams/recordings, c3nav and the guru phonebook. Its purpose is to give you your best possible chaos event experience, finding wonderful people, interesting small sessions, fantastic assemblies you would've otherwise missed and also giving you the best possible overview over the event fahrplan and session recordings. Leaving congress makes me immensely sad, this is my way of dealing with it after 40c3.

Ideally the app will cover other events as well, like Datenspuren, GPN, NooK and others, but that's _Zukunftsmusik_.

Runs on iOS, Android (soon™) and on the web (as a basic version). The app is built with React Native, honestly not my first choice, but it was chosen for two specific reasons. One being cross-platform support and the other being that this enables the possibility of quick bugfixes _during_ an event. Being able to react to changes at the venue is super helpful. Please tell me if any part of it doesn't feel like a native app, I consider that a bug.

## Screenshots

|                                                         Fahrplan                                                          |                                                           Map                                                            |
| :-----------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------: |
| <img src="./img/fahrplan.png" alt="screenshot of the fahrplan with visible angel shift and marked favorites" width="300"> | <img src="./img/c3nav.png" alt="screenshot of the built-in c3nav integration showing a map zoomed in to B4" width="300"> |

## Development

The nix flake provides everything except Xcode. Use direnv or the nix dev shell.

## AI Disclaimer

Several parts of this application have been developed using agentic dev tools. I realize this is a tough sell for many, so I want to be transparent about it up front. I am of the opinion that there's a big difference between "vibe coding" and using agentic tools, but still putting in the effort to build a polished application that fulfills a purpose to the best of its ability. Please be aware that this is still a passion project, built to enable its users to have a fantastic chaos event. I take pride in the software I make available for others, the development practices in this application don't change that, but it likely wouldn't have come to fruition in this form otherwise, one can only handle so many side projects.

I'm sorry if this prevents you from wanting to use the application, but I do understand. Thankfully, there's many alternatives around!

## License

MIT
