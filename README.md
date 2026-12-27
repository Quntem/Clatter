<p align="center">
  <img src="https://github.com/Quntem/Clatter/blob/main/apps/web/public/home/icon/regular_64x64.png?raw=true" alt="The Clatter logo" />
</p>

<h1 align="center">Clatter</h1>

<p align="center"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fclatter.status.phare.io%2Fshield-badges%2Fstatus.json&style=flat)](https://clatter.status.phare.io" /></p>

Clatter is an open source communication platform, like Slack. Built initially for the High Seas YSWS program by Hack Club, we present the brand new system: Clatter *(but better)*!

# Getting Started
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

# Development

Contributing to the development of Clatter is now better than ever! Here's some tricks and tips that will surely help you to contribute to the future of business communication.

## Test Accounts

> Only use for development, do not enable this in deployed environments.

This development exclusive feature allows you to create test accounts without the need to create additional Quntem accounts. You can access test accounts once you have followed the instructions, and then visible in the Auth page.

In the frontend `.env` (`apps/web`), you can enable Test Accounts by adding this line to your `.env`:

```
NEXT_PUBLIC_DEV_AUTH=true
```

Enabling the flag is also required in the `.env` (`packages/backend`) is also required to use Test Accounts. Add this line to your `.env`:

```
DEV_AUTH=true
```

## DB Migration

To perform and apply a database migration locally, you can use the following commands:

> Make sure to replace "your_migration_name" with your migration name!

```
cd packages/backend
bunx prisma migrate dev --name your_migration_name
bunx prisma generate
```

Restart your development build, then you should be good to go!

## Apply Pending DB Migrations

To perform pending database migrations, run the following commands:

```
cd packages/backend
bunx prisma migrate deploy
bunx prisma generate
```

## Desktop App

To use the desktop app with the development server, you can set the .env file for development

```
IGNORE_CERT_ERRORS=true
APP_URL="https://localhost:3000/client"
```

Or, on linux, you can set a config file to make the prebuilt desktop client connect to a different server

```
{
  "appUrl": "https://localhost:3000/client",
  "ignoreCertificateErrors": true
}
```

You need to place the file at `~/.config/Clatter/config.json`

## App API

Clatter has a powerful API for building your own apps. you can view the docs at https://clatter.work/docs. If you want some examples, there are 2 apps in this repo that can be inspected or used as a base for your own apps. You can get the app API key from the developer portal, accessible from the workspace dropdown menu

# Other

## Why Clatter Was Created

Clatter was originally created in January 2025 for the High Seas YSWS program by Hack Club as a successor to TeamSpace, an extremely simple chatting service. Since then, as we are displeased with our previous work, we have remade the entirity of Clatter. The backend, frontend, and framework are completely different. Most features have already been implemented in the new Clatter, and new features have been added.

## Project Demo

![The Clatter Client Channel Page, in Light Mode - Blue.](apps/web/public/home/ticker/screenshot_1.png)
![The Clatter Client Directory Page, in Light Mode - Blossom.](apps/web/public/home/ticker/screenshot_2.png)
![The Clatter Client Document Editor Page, in Light Mode - Quntem.](apps/web/public/home/ticker/screenshot_3.png)
