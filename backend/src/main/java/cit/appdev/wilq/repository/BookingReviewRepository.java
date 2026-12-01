package cit.appdev.wilq.repository;
import cit.appdev.wilq.entity.*;
import java.util.*;
import java.time.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
@Repository
public interface BookingReviewRepository extends JpaRepository<BookingReview,Long> {
    List<BookingReview> findByBooking_IdOrderByReviewedAtDesc(Long id);
}
