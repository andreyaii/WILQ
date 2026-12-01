package cit.appdev.wilq.dashboard.dto.response;
import cit.appdev.wilq.booking.dto.response.BookingResponse;
import java.util.List;
public record DashboardResponse(long totalBookings,long pending,long approved,long completed,long active,long availableSlots,List<BookingResponse> bookings) {}