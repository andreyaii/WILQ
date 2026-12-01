package cit.appdev.wilq.booking.dto.request;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class BookingRequest {
    @NotNull private Long slotId;
    @NotBlank @Size(max=255) private String purpose;
    @Size(max=2000) private String notes;
}