package cit.appdev.wilq.studentgroup.dto.response;

public record StudentResponse(
        String studentNumber,
        String firstName,
        String lastName,
        String email) {
}