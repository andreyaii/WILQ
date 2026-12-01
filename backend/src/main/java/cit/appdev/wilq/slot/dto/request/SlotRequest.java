package cit.appdev.wilq.slot.dto.request;
import java.time.LocalDateTime;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class SlotRequest {
    @NotNull @Future private LocalDateTime startTime;
    @NotNull @Future private LocalDateTime endTime;
}