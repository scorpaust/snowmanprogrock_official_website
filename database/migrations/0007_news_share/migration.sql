-- Textos de partilha nas redes sociais, por idioma e rede, e a foto escolhida para a partilha.
ALTER TABLE news ADD COLUMN share_copy jsonb;
ALTER TABLE news ADD COLUMN share_copy_updated_at timestamp;
ALTER TABLE news ADD COLUMN share_image text;
