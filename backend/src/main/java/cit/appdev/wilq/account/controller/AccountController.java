package cit.appdev.wilq.account.controller;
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
import cit.appdev.wilq.security.AuthenticatedAccount;
import cit.appdev.wilq.account.service.AccountService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.List;
@RestController
public class AccountController {
    @Autowired private AccountService service;
    @GetMapping("/users/me") public AccountResponse me(@AuthenticationPrincipal AuthenticatedAccount a){return service.get(a.id());}
    @PutMapping("/users/password") @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT) public void password(@AuthenticationPrincipal AuthenticatedAccount a,@Valid @RequestBody PasswordRequest request){service.password(a.id(),request);}
    @GetMapping("/admin/accounts") public List<AccountResponse> all(){return service.all();}
    @PostMapping("/admin/accounts") public AccountResponse create(@Valid @RequestBody StaffAccountRequest request){return service.create(request);}
}