package cit.appdev.wilq.dto.response;

import java.time.LocalDate;
import java.time.LocalTime;

public record SlotResponse(Long id, LocalDate date, LocalTime startTime, LocalTime endTime, String instructor,
                int capacity, boolean open) {
}