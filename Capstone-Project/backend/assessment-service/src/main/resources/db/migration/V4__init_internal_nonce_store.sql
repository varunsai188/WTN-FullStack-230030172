CREATE TABLE IF NOT EXISTS internal_service_nonces (
    service_name VARCHAR(64) NOT NULL,
    nonce VARCHAR(128) NOT NULL,
    expires_at TIMESTAMP(3) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_internal_service_nonces PRIMARY KEY (service_name, nonce)
);

CREATE INDEX idx_internal_nonces_expires ON internal_service_nonces (expires_at);
