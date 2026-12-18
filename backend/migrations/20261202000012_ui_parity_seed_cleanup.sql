-- Migration 000012: UI parity seed cleanup (corrections_v2 / D-61 / D-66 / D-67)
-- 1. Preserve accented Portuguese name "Inês" for the demo creator account
UPDATE users
SET first_name = 'Inês',
    display_name = 'Inês Martins'
WHERE LOWER(email) = 'ines@example.com';

UPDATE creator_profiles
SET short_name = 'Inês M.',
    legal_first_name = 'Inês'
WHERE user_id IN (SELECT id FROM users WHERE LOWER(email) = 'ines@example.com');

-- 2. Remove stray test community post ("xgxfc") if present
DELETE FROM community_replies
WHERE post_id IN (
    SELECT id FROM community_posts
    WHERE LOWER(title) LIKE '%xgxfc%' OR LOWER(body_masked) LIKE '%xgxfc%'
);

DELETE FROM community_posts
WHERE LOWER(title) LIKE '%xgxfc%' OR LOWER(body_masked) LIKE '%xgxfc%';

-- 3. Remove fake seeded €16.15 Shop purchase preview so Wallet shows zero fake numbers (D-61, D-67)
DELETE FROM shop_purchases
WHERE amount_minor = 1900
  AND seller_net_minor = 1615
  AND status = 'held_14d'
  AND seller_creator_id IN (
      SELECT cp.id
      FROM creator_profiles cp
      JOIN users u ON u.id = cp.user_id
      WHERE LOWER(u.email) = 'ines@example.com'
  );

-- 4. Align challenge rewards to +10 Dyna Stars per test.dynamisia.com / D-67
UPDATE creator_challenges
SET stars_reward = 10
WHERE stars_reward IN (50, 60);
