package cit.appdev.wilq.dto.response;

import java.time.LocalDateTime;

public record StudentNotificationResponse(
        Long id,
        String title,
        String message,
        LocalDateTime createdAt,
        boolean read) {
}
