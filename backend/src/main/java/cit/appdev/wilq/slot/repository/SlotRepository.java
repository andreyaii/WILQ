package cit.appdev.wilq.slot.repository;

import cit.appdev.wilq.slot.entity.Slot;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SlotRepository extends JpaRepository<Slot, Long> {
    List<Slot> findByOpenTrueAndStartTimeAfterOrderByStartTimeAsc(LocalDateTime now);

    List<Slot> findByInstructor_IdOrderByStartTimeAsc(UUID id);

    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Slot s where s.id=:id")
    Optional<Slot> lockById(@Param("id") Long id);

    boolean existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(UUID id, LocalDateTime end,
            LocalDateTime start);
}
