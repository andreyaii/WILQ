package cit.appdev.wilq.exception;

import java.util.Map;

public class LeaderConflictException extends RuntimeException {
    private final Map<String, String> fieldErrors;

    public LeaderConflictException(Map<String, String> fieldErrors) {
        super(fieldErrors.isEmpty() ? "Student already belongs to another group."
                : "Check the group leader details.");
        this.fieldErrors = Map.copyOf(fieldErrors);
    }

    public String code() {
        return fieldErrors.isEmpty() ? "LEADER_ALREADY_IN_ANOTHER_GROUP" : "LEADER_IDENTITY_CONFLICT";
    }

    public Map<String, String> fieldErrors() {
        return fieldErrors;
    }
}
