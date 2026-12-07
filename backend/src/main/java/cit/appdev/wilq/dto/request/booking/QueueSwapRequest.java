package cit.appdev.wilq.dto.request.booking;

import jakarta.validation.constraints.NotNull;

public record QueueSwapRequest(@NotNull Long sourceId, @NotNull Long targetId) {
}
