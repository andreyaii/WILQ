package cit.appdev.wilq.slot.repository;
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
public interface SlotRepository extends JpaRepository<Slot,Long> {
    List<Slot> findByOpenTrueAndStartTimeAfterOrderByStartTimeAsc(LocalDateTime now);
    List<Slot> findByInstructor_IdOrderByStartTimeAsc(UUID id);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Slot s where s.id=:id")
    Optional<Slot> lockById(@Param("id") Long id);
    boolean existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(UUID id, LocalDateTime end, LocalDateTime start);
}
