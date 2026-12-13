
package cit.appdev.wilq.service.auth;

import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.dto.response.AccountResponse;
import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.account.Role;
import cit.appdev.wilq.entity.account.RoleName;
import cit.appdev.wilq.mapper.AccountMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.account.RoleRepository;
import cit.appdev.wilq.dto.request.auth.LoginRequest;
import cit.appdev.wilq.dto.request.auth.RefreshRequest;
import cit.appdev.wilq.dto.request.auth.RegisterRequest;
import cit.appdev.wilq.dto.response.AuthResponse;
import cit.appdev.wilq.service.auth.RefreshTokenService.Rotation;
import cit.appdev.wilq.exception.InvalidTokenException;
import cit.appdev.wilq.security.JwtService;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final StudentGroupRepository studentGroupRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    @Transactional
    public AccountResponse register(RegisterRequest request) {

        String username = request.getUsername().trim();

        if (accountRepository.findByUsername(username).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username is already taken");
        }

        if (request.getPassword()
                .getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password exceeds the allowed length");
        }

        Role role = roleRepository
                .findByRoleName(RoleName.STUDENT_GROUP)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Student group role is not configured"));

        Account account = Account.builder()
                .username(username)
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .build();

        Account savedAccount = accountRepository.save(account);

        StudentGroup studentGroup = new StudentGroup();

        studentGroup.setAccount(savedAccount);
        studentGroup.setGroupName(request.getGroupName().trim());
        studentGroup.setProjectType(request.getProjectType().trim());
        studentGroup.setProgram(request.getProgram());
        studentGroup.setSection(request.getSection());
        studentGroup.setEmail(request.getEmail());

        studentGroupRepository.save(studentGroup);

        return AccountMapper.toResponse(savedAccount);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {

        String username = request.getUsername().trim();
        Account account = accountRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "The username you entered isn't connected to an account,."));

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        username,
                        request.getPassword()));

        return issueTokens(account);
    }

    @Transactional(noRollbackFor = InvalidTokenException.class)
    public AuthResponse refresh(RefreshRequest request) {

        Rotation rotation = refreshTokenService.rotate(
                request.getRefreshToken());

        return new AuthResponse(
                jwtService.generateAccessToken(rotation.account()),
                rotation.newRefreshToken());
    }

    public void logout(RefreshRequest request) {

        refreshTokenService.revoke(request.getRefreshToken());
    }

    private AuthResponse issueTokens(Account account) {

        return new AuthResponse(
                jwtService.generateAccessToken(account),
                refreshTokenService.issue(account));
    }
}
