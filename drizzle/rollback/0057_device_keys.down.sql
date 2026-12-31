-- Rolls back 0057_device_keys and 0058_device_keys_rls: drops the lookup function and the table (its policies and grants go with it). Mavis has to be connected again afterwards.
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
DROP FUNCTION IF EXISTS nexus_device_key_person(text);
DROP TABLE IF EXISTS device_keys;
