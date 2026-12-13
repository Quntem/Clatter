# Support Bot
A simple bot to create ticketed support channels in your Clatter workspace
## Hosting
this bot can only service one workspace at a time. To set it up, create the .env variables
```
BASE_URL=
WEBHOOK_SECRET=
APP_SECRET=
APP_ID=
```
You can get your App ID, App Secret, and Webhook Secret from the clatter developer portal. You can access the developer portal from the workspace menu (clicking the workspace name in the sidebar), or from the developer portal link in at the bottom of the apps page. base URL is the clatter URL. for most people, this will be `https://clatter.work`.
## Getting Started
just @mention the bot in the channel you want to set up support for. it will send you a direct message guiding you through setup
