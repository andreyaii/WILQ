package cit.appdev.wilq.dto.request.booking;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record MoveRemainingBookingsRequest(
        @NotEmpty List<@NotNull @Positive Long> bookingIds) {
}
