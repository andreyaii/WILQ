package cit.appdev.wilq.dto.request.booking;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class BookingRequest {
    @NotNull private Long slotId;
    @NotBlank @Size(max=255) private String purpose;
    @Size(max=2000) private String notes;
}