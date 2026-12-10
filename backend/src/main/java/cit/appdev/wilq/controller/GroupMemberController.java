package cit.appdev.wilq.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.dto.request.groupmember.GroupMemberRequest;
import cit.appdev.wilq.dto.response.GroupMemberResponse;
import cit.appdev.wilq.service.group_member.GroupMemberService;
import cit.appdev.wilq.service.studentgroup.StudentGroupService;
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
        return studentGroupService.getMyGroup(account.id()).members();
    }

    @PostMapping
    public GroupMemberResponse addMember(@AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody GroupMemberRequest request) {
        Long groupId = studentGroupService.getMyGroup(account.id()).id();
        return groupMemberService.add(groupId, request);
    }

    @DeleteMapping("/{memberId}")
    public void removeMember(@AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable Long memberId) {
        Long groupId = studentGroupService.getMyGroup(account.id()).id();
        groupMemberService.remove(groupId, memberId);
    }

}
