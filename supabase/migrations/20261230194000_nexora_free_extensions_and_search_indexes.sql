-- Enable free search & scheduling extensions
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Sub-millisecond GIN trigram indexes for ILIKE search on Free tier
CREATE INDEX IF NOT EXISTS nexora_campaigns_title_trgm_idx
  ON public.nexora_campaigns USING gin (title extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS nexora_profiles_username_trgm_idx
  ON public.nexora_profiles USING gin (username extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS nexora_profiles_display_name_trgm_idx
  ON public.nexora_profiles USING gin (display_name extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS nexora_messages_body_trgm_idx
  ON public.nexora_messages USING gin (body extensions.gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- Daily automated cleanup job to keep Free-tier Postgres fast & lean (500MB limit)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'nexora_daily_cleanup';

    PERFORM cron.schedule(
      'nexora_daily_cleanup',
      '0 3 * * *',
      $job$
        DELETE FROM public.nexora_ad_events
        WHERE created_at < now() - interval '90 days';
        DELETE FROM public.nexora_game_invites
        WHERE created_at < now() - interval '24 hours';
      $job$
    );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
