package cit.appdev.wilq.booking.dto.request;

import jakarta.validation.constraints.NotNull;

public record QueueSwapRequest(@NotNull Long sourceId, @NotNull Long targetId) {}
