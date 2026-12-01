package cit.appdev.wilq.booking.dto.request;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class ReviewRequest {
    @NotBlank private String result;
    @Size(max=255) private String remarks;
}