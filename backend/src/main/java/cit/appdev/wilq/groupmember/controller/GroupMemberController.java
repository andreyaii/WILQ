package cit.appdev.wilq.groupmember.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import cit.appdev.wilq.studentgroup.service.StudentGroupService;
import cit.appdev.wilq.security.AuthenticatedAccount;

@RestController
@RequestMapping("/student/members")
public class GroupMemberController {

    @Autowired
    private StudentGroupService studentGroupService;

    @GetMapping
    public List<GroupMemberResponse> getMembers(@AuthenticationPrincipal AuthenticatedAccount account) {
        return studentGroupService.mine(account.id()).members();
    }
}
