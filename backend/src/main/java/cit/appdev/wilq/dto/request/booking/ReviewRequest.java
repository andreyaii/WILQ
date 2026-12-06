package cit.appdev.wilq.dto.request.booking;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class ReviewRequest {
    @NotBlank private String result;
    @Size(max=255) private String remarks;
}