package cit.appdev.wilq.exception;

import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;
import java.util.LinkedHashMap;

import cit.appdev.wilq.dto.request.account.StaffProfileRequest;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(GroupProfileIncompleteException.class)
    public ResponseEntity<Map<String, Object>> groupProfileIncomplete(GroupProfileIncompleteException e) {
        return ResponseEntity.status(409).body(Map.of(
                "code", e.code(),
                "message", "Complete your group and leader details first."));
    }

    @ExceptionHandler(LeaderConflictException.class)
    public ResponseEntity<Map<String, Object>> leaderConflict(LeaderConflictException e) {
        return ResponseEntity.status(409).body(Map.of(
                "code", e.code(), "message", e.getMessage(), "fieldErrors", e.fieldErrors()));
    }

    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    public ResponseEntity<Map<String, String>> authentication() {
        return ResponseEntity.status(401).body(Map.of("message", "Invalid credentials"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> status(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode())
                .body(Map.of("message", e.getReason() == null ? "Request failed" : e.getReason()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException e) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage() == null ? "Invalid request" : e.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException e) {
        if (e.getBindingResult().getTarget() instanceof StaffProfileRequest) {
            Map<String, String> errors = new LinkedHashMap<>();
            for (var error : e.getBindingResult().getFieldErrors()) {
                errors.put(error.getField(), error.getDefaultMessage());
            }
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid staff profile", "fieldErrors", errors));
        }
        return ResponseEntity.badRequest().body(Map.of("message", "Invalid request: "
                + e.getBindingResult().getFieldErrors().stream().map(f -> f.getField()).distinct().toList()));
    }

    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> conflict() {
        return ResponseEntity.status(409).body(Map.of("message", "Record conflicts with an existing record"));
    }
}