package cit.appdev.wilq.dto.response;
import java.util.List;
public record DashboardResponse(
        long totalBookings,
        long pending,
        long approved,
        long completed,
        long active,
        long availableSlots,
        List<BookingResponse> bookings) {}