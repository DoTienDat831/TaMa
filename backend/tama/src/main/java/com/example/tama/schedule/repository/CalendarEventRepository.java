package com.example.tama.schedule.repository;

import com.example.tama.entity.CalendarEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface CalendarEventRepository extends JpaRepository<CalendarEvent, UUID> {
    @Query("""
            select e from CalendarEvent e
            where e.workspace.id = :workspaceId
              and e.startAt <= :to
              and e.endAt >= :from
            order by e.startAt asc
            """)
    List<CalendarEvent> findOverlapping(
            @Param("workspaceId") UUID workspaceId,
            @Param("from") Instant from,
            @Param("to") Instant to
    );
}
