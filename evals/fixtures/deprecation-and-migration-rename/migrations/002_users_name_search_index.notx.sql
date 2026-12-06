CREATE INDEX CONCURRENTLY users_name_lower_idx ON users (lower(name) text_pattern_ops);
