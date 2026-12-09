BEGIN;
CREATE TABLE IF NOT EXISTS public.knowledge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('售前','售后')),
  question text NOT NULL CHECK (length(question) BETWEEN 1 AND 300),
  answer text NOT NULL CHECK (length(answer) BETWEEN 1 AND 30000),
  keywords text NOT NULL DEFAULT '' CHECK (length(keywords) <= 1000),
  search_text text GENERATED ALWAYS AS (question || ' ' || answer || ' ' || keywords) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_articles_category_idx ON public.knowledge_articles(category, updated_at DESC);
CREATE TABLE IF NOT EXISTS public.knowledge_media (
  id uuid PRIMARY KEY,
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK(length(name) BETWEEN 1 AND 255),
  mime text NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm')),
  size integer NOT NULL CHECK(size BETWEEN 1 AND 52428800),
  ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_media_article_idx ON public.knowledge_media(article_id);
CREATE TABLE IF NOT EXISTS public.knowledge_media_chunks (
  media_id uuid NOT NULL REFERENCES public.knowledge_media(id) ON DELETE CASCADE,
  part integer NOT NULL CHECK(part BETWEEN 0 AND 133),
  content text NOT NULL CHECK(length(content) BETWEEN 4 AND 524288),
  PRIMARY KEY(media_id, part)
);
ALTER TABLE public.knowledge_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_media_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.knowledge_articles, public.knowledge_media, public.knowledge_media_chunks FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_articles, public.knowledge_media, public.knowledge_media_chunks TO service_role;
 END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
