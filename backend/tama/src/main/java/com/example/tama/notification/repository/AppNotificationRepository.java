package com.example.tama.notification.repository;

import com.example.tama.entity.AppNotification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface AppNotificationRepository extends JpaRepository<AppNotification, UUID> {
    @EntityGraph(attributePaths = {"actor"})
    List<AppNotification> findTop50ByRecipientIdOrderByCreatedAtDesc(UUID recipientId);

    @Modifying
    @Query("""
            update AppNotification n
            set n.readAt = :now
            where n.id = :id
              and n.recipient.id = :recipientId
              and n.readAt is null
            """)
    int markRead(@Param("id") UUID id, @Param("recipientId") UUID recipientId, @Param("now") Instant now);

    @Modifying
    @Query("""
            update AppNotification n
            set n.readAt = :now
            where n.recipient.id = :recipientId
              and n.readAt is null
            """)
    int markAllRead(@Param("recipientId") UUID recipientId, @Param("now") Instant now);

    @Modifying
    @Query("""
            update AppNotification n
            set n.readAt = :now
            where n.recipient.id = :recipientId
              and n.referenceId = :referenceId
              and n.readAt is null
            """)
    int markByReferenceRead(
            @Param("recipientId") UUID recipientId,
            @Param("referenceId") UUID referenceId,
            @Param("now") Instant now
    );
}
