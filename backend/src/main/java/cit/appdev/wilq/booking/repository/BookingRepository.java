package cit.appdev.wilq.booking.repository;
import cit.appdev.wilq.booking.entity.Booking;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface BookingRepository extends JpaRepository<Booking,Long> {
    List<Booking> findByStudentGroup_IdOrderBySubmittedAtDesc(Long id);
    List<Booking> findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(UUID id);
    List<Booking> findAllByOrderBySubmittedAtDesc();
    boolean existsBySlot_IdAndStatus_StatusNameIn(Long id, Collection<String> statuses);
    List<Booking> findBySlot_Instructor_IdAndSlot_StartTimeBetweenOrderBySlot_StartTimeAsc(UUID id, LocalDateTime start, LocalDateTime end);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id=:id")
    Optional<Booking> lockById(@Param("id") Long id);
}
