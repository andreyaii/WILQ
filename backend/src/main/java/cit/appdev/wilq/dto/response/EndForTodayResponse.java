package cit.appdev.wilq.dto.response;

import java.time.LocalDate;
import java.util.List;

public record EndForTodayResponse(
        LocalDate date,
        boolean ended,
        int assigned,
        int pending,
        int failed,
        List<BookingResponse> bookings) {
}
