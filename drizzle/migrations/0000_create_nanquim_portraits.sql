CREATE TABLE public.nanquim_portraits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_hash text NOT NULL,
  original_name text NOT NULL,
  original_path text NOT NULL,
  result_path text,
  status text NOT NULL DEFAULT 'processing',
  visual_summary text,
  tips jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX nanquim_portraits_owner_created_idx ON public.nanquim_portraits (owner_hash, created_at DESC);

GRANT ALL ON public.nanquim_portraits TO service_role;

ALTER TABLE public.nanquim_portraits ENABLE ROW LEVEL SECURITY;