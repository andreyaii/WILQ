package cit.appdev.wilq.security;

import java.io.IOException;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.account.repository.AccountRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final AccountRepository accountRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest req,
            HttpServletResponse res,
            FilterChain chain)
            throws ServletException, IOException {

        String header = req.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            chain.doFilter(req, res);
            return;
        }

        String token = header.substring(7);
        try {
            var claims = jwtService.parseClaims(token);
            UUID accountId = UUID.fromString(claims.getSubject());

            String role = claims.get("role", String.class);
            if (role == null) {
                chain.doFilter(req, res);
                return;
            }
            RoleName roleName = RoleName.valueOf(role);

            Date expiration = claims.getExpiration();

            boolean expired = expiration.before(new Date());

            if (!expired
                    && accountRepository.findWithRoleById(accountId)
                            .map(account -> account.getRole().getRoleName() == roleName).orElse(false)
                    && SecurityContextHolder.getContext().getAuthentication() == null) {

                AuthenticatedAccount principal = new AuthenticatedAccount(accountId, roleName);
                List<SimpleGrantedAuthority> authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(principal, null,
                        authorities);
                auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        } catch (JwtException | IllegalArgumentException ignored) {
            // malformed / expired / bad signature → stay unauthenticated
        }

        chain.doFilter(req, res);
    }
}