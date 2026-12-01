package cit.appdev.wilq.repository;
import cit.appdev.wilq.entity.*;
import java.util.*;
import java.time.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
@Repository
public interface BookingRepository extends JpaRepository<Booking,Long> {
    List<Booking> findByStudentGroup_IdOrderBySubmittedAtDesc(Long id);
    List<Booking> findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(UUID id);
    List<Booking> findAllByOrderBySubmittedAtDesc();
    boolean existsBySlot_IdAndStatus_StatusNameIn(Long id, Collection<String> statuses);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id=:id")
    Optional<Booking> lockById(@Param("id") Long id);
}
