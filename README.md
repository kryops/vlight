# vLight

Simple web-based DMX lights controller.

![](./assets/photo.jpeg)

> This project has been used for real events, but it's not battle-tested yet, especially after the last round of AI-assisted additions. **Use at your own risk**.
>
> Feel free to fork and experiment - PRs welcome (though I might choose to reimplement them with my own AI).
>
> Check out the [TODO list](./TODO.md) for the roadmap of planned features.
>
> 🎵 Also check out this project's companion app [remote-mixer](https://github.com/kryops/remote-mixer) for remote-controlling sound mixers.

## Features

- 📱 Responsive and mobile-friendly
- 🚀 Lightweight and performant
- 🕸️ Connect multiple clients
- 🌓 Light and dark mode
- 📄 Configurable Dynamic Pages

Controls

- 🎚 DMX Channels
- 💡 Fixtures
- ꙮ Fixture Groups
- 🖼 Memories
- 🎞 Live Chases
- 🏃 Movement
- 🖲️ Programmable Buttons
- 🎬 Timed Sequences
- 🗺 Map Overview
- ✨ Universe Overview
- 🌎 Global Master / Blackout / Speed / Pause

Inputs

- 🖱 Mouse
- 📱 Touch
- ⌨️ Keyboard (partial)
- 🕹 Physical input devices

Supported DMX Interfaces

- ArtNet
- USB for [FX5](https://fx5.de/) and [Digital Enlightenment](http://www.digital-enlightenment.de/)
- [Custom Binary protocol via TCP/UDP](./backend/src/devices/vlight/README.md)

## Getting Started

### Using a Docker container

You can build and run this project through Docker (in a Linux container):

```
> ./docker-build.sh
> ./docker-run.sh
```

### Normal installation

Software needed:

- [Node.js](https://nodejs.org/en/)
- [Yarn](https://yarnpkg.com/lang/en/)

Build tools for native Node.js addons are also needed depending on your platform.

Install and setup:

```shellscript
> yarn
```

Start:

```shellscript
> yarn start
```

#### Windows Notes

The automatic installation of the Visual Studio Build tools does not include all features that are necessary to compile this project's addons. Find them under "Control Panel > Software / Apps & Features" and change the installation to contain the following features:

- Visual C++ ATL for x86 and x64

### Configuration

The base configuration is contained in the `config/vlight-config.js` file. It should offer documentation and auto-completion through TypeScript - otherwise, check out the [source](./backend/src/services/config.ts).

To switch projects, change the `project` setting. If you want to clone an existing project, just copy its folder inside the `config` directory.

The rest of the configuration is available in the UI:

- Fixture types are persisted globally
- All other entities and settings are persisted on a per-project basis

The `config` directory belongs to you: it is not changed upstream (except for the initial `vlight-config.js`), so you can check in your projects and their `state.js` without running into merge conflicts. To use another directory, set the `VLIGHT_CONFIG_DIR` environment variable.

## Development

Start in development mode with hot reloading:

```shellscript
> yarn dev
```

In development mode, the configuration and projects in `config-dev` are used instead of `config` (unless `VLIGHT_CONFIG_DIR` is set).

### E2E Tests

The Playwright tests in [`e2e`](./e2e) start a read-only server per test, using the config and seed project in `e2e/config`.

```shellscript
> yarn workspace @vlight/e2e install-browsers  # once
> yarn e2e      # build + run
> yarn e2e:run  # run against the existing build
```

### Protocols

[vLight Client Protocol via REST/WebSocket](./backend/src/services/api/README.md)

[vLight Binary Protocol via TCP/UDP](./backend/src/devices/vlight/README.md)
