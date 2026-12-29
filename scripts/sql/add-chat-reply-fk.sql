DO $$
BEGIN
  IF to_regclass('public."ChatMessage"') IS NULL THEN
    RETURN;
  END IF;
  ALTER TABLE public."ChatMessage"
    ADD CONSTRAINT "ChatMessage_replyToId_fkey"
    FOREIGN KEY ("replyToId") REFERENCES public."ChatMessage"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
