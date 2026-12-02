package cit.appdev.wilq.booking.repository;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.booking.entity.Booking;
import cit.appdev.wilq.booking.entity.BookingReview;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import cit.appdev.wilq.groupmember.entity.GroupMember;
import cit.appdev.wilq.queue.entity.QueueUpdate;
import cit.appdev.wilq.auth.entity.RefreshToken;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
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
    List<Booking> findBySlot_Instructor_IdAndSlot_StartTimeBetweenOrderBySlot_StartTimeAsc(UUID id, LocalDateTime start, LocalDateTime end);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id=:id")
    Optional<Booking> lockById(@Param("id") Long id);
}
