package cit.appdev.wilq.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.dto.request.account.PasswordRequest;
import cit.appdev.wilq.dto.request.account.StaffProfileRequest;
import cit.appdev.wilq.dto.response.AccountResponse;
import cit.appdev.wilq.service.account.AccountService;
import cit.appdev.wilq.security.AuthenticatedAccount;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/users")
public class AccountController {

    @Autowired
    private AccountService accountService;

    @GetMapping("/me")
    public AccountResponse getAccount(@AuthenticationPrincipal AuthenticatedAccount account) {
        return accountService.getAccount(account.id());
    }

    @PutMapping("/me")
    public AccountResponse updateProfile(@AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody StaffProfileRequest request) {
        return accountService.updateProfile(account.id(), request);
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody PasswordRequest request) {
        accountService.changePassword(account.id(), request);
    }
}
