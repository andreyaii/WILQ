package cit.appdev.wilq.repository.booking;
import cit.appdev.wilq.entity.booking.BookingReview;

import java.util.*;

import org.springframework.data.jpa.repository.*;
import org.springframework.stereotype.Repository;
@Repository
public interface BookingReviewRepository extends JpaRepository<BookingReview,Long> {
    List<BookingReview> findByBooking_IdOrderByReviewedAtDesc(Long id);
    void deleteByBooking_Id(Long id);
}
