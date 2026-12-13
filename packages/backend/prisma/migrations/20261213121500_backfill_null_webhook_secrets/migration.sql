UPDATE "App"
SET "webhookSecret" = gen_random_uuid()::text
WHERE "webhookSecret" IS NULL;
