package cit.appdev.wilq.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.service.studentgroup.StudentGroupService;
import cit.appdev.wilq.dto.request.studentgroup.StudentGroupRequest;
import cit.appdev.wilq.dto.response.StudentGroupResponse;
import cit.appdev.wilq.security.AuthenticatedAccount;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/student/profile")
public class StudentGroupController {

    @Autowired
    private StudentGroupService studentGroupService;

    @GetMapping
    public StudentGroupResponse getProfile(@AuthenticationPrincipal AuthenticatedAccount account) {
        return studentGroupService.getMyGroup(account.id());
    }

    @PutMapping
    public StudentGroupResponse updateProfile(@AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody StudentGroupRequest request) {
        return studentGroupService.updateMyGroup(account.id(), request);
    }
}
