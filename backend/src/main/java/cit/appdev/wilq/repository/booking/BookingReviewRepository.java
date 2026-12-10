package cit.appdev.wilq.repository.booking;

import cit.appdev.wilq.entity.booking.BookingReview;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface BookingReviewRepository extends JpaRepository<BookingReview, Long> {
    // Find a booking's reviews, newest review first
    List<BookingReview> findByBooking_IdOrderByReviewedAtDesc(Long id);

    // Find reviews for multiple bookings, newest review for each booking first
    @Query("select r from BookingReview r where r.booking.id in :bookingIds "
            + "order by r.reviewedAt desc, r.id desc")
    List<BookingReview> findByBookingIdsOrderByLatestReview(
            @Param("bookingIds") Collection<Long> bookingIds);

    // Delete all reviews associated with a booking
    void deleteByBooking_Id(Long id);
}