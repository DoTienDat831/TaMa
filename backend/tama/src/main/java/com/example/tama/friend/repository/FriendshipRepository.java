package com.example.tama.friend.repository;

import com.example.tama.entity.Friendship;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FriendshipRepository extends JpaRepository<Friendship, UUID> {
    @Query("""
            select f from Friendship f
            join fetch f.requester
            join fetch f.addressee
            where (f.requester.id = :userA and f.addressee.id = :userB)
               or (f.requester.id = :userB and f.addressee.id = :userA)
            """)
    Optional<Friendship> findBetween(@Param("userA") UUID userA, @Param("userB") UUID userB);

    @Query("""
            select f from Friendship f
            join fetch f.requester
            join fetch f.addressee
            where f.requester.id = :userId or f.addressee.id = :userId
            order by f.updatedAt desc
            """)
    List<Friendship> findAllForUser(@Param("userId") UUID userId);
}
