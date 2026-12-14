package cit.appdev.wilq.repository.booking;

import cit.appdev.wilq.entity.booking.Booking;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {
    Optional<Booking> findByReference(String reference);

    // Find a student group's bookings, newest submissions first
    List<Booking> findByStudentGroup_IdOrderBySubmittedAtDesc(Long id);

    // Find all bookings assigned to a consultation slot
    List<Booking> findBySlot_Id(Long id);

    // Find an instructor's bookings, ordered by scheduled start time
    List<Booking> findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(UUID id);

    @Query("""
            select distinct b.slot.id
            from Booking b
            where b.slot.id in :slotIds
              and b.reservesSlot = true
            """)
    Set<Long> findSlotIdsWithActiveBooking(@Param("slotIds") Collection<Long> slotIds);

    // Find non-deleted bookings in the given slots with the requested statuses
    @Query("select b from Booking b join fetch b.status where b.slot.id in :slotIds "
            + "and b.deleted = false and b.status.statusName in :statusNames")
    List<Booking> findActiveBySlotIds(
            @Param("slotIds") Collection<Long> slotIds,
            @Param("statusNames") Collection<String> statusNames);

    // Find all bookings, newest submissions first
    List<Booking> findAllByOrderBySubmittedAtDesc();

    // Find an instructor's bookings scheduled within a time range
    List<Booking> findBySlot_Instructor_IdAndSlot_StartTimeBetweenOrderBySlot_StartTimeAsc(UUID id,
            LocalDateTime start,
            LocalDateTime end);

    // Lock a booking while it is being modified to prevent concurrent updates
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id=:id")
    Optional<Booking> lockById(@Param("id") Long id);
}