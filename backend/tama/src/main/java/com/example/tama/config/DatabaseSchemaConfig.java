package com.example.tama.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class DatabaseSchemaConfig {
    private static final Logger log = LoggerFactory.getLogger(DatabaseSchemaConfig.class);

    @Bean
    public ApplicationRunner updateDatabaseSchemaCompatibility(JdbcTemplate jdbcTemplate) {
        return args -> {
            try {
                jdbcTemplate.execute("ALTER TABLE IF EXISTS notifications DROP CONSTRAINT IF EXISTS notifications_type_check");
            } catch (Exception ex) {
                log.debug("Skipped dropping notifications_type_check constraint: {}", ex.getMessage());
            }
            try {
                jdbcTemplate.execute("ALTER TABLE IF EXISTS users ALTER COLUMN avatar_url TYPE TEXT");
            } catch (Exception ex) {
                log.debug("Skipped altering users.avatar_url column: {}", ex.getMessage());
            }
            try {
                jdbcTemplate.execute("UPDATE project_members SET role = 'STAFF' WHERE role = 'MEMBER'");
            } catch (Exception ex) {
                log.debug("Skipped migrating project_members roles: {}", ex.getMessage());
            }
        };
    }
}
