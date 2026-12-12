package cit.appdev.wilq.booking.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cit.appdev.wilq.service.booking.BookingService;
import org.junit.jupiter.api.Test;

class BookingServiceTest {
    @Test
    void rejectedReviewsDoNotReserveSlots() {
        assertFalse(BookingService.reservesSlot("Approved", "INVALID", false));
        assertFalse(BookingService.reservesSlot("Approved", "FAKE", false));
        assertFalse(BookingService.reservesSlot("Approved", "DUPLICATE", false));
    }

    @Test
    void pendingAndValidBookingsStillReserveSlots() {
        assertTrue(BookingService.reservesSlot("Approved", null, false));
        assertTrue(BookingService.reservesSlot("Approved", "VALID", false));
        assertTrue(BookingService.reservesSlot("Ongoing", null, false));
    }

    @Test
    void completedAndDeletedBookingsDoNotReserveSlots() {
        assertFalse(BookingService.reservesSlot("Completed", "VALID", false));
        assertFalse(BookingService.reservesSlot("Approved", "VALID", true));
        assertFalse(BookingService.reservesSlot("No Show", "VALID", false));
    }

    @Test
    void pendingWaitingAndInvalidBookingsCanBeCancelled() {
        assertTrue(BookingService.canBeCancelled("Pending"));
        assertTrue(BookingService.canBeCancelled("Approved"));
        assertTrue(BookingService.canBeCancelled("Rejected"));
    }

    @Test
    void startedOrCompletedBookingsCannotBeCancelled() {
        assertFalse(BookingService.canBeCancelled("Ongoing"));
        assertFalse(BookingService.canBeCancelled("Paused"));
        assertFalse(BookingService.canBeCancelled("Completed"));
    }
}
