
package cit.appdev.wilq.repository.slot;

import cit.appdev.wilq.entity.slot.Slot;
import jakarta.persistence.LockModeType;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SlotRepository
        extends JpaRepository<Slot, Long> {

    @Query("""
            select s from Slot s
            join fetch s.instructor
            where s.open = true
              and s.startTime > :now
              and not exists (
                select 1 from Booking b
                where b.slot = s and b.reservesSlot = true
              )
            order by s.startTime asc
            """)
    List<Slot> findAvailableSlots(@Param("now") LocalDateTime now);

    // Find an instructor's slots, earliest first
    @EntityGraph(attributePaths = { "instructor" })
    List<Slot> findByInstructor_IdOrderByStartTimeAsc(
            UUID id);

    // Find an instructor's slots matching the given start times
    List<Slot> findByInstructor_IdAndStartTimeIn(UUID id, Collection<LocalDateTime> startTimes);

    // Lock a slot while it is being modified to prevent concurrent updates
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Slot s where s.id=:id")
    Optional<Slot> lockById(@Param("id") Long id);

    // Check whether an instructor has a slot overlapping the given time range
    boolean existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(
            UUID id,
            LocalDateTime end,
            LocalDateTime start);
}
