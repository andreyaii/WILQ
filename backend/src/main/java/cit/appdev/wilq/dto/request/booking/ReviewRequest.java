package cit.appdev.wilq.dto.request.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class ReviewRequest {
    @NotBlank
    private String result;
    @Size(max = 255)
    private String remarks;
}