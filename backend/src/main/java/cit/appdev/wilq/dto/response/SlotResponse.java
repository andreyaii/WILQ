package cit.appdev.wilq.dto.response;

import java.time.*;

public record SlotResponse(Long id, LocalDate date, LocalTime startTime, LocalTime endTime, String instructor,
                           int capacity, boolean open) {
}