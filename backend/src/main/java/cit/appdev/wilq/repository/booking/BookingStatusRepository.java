package cit.appdev.wilq.repository.booking;

import cit.appdev.wilq.entity.booking.BookingStatus;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BookingStatusRepository extends JpaRepository<BookingStatus, Long> {
    // Find a booking status by its name
    Optional<BookingStatus> findByStatusName(String name);
}
