package cit.appdev.wilq.auth.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import cit.appdev.wilq.auth.dto.request.LoginRequest;
import cit.appdev.wilq.auth.dto.request.RefreshRequest;
import cit.appdev.wilq.auth.dto.request.RegisterRequest;
import cit.appdev.wilq.auth.dto.response.AuthResponse;
import cit.appdev.wilq.auth.service.AuthService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    @org.springframework.beans.factory.annotation.Value("${app.cookie.secure}")
    private boolean secureCookie;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@jakarta.validation.Valid @RequestBody RegisterRequest req, HttpServletResponse response) {
        AuthResponse tokens = authService.register(req);
        ResponseCookie cookie = ResponseCookie.from("refreshToken",tokens.refreshToken()).httpOnly(true).secure(secureCookie).sameSite("Strict").path("/api/auth").maxAge(7*24*60*60).build();
        response.addHeader(HttpHeaders.SET_COOKIE,cookie.toString());
        return new AuthResponse(tokens.accessToken(),null);
    }

    @PostMapping("/login")
    public AuthResponse login(@jakarta.validation.Valid @RequestBody LoginRequest req, HttpServletResponse response) {
        AuthResponse tokens = authService.login(req);

        ResponseCookie cookie = ResponseCookie.from("refreshToken", tokens.refreshToken())
                .httpOnly(true)
                .secure(secureCookie)
                .path("/api/auth")
                .maxAge(7 * 24 * 60 * 60) // 7 days
                .sameSite("Strict")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        return new AuthResponse(tokens.accessToken(), null);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@CookieValue(name = "refreshToken", required = false) String refreshToken,
            HttpServletResponse response) {
        if (refreshToken == null) {
            throw new IllegalArgumentException("Refresh token is required");
        }
        AuthResponse tokens = authService.refresh(new RefreshRequest(refreshToken));
        ResponseCookie cookie = ResponseCookie.from("refreshToken", tokens.refreshToken())
                .httpOnly(true)
                .secure(secureCookie)
                .path("/api/auth")
                .maxAge(7 * 24 * 60 * 60) // 7 days
                .sameSite("Strict")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return new AuthResponse(tokens.accessToken(), null);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@CookieValue(name = "refreshToken", required = false) String refreshToken,
            HttpServletResponse response) {
        if (refreshToken != null) {
            authService.logout(new RefreshRequest(refreshToken));
        }
        ResponseCookie clear = ResponseCookie.from("refreshToken", "")
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, clear.toString());
    }
}