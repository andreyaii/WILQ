package cit.appdev.wilq.repository;
import cit.appdev.wilq.entity.*;
import java.util.*;
import java.time.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
@Repository
public interface SlotRepository extends JpaRepository<Slot,Long> {
    List<Slot> findByOpenTrueAndStartTimeAfterOrderByStartTimeAsc(LocalDateTime now);
    List<Slot> findByInstructor_IdOrderByStartTimeAsc(UUID id);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Slot s where s.id=:id")
    Optional<Slot> lockById(@Param("id") Long id);
    boolean existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(UUID id, LocalDateTime end, LocalDateTime start);
}
