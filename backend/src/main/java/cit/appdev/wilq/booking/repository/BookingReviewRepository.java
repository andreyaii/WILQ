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
public interface BookingReviewRepository extends JpaRepository<BookingReview,Long> {
    List<BookingReview> findByBooking_IdOrderByReviewedAtDesc(Long id);
    void deleteByBooking_Id(Long id);
}
