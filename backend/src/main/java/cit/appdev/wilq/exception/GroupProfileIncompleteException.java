package cit.appdev.wilq.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class GroupProfileIncompleteException extends ResponseStatusException {
    public GroupProfileIncompleteException() {
        super(HttpStatus.CONFLICT, "Complete your group and leader details first.");
    }

    public String code() {
        return "GROUP_PROFILE_INCOMPLETE";
    }
}
