package cit.appdev.wilq.repository.booking;
import cit.appdev.wilq.entity.booking.BookingStatus;

import java.util.*;

import org.springframework.data.jpa.repository.*;
import org.springframework.stereotype.Repository;
@Repository
public interface BookingStatusRepository extends JpaRepository<BookingStatus,Long> {
    Optional<BookingStatus> findByStatusName(String name);
}
