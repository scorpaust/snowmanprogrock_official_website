-- O código conta que este total existe sempre; a base antiga deixava-o vazio.
UPDATE user_profiles SET total_comments = 0 WHERE total_comments IS NULL;
ALTER TABLE user_profiles ALTER COLUMN total_comments SET DEFAULT 0;
ALTER TABLE user_profiles ALTER COLUMN total_comments SET NOT NULL;

-- Esta ligação estava no código, mas faltava na base.
ALTER TABLE comments ADD CONSTRAINT comments_user_profile_id_fkey
  FOREIGN KEY (user_profile_id) REFERENCES user_profiles(id) ON DELETE SET NULL;
