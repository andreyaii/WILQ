package cit.appdev.wilq.dto.request.slot;
import java.time.LocalDateTime;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class SlotRequest {
    @NotNull @Future private LocalDateTime startTime;
    @NotNull @Future private LocalDateTime endTime;
}