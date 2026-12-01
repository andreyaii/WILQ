package cit.appdev.wilq.controller;
import cit.appdev.wilq.dto.request.*;
import cit.appdev.wilq.dto.response.AccountResponse;
import cit.appdev.wilq.security.AuthenticatedAccount;
import cit.appdev.wilq.service.AccountService;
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