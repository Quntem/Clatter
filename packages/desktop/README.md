# Clatter Desktop

The desktop client is an Electron wrapper around the hosted Clatter web app at
`https://clatter.work/client`. Set `APP_URL` to use a different instance. You might need this for local development, or because you run a private internal Clatter server. For local
development, you can put it in `packages/desktop/.env` or in the process
environment. For an installed AppImage, put this in
`~/.config/Clatter/config.json`:

```json
{
  "appUrl": "https://your-clatter-instance.example",
  "ignoreCertificateErrors": false
}
```

The URL priority is launch-time `APP_URL`, the URL embedded at build time,
`config.json`, then `https://clatter.work/client`. For example, this embeds the local
development URL in the AppImage:

```bash
APP_URL=https://localhost:3000/client bun --filter desktop build:linux
```

If you are running a private Clatter server, you can use your organization's MDM to distribute the config to all devices, to make them all use the private server

## Run locally

From the repository root:

```bash
APP_URL=https://your-clatter-instance.example bun --filter desktop desktop
```

## Build installers

Run the build for the platform you want to package from the repository root:

```bash
bun --filter desktop build:linux
bun --filter desktop build:mac
bun --filter desktop build:win
```

Artifacts are written to `packages/desktop/dist`. `build:dir` creates an
unpackaged application directory for a quick packaging check. macOS and Windows
packages should be built on their respective operating systems; Linux packages
should be built on Linux.

## Ignore certificate errors

If your Clatter instance doesn't have a valid HTTPS certificate, such as a local
development server, set `ignoreCertificateErrors` to `true` in
`~/.config/Clatter/config.json`:

```json
{
  "appUrl": "https://localhost:3000/client",
  "ignoreCertificateErrors": true
}
```

The option defaults to `false`. You can also enable it with the
`IGNORE_CERT_ERRORS=true` environment variable. Setting that variable to
`false` disables the config option.
