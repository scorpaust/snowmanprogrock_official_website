-- Cada ficheiro enviado. O id é o mesmo do endereço /objects/uploads/<id>.
CREATE TABLE media_files (
  id text PRIMARY KEY CHECK (id ~ '^[0-9a-f-]{36}$'),
  kind text NOT NULL CHECK (kind IN ('image', 'video', 'digital', 'avatar')),
  owner_type text NOT NULL CHECK (owner_type IN ('staff', 'customer', 'import')),
  owner_id text,
  mime text,
  size bigint NOT NULL CHECK (size > 0),
  parts integer NOT NULL CHECK (parts > 0),
  sha256 text CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  visibility text NOT NULL CHECK (visibility IN ('public', 'private')),
  status text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'ready')),
  created_at timestamp NOT NULL DEFAULT now(),
  completed_at timestamp
);
CREATE INDEX media_files_uploading_idx ON media_files (created_at) WHERE status = 'uploading';

CREATE TABLE media_parts (
  file_id text NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
  n integer NOT NULL CHECK (n >= 0),
  size integer NOT NULL CHECK (size > 0),
  sha256 text NOT NULL,
  PRIMARY KEY (file_id, n)
);
