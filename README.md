# Antigravity usage for OpenChamber

An OpenChamber usage provider that shows Antigravity's rate limits on the
Usage page, in the header and in Work Status, next to the built-in providers.

It reads the same numbers as `agy -p "/usage"` by running the installed
Antigravity CLI in print mode and parsing its JSON answer. It does not use the
Google OAuth token, read any credential store, or call a Google API itself:
the CLI authenticates its own session, and this extension only parses its
output.

![Antigravity usage card](docs/screenshot.png)

## Requirements

- OpenChamber 2.8.0 or newer
- The Antigravity CLI (`agy`, or `agy.exe` on Windows), signed in at least once

The service finds the CLI in this order:

- `AGY_BIN` when running the service yourself
- `PATH`
- the usual install folders:
  - macOS/Linux: `~/.local/bin/agy`, `~/bin/agy`, `/opt/homebrew/bin/agy`,
    `/usr/local/bin/agy`, `/opt/Antigravity/bin/agy`, `/usr/bin/agy`
  - Windows: `%LOCALAPPDATA%\Programs\Antigravity\bin\agy.exe`,
    `%USERPROFILE%\.local\bin\agy.exe`

OpenChamber passes `PATH`, `HOME`/`USERPROFILE` and `LOCALAPPDATA` to the
service, so the standard install works without extra configuration. On
Windows the CLI is started hidden; an `agy.cmd`/`agy.bat` shim is supported
through `cmd.exe`.

If OpenChamber runs in WSL, install the Linux `agy` there and use that.

## Install

1. In OpenChamber open **Settings → Extensions → Add extension** and enter:

   ```text
   https://github.com/mastondzn/openchamber-antigravity-usage.git
   ```

2. Approve the local service (`exec agy`).
3. Open **Settings → Usage** and select **Antigravity** in the provider list.

The Git install is copied into OpenChamber's data folder. When a new version
is pushed, OpenChamber offers the update in **Settings → Extensions**.

The card reports four windows: `Gemini 1w`, `Gemini 5h`, `Claude and GPT 1w`
and `Claude and GPT 5h`. The Usage page refreshes every three minutes while
it is open, and the service stops after ten minutes without a call.

## How it works

`service/main.js` is a small loopback HTTP server with no dependencies. On
each `usage.read` it runs:

```sh
agy -p "/usage" --output-format json --print-timeout 30s
```

and maps `command.data.groups[].buckets[]` to OpenChamber's usage window
shape: `remaining_fraction` becomes `usedPercent`, `reset_time` becomes
`resetAt`, and the `1970-01-01T00:00:00Z` sentinel becomes no reset. It never
reads `~/.local/share/opencode/antigravity-accounts.json`, OpenCode's
`auth.json`, or the CLI's own token files.

Each refresh is a CLI invocation, not a model turn: `agy` handles `/usage`
locally (`num_turns: 0`, no tokens), usually in about three seconds.

## Development

The service is plain JavaScript for the Node runtime OpenChamber provides.
Run it on its own with:

```sh
OPENCHAMBER_SERVICE_PORT=4571 OPENCHAMBER_SERVICE_TOKEN=test node service/main.js
```

then POST a `usage.read` to `http://127.0.0.1:4571/quota` with
`Authorization: Bearer test`.

Run the resolver tests with:

```sh
npm test
```
