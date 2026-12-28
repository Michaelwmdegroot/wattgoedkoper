-- Additive, review-only observations. They are never automatically catalog listings.
CREATE TABLE IF NOT EXISTS wi_observation (
 id VARCHAR(96) PRIMARY KEY,
 source_id VARCHAR(96) NOT NULL,
 external_id VARCHAR(160) NOT NULL,
 title VARCHAR(240) NOT NULL,
 amount_minor BIGINT NULL,
 sale_minor BIGINT NULL,
 currency CHAR(3) NOT NULL,
 tax_basis VARCHAR(32) NOT NULL,
 scope_type VARCHAR(32) NOT NULL,
 availability VARCHAR(32) NOT NULL,
 observed_at VARCHAR(32) NOT NULL,
 payload_json TEXT NOT NULL,
 FOREIGN KEY(source_id) REFERENCES wi_source(id),
 CHECK(amount_minor IS NULL OR amount_minor > 0),
 CHECK(sale_minor IS NULL OR sale_minor > 0)
);
-- An identity belongs to one data domain. Synthetic identities cannot enter market releases.
CREATE TABLE IF NOT EXISTS wi_identity_domain (
 configuration_id VARCHAR(96) PRIMARY KEY,
 data_mode VARCHAR(32) NOT NULL CHECK(data_mode IN ('synthetic','market')),
 FOREIGN KEY(configuration_id) REFERENCES wi_configuration(id)
);
