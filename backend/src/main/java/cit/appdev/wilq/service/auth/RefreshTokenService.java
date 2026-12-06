package cit.appdev.wilq.service.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.repository.auth.RefreshTokenRepository;
import cit.appdev.wilq.entity.auth.RefreshToken;
import cit.appdev.wilq.exception.InvalidTokenException;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final Duration TTL = Duration.ofDays(7);

    private final RefreshTokenRepository repo;

    private static final SecureRandom random = new SecureRandom();

    public record Rotation(Account account, String newRefreshToken) {
    }

    @Transactional
    public String issue(Account account) {
        String plaintext = randomToken();
        repo.save(RefreshToken.builder()
                .account(account)
                .tokenHash(sha256Hex(plaintext))
                .expiresAt(Instant.now().plus(TTL))
                .createdAt(Instant.now())
                .revoked(false)
                .build());
        return plaintext;
    }

    @Transactional(noRollbackFor = InvalidTokenException.class)
    public Rotation rotate(String presented) {
        RefreshToken current = repo.findByTokenHash(sha256Hex(presented))
                .orElseThrow(() -> new InvalidTokenException("invalid refresh token"));

        if (current.isRevoked()) {
            // Reuse of a rotated token → likely theft. Nuke every session for this account.
            repo.revokeAllByAccountId(current.getAccount().getId());
            throw new InvalidTokenException("refresh token reuse detected");
        }
        if (current.getExpiresAt().isBefore(Instant.now())) {
            throw new InvalidTokenException("refresh token expired");
        }

        current.setRevoked(true);
        Account account = current.getAccount();
        String newRefresh = issue(account);
        return new Rotation(account, newRefresh);
    }

    @Transactional
    public void revoke(String presented) {
        repo.findByTokenHash(sha256Hex(presented))
                .ifPresent(t -> t.setRevoked(true));
    }

    @Scheduled(cron = "0 0 3 * * *") // nightly at 03:00
    @Transactional
    public void cleanupExpired() {
        repo.deleteAllByExpiresAtBefore(Instant.now());
    }

    private static String randomToken() {
        byte[] buf = new byte[32];
        random.nextBytes(buf);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
    }

    private static String sha256Hex(String input) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}