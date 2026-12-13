# AI Connector
A simple bot to create ticketed support channels in your Clatter workspace
## Hosting
this bot can only service one workspace at a time. To set it up, create the .env variables
```
BASE_URL=
WEBHOOK_SECRET=
APP_SECRET=
APP_ID=
GOOGLE_GENERATIVE_AI_API_KEY=
```
You can get your App ID, App Secret, and Webhook Secret from the clatter developer portal. You can access the developer portal from the workspace menu (clicking the workspace name in the sidebar), or from the developer portal link in at the bottom of the apps page. base URL is the clatter URL. for most people, this will be `https://clatter.work`. you can get the GOOGLE_GENERATIVE_AI_API_KEY from Google AI Studio. The model it uses is `gemma-4-26b-a4b-it`.
## Getting Started
Launch it from the apps menu. Send a DM to setup. you can then just @mention in in a channel, and it will reply. send !config to access the app settings.
