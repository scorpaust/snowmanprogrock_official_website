-- O painel usava outros nomes. Fica um só conjunto: recebido, pendente, resolvido.
UPDATE contacts SET status = CASE status
  WHEN 'new' THEN 'received'
  WHEN 'read' THEN 'pending'
  WHEN 'replied' THEN 'pending'
  WHEN 'closed' THEN 'resolved'
  ELSE status END;
ALTER TABLE contacts ADD CONSTRAINT contacts_status_check CHECK (status IN ('received', 'pending', 'resolved'));
CREATE INDEX comments_content_idx ON comments (content_type, content_id) WHERE is_approved = 1;
