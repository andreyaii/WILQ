package cit.appdev.wilq.auth.service;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.account.repository.RoleRepository;
import cit.appdev.wilq.auth.dto.request.LoginRequest;
import cit.appdev.wilq.auth.dto.request.RefreshRequest;
import cit.appdev.wilq.auth.dto.request.RegisterRequest;
import cit.appdev.wilq.auth.dto.response.AuthResponse;
import cit.appdev.wilq.auth.service.RefreshTokenService.Rotation;
import cit.appdev.wilq.security.JwtService;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authManager;
    private final AccountRepository accounts;
    private final RoleRepository roles;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokens;
    private final cit.appdev.wilq.studentgroup.repository.StudentGroupRepository groups;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (accounts.findByUsername(req.username()).isPresent()) {
            throw new IllegalArgumentException("username already taken");
        }
        Role defaultRole = roles.findByRoleName(RoleName.STUDENT_GROUP)
                .orElseThrow(() -> new IllegalStateException("STUDENT_GROUP role missing — seed it first"));

        Account account = Account.builder()
                .username(req.username())
                .password(encoder.encode(req.password()))
                .role(defaultRole)
                .build();
        accounts.save(account);
        var group=new cit.appdev.wilq.studentgroup.entity.StudentGroup();
        group.setAccount(account);
        group.setGroupName(req.groupName()==null||req.groupName().isBlank()?req.username():req.groupName());
        group.setProjectType(req.projectType()==null||req.projectType().isBlank()?"Unspecified":req.projectType());
        group.setEmail(req.email());group.setProgram(req.program());group.setSection(req.section());groups.save(group);
        return issueTokens(account);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        authManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.username(), req.password()));
        Account account = accounts.findByUsername(req.username()).orElseThrow();
        return issueTokens(account);
    }

    @Transactional(noRollbackFor = cit.appdev.wilq.exception.InvalidTokenException.class)
    public AuthResponse refresh(RefreshRequest req) {
        Rotation rotation = refreshTokens.rotate(req.refreshToken());
        return new AuthResponse(
                jwtService.generateAccessToken(rotation.account()),
                rotation.newRefreshToken());
    }

    public void logout(RefreshRequest req) {
        refreshTokens.revoke(req.refreshToken());
    }

    private AuthResponse issueTokens(Account account) {
        return new AuthResponse(
                jwtService.generateAccessToken(account),
                refreshTokens.issue(account));
    }
}