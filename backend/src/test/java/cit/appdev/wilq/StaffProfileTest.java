package cit.appdev.wilq;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import cit.appdev.wilq.dto.request.account.StaffProfileRequest;
import jakarta.validation.Validator;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"spring.jpa.hibernate.ddl-auto=none", "server.address=127.0.0.1"})
class StaffProfileTest {

    @Autowired ObjectMapper mapper;
    @Autowired Validator validator;

    @Test
    void requiresAuthentication(@LocalServerPort int port) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/users/me"))
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString("{}")).build();
        var response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.discarding());
        assertEquals(401, response.statusCode());
    }

    @ParameterizedTest
    @ValueSource(strings = {"role", "office", "id", "password", "passwordHash", "permissions", "authorities"})
    void rejectsUnexpectedFields(String field) {
        String json = "{\"" + field + "\":null}";
        assertThrows(JacksonException.class, () -> mapper.readValue(json, StaffProfileRequest.class));
    }

    @Test
    void validatesBothFieldsAndAllowsClearingEmail() {
        var invalid = new StaffProfileRequest(" ", "invalid");
        assertEquals(2, validator.validate(invalid).size());
        var cleared = new StaffProfileRequest("x".repeat(100), " ");
        assertNull(cleared.email());
        assertTrue(validator.validate(cleared).isEmpty());
        assertFalse(validator.validate(new StaffProfileRequest("x".repeat(101), null)).isEmpty());
    }
}
