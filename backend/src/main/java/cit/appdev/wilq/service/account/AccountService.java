package cit.appdev.wilq.service.account;

import java.sql.SQLException;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.dto.request.account.PasswordRequest;
import cit.appdev.wilq.dto.request.account.StaffProfileRequest;
import cit.appdev.wilq.entity.account.RoleName;
import cit.appdev.wilq.dto.response.AccountResponse;
import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.mapper.AccountMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.auth.RefreshTokenRepository;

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
    public AccountResponse updateProfile(UUID accountId, StaffProfileRequest request) {
        Account account = accountRepository.lockById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        RoleName role = account.getRole().getRoleName();
        if (role != RoleName.NAS && role != RoleName.INSTRUCTOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Staff account required");
        }

        account.updateProfile(request.username(), request.email());
        try {
            accountRepository.flush();
        } catch (DataIntegrityViolationException conflict) {
            if (conflict.getMostSpecificCause() instanceof SQLException sql && sql.getErrorCode() == 1062) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Username is already taken", conflict);
            }
            throw conflict;
        }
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
