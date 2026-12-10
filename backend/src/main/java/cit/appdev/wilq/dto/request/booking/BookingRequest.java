package cit.appdev.wilq.dto.request.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class BookingRequest {
    @NotNull
    private Long slotId;

    @NotBlank
    @Size(max = 255)
    private String purpose;

    @Size(max = 2000)
    private String notes;
}