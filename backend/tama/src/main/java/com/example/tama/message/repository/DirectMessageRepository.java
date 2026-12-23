package com.example.tama.message.repository;

import com.example.tama.entity.DirectMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, UUID> {
    @Query("""
            select m from DirectMessage m
            where (m.sender.id = :userA and m.recipient.id = :userB)
               or (m.sender.id = :userB and m.recipient.id = :userA)
            order by m.createdAt asc
            """)
    List<DirectMessage> findConversation(@Param("userA") UUID userA, @Param("userB") UUID userB);

    @Query("""
            select m from DirectMessage m
            join fetch m.sender
            join fetch m.recipient
            where m.sender.id = :userId or m.recipient.id = :userId
            order by m.createdAt desc
            """)
    List<DirectMessage> findAllForUserWithPeers(@Param("userId") UUID userId);

    @Modifying
    @Query("""
            update DirectMessage m
            set m.readAt = :now
            where m.sender.id = :senderId
              and m.recipient.id = :recipientId
              and m.readAt is null
            """)
    int markConversationRead(
            @Param("senderId") UUID senderId,
            @Param("recipientId") UUID recipientId,
            @Param("now") Instant now
    );
}
