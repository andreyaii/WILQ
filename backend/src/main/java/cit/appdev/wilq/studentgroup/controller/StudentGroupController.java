package cit.appdev.wilq.studentgroup.controller;
import cit.appdev.wilq.account.service.AccountService;
import cit.appdev.wilq.auth.service.AuthService;
import cit.appdev.wilq.booking.service.BookingService;
import cit.appdev.wilq.groupmember.service.GroupMemberService;
import cit.appdev.wilq.auth.service.RefreshTokenService;
import cit.appdev.wilq.studentgroup.service.StudentGroupService;
import cit.appdev.wilq.student.service.StudentService;
import cit.appdev.wilq.booking.dto.request.BookingRequest;
import cit.appdev.wilq.groupmember.dto.request.GroupMemberRequest;
import cit.appdev.wilq.auth.dto.request.LoginRequest;
import cit.appdev.wilq.account.dto.request.PasswordRequest;
import cit.appdev.wilq.auth.dto.request.RefreshRequest;
import cit.appdev.wilq.auth.dto.request.RegisterRequest;
import cit.appdev.wilq.booking.dto.request.ReviewRequest;
import cit.appdev.wilq.slot.dto.request.SlotRequest;
import cit.appdev.wilq.account.dto.request.StaffAccountRequest;
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.student.dto.request.StudentRequest;
import cit.appdev.wilq.account.dto.response.AccountResponse;
import cit.appdev.wilq.auth.dto.response.AuthResponse;
import cit.appdev.wilq.booking.dto.response.BookingResponse;
import cit.appdev.wilq.dashboard.dto.response.DashboardResponse;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import cit.appdev.wilq.slot.dto.response.SlotResponse;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import cit.appdev.wilq.student.dto.response.StudentResponse;
import cit.appdev.wilq.security.AuthenticatedAccount;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.*;
@RestController
public class StudentGroupController {
    @Autowired private StudentGroupService service;
    @GetMapping("/student/profile") public StudentGroupResponse mine(@AuthenticationPrincipal AuthenticatedAccount a){return service.mine(a.id());}
    @PutMapping("/student/profile") public StudentGroupResponse updateMine(@AuthenticationPrincipal AuthenticatedAccount a,@Valid @RequestBody StudentGroupRequest request){return service.updateMine(a.id(),request);}
    @GetMapping("/admin/groups") public List<StudentGroupResponse> all(){return service.all();}
    @GetMapping("/admin/groups/{id}") public StudentGroupResponse get(@PathVariable Long id){return service.get(id);}
    @PostMapping("/admin/groups/{accountId}") public StudentGroupResponse create(@PathVariable UUID accountId,@Valid @RequestBody StudentGroupRequest request){return service.create(accountId,request);}
    @PutMapping("/admin/groups/{id}") public StudentGroupResponse update(@PathVariable Long id,@Valid @RequestBody StudentGroupRequest request){return service.update(id,request);}
}