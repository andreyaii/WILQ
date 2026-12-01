package cit.appdev.wilq.booking.dto.response;
import java.time.*;
public record BookingResponse(Long id,String reference,Long slotId,String groupName,String purpose,String notes,String status,LocalDateTime createdAt,LocalDateTime updatedAt,LocalDateTime expectedStartTime,Integer queuePosition,LocalDateTime actualStart,LocalDateTime actualEnd) {}