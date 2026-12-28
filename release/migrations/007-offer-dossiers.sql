-- Additive MariaDB migration. Apply only after backup and explicit owner approval.
CREATE TABLE IF NOT EXISTS offer_dossiers (
 id VARCHAR(32) NOT NULL PRIMARY KEY, owner_hash CHAR(64) NOT NULL,
 revision CHAR(8) NOT NULL, payload LONGTEXT NOT NULL, state VARCHAR(20) NOT NULL,
 consent_at CHAR(20) NOT NULL, withdrawn_at CHAR(20) NULL,
 CONSTRAINT fk_offer_lead FOREIGN KEY(id) REFERENCES leads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS offer_revisions (
 dossier_id VARCHAR(32) NOT NULL, revision CHAR(8) NOT NULL, payload LONGTEXT NOT NULL, created_at CHAR(20) NOT NULL,
 PRIMARY KEY(dossier_id,revision), CONSTRAINT fk_offer_revision FOREIGN KEY(dossier_id) REFERENCES offer_dossiers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS offer_history (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, dossier_id VARCHAR(32) NOT NULL,
 state VARCHAR(30) NOT NULL, actor VARCHAR(20) NOT NULL, at CHAR(20) NOT NULL,
 CONSTRAINT fk_offer_history FOREIGN KEY(dossier_id) REFERENCES offer_dossiers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
