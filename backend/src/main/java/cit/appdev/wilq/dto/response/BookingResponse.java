package cit.appdev.wilq.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public record BookingResponse(Long id, String reference, Long slotId, String groupName, String purpose, String notes,
        String status, LocalDateTime createdAt, LocalDateTime updatedAt,
        LocalDateTime expectedStartTime, Integer queuePosition, LocalDateTime actualStart,
        LocalDateTime actualEnd, String groupCode, String program, String section,
        String representative, String email, LocalDate slotDate, LocalTime slotStartTime,
        LocalTime slotEndTime, String instructor, String reviewResult, boolean deleted,
        boolean slotOpen, int slotCapacity, LocalDateTime pausedAt, long pausedSeconds,
        boolean movedForward, boolean carryForward, LocalDate carryForwardDate,
        LocalDateTime cancelledAt, LocalDateTime noShowAt, List<ReviewHistoryEntry> reviewHistory) {

    public record ReviewHistoryEntry(String reviewResult, LocalDateTime reviewedAt) {
    }
}