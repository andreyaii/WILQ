package cit.appdev.wilq.repository.booking;
import cit.appdev.wilq.entity.booking.BookingReview;

import java.util.*;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
@Repository
public interface BookingReviewRepository extends JpaRepository<BookingReview,Long> {
    List<BookingReview> findByBooking_IdOrderByReviewedAtDesc(Long id);
    @Query("select r from BookingReview r where r.booking.id in :bookingIds "
            + "order by r.reviewedAt desc, r.id desc")
    List<BookingReview> findByBookingIdsOrderByLatestReview(
            @Param("bookingIds") Collection<Long> bookingIds);
    void deleteByBooking_Id(Long id);
}
