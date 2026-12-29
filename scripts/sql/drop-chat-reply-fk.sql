DO $$
BEGIN
  IF to_regclass('public."ChatMessage"') IS NOT NULL THEN
    ALTER TABLE public."ChatMessage" DROP CONSTRAINT IF EXISTS "ChatMessage_replyToId_fkey";
  END IF;
END $$;
