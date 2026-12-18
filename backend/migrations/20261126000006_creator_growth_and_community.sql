-- Creator Portfolio, Growth (Academy, Challenges, Goals, Studio), and Community (Forum, Creator Shop)
-- Aligned with dynamisia-product-spec.md v2.0 Section 4.4 (CRT-01..CRT-33), Parts 8, 16, 17, 18, 19.

CREATE TABLE IF NOT EXISTS creator_portfolio_items (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  niche TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '9:16_video',
  duration_seconds INT NOT NULL DEFAULT 30 CHECK (duration_seconds > 0),
  visibility TEXT NOT NULL DEFAULT 'public_profile' CHECK (visibility IN ('public_profile','private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_creator_portfolio_creator ON creator_portfolio_items (creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS academy_tracks (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  lessons_count INT NOT NULL CHECK (lessons_count > 0),
  stars_reward INT NOT NULL CHECK (stars_reward >= 0),
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_academy_progress (
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  track_id UUID NOT NULL REFERENCES academy_tracks(id) ON DELETE CASCADE,
  completed_lessons INT NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (creator_id, track_id)
);

CREATE TABLE IF NOT EXISTS creator_challenges (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  brief_summary TEXT NOT NULL,
  niche TEXT NOT NULL,
  stars_reward INT NOT NULL CHECK (stars_reward >= 0),
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_challenge_entries (
  id UUID PRIMARY KEY,
  challenge_id UUID NOT NULL REFERENCES creator_challenges(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  submission_note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, creator_id)
);

CREATE TABLE IF NOT EXISTS creator_goals (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  metric_label TEXT NOT NULL,
  current_value INT NOT NULL DEFAULT 0,
  target_value INT NOT NULL CHECK (target_value > 0),
  deadline DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS studio_projects (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  hook_script TEXT NOT NULL DEFAULT '',
  pacing_notes TEXT NOT NULL DEFAULT '',
  dyna_feedback JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY,
  author_creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('hooks_and_scripts','lighting_and_audio','working_with_brands','general')),
  title TEXT NOT NULL,
  body_masked TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_community_posts_created ON community_posts (created_at DESC);

CREATE TABLE IF NOT EXISTS community_replies (
  id UUID PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  body_masked TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_community_replies_post ON community_replies (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS shop_products (
  id UUID PRIMARY KEY,
  seller_creator_id UUID NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('presets_and_luts','script_templates','production_guides','toolkits')),
  description_masked TEXT NOT NULL,
  price_minor BIGINT NOT NULL CHECK (price_minor >= 500),
  currency CHAR(3) NOT NULL DEFAULT 'EUR' CHECK (currency IN ('EUR','USD','GBP')),
  commission_bps INT NOT NULL DEFAULT 1500,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','unlisted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shop_purchases (
  id UUID PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES shop_products(id),
  buyer_creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  seller_creator_id UUID NOT NULL REFERENCES creator_profiles(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  commission_minor BIGINT NOT NULL CHECK (commission_minor >= 0),
  seller_net_minor BIGINT NOT NULL CHECK (seller_net_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'held_14d' CHECK (status IN ('held_14d','released','refunded')),
  hold_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (buyer_creator_id <> seller_creator_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      creator_portfolio_items, academy_tracks, creator_academy_progress,
      creator_challenges, creator_challenge_entries, creator_goals, studio_projects,
      community_posts, community_replies, shop_products, shop_purchases
    TO app;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      creator_portfolio_items, academy_tracks, creator_academy_progress,
      creator_challenges, creator_challenge_entries, creator_goals, studio_projects,
      community_posts, community_replies, shop_products, shop_purchases
    TO staff_admin;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      creator_portfolio_items, academy_tracks, creator_academy_progress,
      creator_challenges, creator_challenge_entries, creator_goals, studio_projects,
      community_posts, community_replies, shop_products, shop_purchases
    TO worker;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON
      creator_portfolio_items, academy_tracks, creator_academy_progress,
      creator_challenges, creator_challenge_entries, creator_goals, studio_projects,
      community_posts, community_replies, shop_products, shop_purchases
    TO readonly;
  END IF;
END $$;
