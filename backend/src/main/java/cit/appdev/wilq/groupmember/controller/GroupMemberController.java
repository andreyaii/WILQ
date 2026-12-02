package cit.appdev.wilq.groupmember.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.groupmember.dto.request.GroupMemberRequest;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import cit.appdev.wilq.groupmember.service.GroupMemberService;
import cit.appdev.wilq.studentgroup.service.StudentGroupService;
import cit.appdev.wilq.security.AuthenticatedAccount;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/student/members")
public class GroupMemberController {

    @Autowired
    private StudentGroupService studentGroupService;

    @Autowired
    private GroupMemberService groupMemberService;

    @GetMapping
    public List<GroupMemberResponse> getMembers(@AuthenticationPrincipal AuthenticatedAccount account) {
        return studentGroupService.mine(account.id()).members();
    }

    @PostMapping
    public GroupMemberResponse addMember(@AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody GroupMemberRequest request) {
        Long groupId = studentGroupService.mine(account.id()).id();
        return groupMemberService.add(groupId, request);
    }

}
