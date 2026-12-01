package cit.appdev.wilq.account.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.account.dto.request.PasswordRequest;
import cit.appdev.wilq.account.dto.response.AccountResponse;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.account.service.AccountService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/users")
public class AccountController {

    @Autowired
    private AccountService accountService;

    @GetMapping("/me")
    public AccountResponse getAccount(
            @AuthenticationPrincipal Account account) {

        return accountService.getAccount(account.getId());
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(
            @AuthenticationPrincipal Account account,
            @Valid @RequestBody PasswordRequest request) {

        accountService.changePassword(account.getId(), request);
    }
}