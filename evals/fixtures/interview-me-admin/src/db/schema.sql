CREATE TABLE users (
  id          BIGSERIAL PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  full_name   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id          BIGSERIAL PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,          -- shown to customers as ORD-123456
  user_id     BIGINT NOT NULL REFERENCES users (id),
  status      TEXT NOT NULL,                 -- placed, shipped, delivered, refunded
  total_cents INTEGER NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
