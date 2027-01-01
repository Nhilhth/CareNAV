package com.example.carenav.security;

import com.example.carenav.config.AuthProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Component
public class JwtTokenProvider {

    private final SecretKey key;
    private final AuthProperties props;

    public JwtTokenProvider(AuthProperties props) {
        this.props = props;
        this.key = Keys.hmacShaKeyFor(props.getJwtSecret().getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(Long patientId) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(String.valueOf(patientId))
                .claim("role", "PATIENT")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(props.getAccessTokenTtl())))
                .signWith(key)
                .compact();
    }

    /** @throws JwtException nếu token sai chữ ký / hết hạn / malformed */
    public Claims parse(String token) throws JwtException {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
