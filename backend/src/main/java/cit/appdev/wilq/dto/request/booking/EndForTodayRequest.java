package cit.appdev.wilq.dto.request.booking;

import java.util.List;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record EndForTodayRequest(
        @NotNull List<@NotNull @Positive Long> bookingIds) {
}
