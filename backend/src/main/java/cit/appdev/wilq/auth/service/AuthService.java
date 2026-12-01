package cit.appdev.wilq.auth.service;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.auth.dto.request.LoginRequest;
import cit.appdev.wilq.auth.dto.request.RefreshRequest;
import cit.appdev.wilq.auth.dto.response.AuthResponse;
import cit.appdev.wilq.auth.service.RefreshTokenService.Rotation;
import cit.appdev.wilq.security.JwtService;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authManager;
    private final AccountRepository accounts;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokens;

    @Transactional
    public AuthResponse login(LoginRequest req) {
        authManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.getUsername(), req.getPassword()));
        Account account = accounts.findByUsername(req.getUsername()).orElseThrow();

        return issueTokens(account);
    }

    @Transactional(noRollbackFor = cit.appdev.wilq.exception.InvalidTokenException.class)
    public AuthResponse refresh(RefreshRequest req) {
        Rotation rotation = refreshTokens.rotate(req.getRefreshToken());
        return new AuthResponse(
                jwtService.generateAccessToken(rotation.account()),
                rotation.newRefreshToken());
    }

    public void logout(RefreshRequest req) {
        refreshTokens.revoke(req.getRefreshToken());
    }

    private AuthResponse issueTokens(Account account) {
        return new AuthResponse(
                jwtService.generateAccessToken(account),
                refreshTokens.issue(account));
    }
}