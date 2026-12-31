-- Option A: Zero-break Firebase UID mapping column alongside legacy UUID primary keys.
ALTER TABLE public.nexora_profiles
  ADD COLUMN IF NOT EXISTS firebase_uid text;

ALTER TABLE public.nexora_profiles
  DROP CONSTRAINT IF EXISTS nexora_profiles_firebase_uid_len_chk;

ALTER TABLE public.nexora_profiles
  ADD CONSTRAINT nexora_profiles_firebase_uid_len_chk
  CHECK (firebase_uid IS NULL OR (char_length(firebase_uid) >= 1 AND char_length(firebase_uid) <= 128));

CREATE UNIQUE INDEX IF NOT EXISTS nexora_profiles_firebase_uid_key
  ON public.nexora_profiles (firebase_uid)
  WHERE firebase_uid IS NOT NULL;
