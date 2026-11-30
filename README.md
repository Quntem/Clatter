<p align="center">
  <img src="https://github.com/Quntem/Clatter/blob/main/apps/web/public/home/icon/regular_64x64.png?raw=true" alt="The Clatter logo" />
</p>

<h1 align="center">Clatter</h1>

<p align="center"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fclatter.status.phare.io%2Fshield-badges%2Fstatus.json&style=flat)](https://clatter.status.phare.io" /></p>

Clatter is an open source communication platform, like Slack. Built initially for the High Seas YSWS program by Hack Club, we present the brand new system: Clatter *(but better)*!

## Getting Started
The easiest way to get started with Clatter is https://clatter.work/, our hosted service. All you need is a Quntem Account, which can be created easily. You can sign up for a Quntem Account [here](https://keystone.qplus.cloud/get-started/personal).

## Self Hosting (Advanced)
You can also self host clatter. Just `bun install`, configure the env variables in the .env file in the backend (`packages/backend`):

```
DATABASE_URL=
KEYSTONE_URL=
APP_ID=
APP_SECRET=
```

and in the frontend (`apps/web`):

```
NEXT_PUBLIC_APP_ID=
NEXT_PUBLIC_KEYSTONE_URL=
NEXT_PUBLIC_KEYSTONE_FRONTEND_URL=
```

then run `bun run dev` to start.

> Note: You need to serve the frontend through https, using something like Cloudflare Tunnels.