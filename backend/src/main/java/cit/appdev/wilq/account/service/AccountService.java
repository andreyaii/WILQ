package cit.appdev.wilq.account.service;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.account.dto.request.PasswordRequest;
import cit.appdev.wilq.account.dto.response.AccountResponse;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.account.mapper.AccountMapper;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.auth.repository.RefreshTokenRepository;

@Service
public class AccountService {

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public AccountResponse getAccount(UUID accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        return AccountMapper.toResponse(account);
    }

    @Transactional
    public void changePassword(UUID accountId, PasswordRequest request) {
        Account account = accountRepository.lockById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), account.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }

        if (passwordEncoder.matches(request.getNewPassword(), account.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be different");
        }

        account.setPassword(passwordEncoder.encode(request.getNewPassword()));
        refreshTokenRepository.revokeAllByAccountId(accountId);
    }
}
