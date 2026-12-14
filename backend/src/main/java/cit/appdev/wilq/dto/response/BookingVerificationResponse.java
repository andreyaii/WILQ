package cit.appdev.wilq.dto.response;

import java.time.LocalDateTime;

public record BookingVerificationResponse(
        String reference,
        String groupName,
        String groupCode,
        LocalDateTime consultationStart,
        LocalDateTime consultationEnd,
        String bookingType,
        String instructor,
        String operationalStatus,
        String bookingStatus,
        String reviewResult,
        String reviewStatus) {
}
