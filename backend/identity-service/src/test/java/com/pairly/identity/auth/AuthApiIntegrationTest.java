package com.pairly.identity.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.MOCK,
        properties = {
            "spring.datasource.url=jdbc:h2:mem:pairlytest;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
            "spring.datasource.driver-class-name=org.h2.Driver",
            "spring.datasource.username=sa",
            "spring.datasource.password=",
            "spring.jpa.hibernate.ddl-auto=create-drop",
            "spring.flyway.enabled=false",
            "security.jwt.secret=VGhpc0lzQU5vdFJlYWxTZWNyZXRLZXlGb3JUZXN0aW5nISE=",
            "security.jwt.issuer=pairly-test"
        })
@AutoConfigureMockMvc
class AuthApiIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void registrationIssuesJwtThatCanAccessCurrentUser() throws Exception {
        String response = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"Test@Example.com","password":"a-secure-password"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.email").value("test@example.com"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = com.jayway.jsonpath.JsonPath.read(response, "$.accessToken");
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("test@example.com"));
    }

    @Test
    void rejectsInvalidTokenOnProtectedRoute() throws Exception {
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer invalid"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsRegistrationWithShortPassword() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"short@example.com","password":"short"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void restoresSessionWithHttpOnlyRefreshCookieAndRotatesIt() throws Exception {
        String registrationResponse = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"refresh@example.com","password":"a-secure-password"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Set-Cookie", org.hamcrest.Matchers.containsString("HttpOnly")))
                .andReturn()
                .getResponse()
                .getHeader("Set-Cookie");
        String originalRefreshToken = cookieValue(registrationResponse);

        String refreshed = mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("pairly_refresh", originalRefreshToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn()
                .getResponse()
                .getHeader("Set-Cookie");
        String rotatedRefreshToken = cookieValue(refreshed);
        org.junit.jupiter.api.Assertions.assertNotEquals(originalRefreshToken, rotatedRefreshToken);

        String accessToken = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/auth/refresh")
                                .cookie(new Cookie("pairly_refresh", rotatedRefreshToken)))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.accessToken");
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("refresh@example.com"));

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("pairly_refresh", originalRefreshToken)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesRefreshSessionAndExpiresCookie() throws Exception {
        String setCookieHeader = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"logout@example.com","password":"a-secure-password"}
                                """))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getHeader("Set-Cookie");
        String refreshToken = cookieValue(setCookieHeader);

        String clearCookieHeader = mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie("pairly_refresh", refreshToken)))
                .andExpect(status().isNoContent())
                .andReturn()
                .getResponse()
                .getHeader("Set-Cookie");
        org.junit.jupiter.api.Assertions.assertTrue(clearCookieHeader.contains("Max-Age=0"));

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("pairly_refresh", refreshToken)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createsAndReadsProfileForAuthenticatedAccount() throws Exception {
        String token = registerAndGetToken("profile@example.com");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/profiles/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName":"Sam",
                                  "birthDate":"1995-03-20",
                                  "bio":"Hiking and good coffee",
                                  "gender":"WOMAN",
                                  "interestedIn":"MAN"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Sam"));

        mockMvc.perform(get("/api/v1/profiles/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bio").value("Hiking and good coffee"));
    }

    @Test
    void doesNotAllowUnderageProfile() throws Exception {
        String token = registerAndGetToken("underage@example.com");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/profiles/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName":"Sam",
                                  "birthDate":"2015-03-20",
                                  "bio":"",
                                  "gender":"WOMAN",
                                  "interestedIn":"MAN"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createsMatchOnlyAfterRecipientAcceptsRequest() throws Exception {
        String firstToken = registerAndGetToken("first@example.com");
        String secondToken = registerAndGetToken("second@example.com");
        String secondUserId = mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + secondToken))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String targetId = com.jayway.jsonpath.JsonPath.read(secondUserId, "$.id");

        String requestId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/swipes")
                        .header("Authorization", "Bearer " + firstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"targetUserId":"%s","direction":"LIKE"}
                                """.formatted(targetId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.friendRequestId").isNotEmpty())
                .andReturn()
                .getResponse()
                .getContentAsString(),
                "$.friendRequestId");

        String firstUserId = mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + firstToken))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String reciprocalTargetId = com.jayway.jsonpath.JsonPath.read(firstUserId, "$.id");
        mockMvc.perform(post("/api/v1/swipes")
                        .header("Authorization", "Bearer " + secondToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"targetUserId":"%s","direction":"LIKE"}
                                """.formatted(reciprocalTargetId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.matchId").doesNotExist());

        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(post("/api/v1/friend-requests/{requestId}/accept", requestId)
                        .header("Authorization", "Bearer " + secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.matchId").isNotEmpty());

        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void onlyRequestRecipientCanAcceptAndReject() throws Exception {
        String requesterToken = registerAndGetToken("requester@example.com");
        String recipientToken = registerAndGetToken("recipient@example.com");
        String recipientId = userIdFor(recipientToken);
        String requestId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/friend-requests")
                                .header("Authorization", "Bearer " + requesterToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"recipientUserId":"%s"}
                                        """.formatted(recipientId)))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.requestId");

        mockMvc.perform(post("/api/v1/friend-requests/{requestId}/accept", requestId)
                        .header("Authorization", "Bearer " + requesterToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/friend-requests/{requestId}/reject", requestId)
                        .header("Authorization", "Bearer " + requesterToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectionDoesNotCreateMatchAndAllowsAnotherRequest() throws Exception {
        String requesterToken = registerAndGetToken("repeat-requester@example.com");
        String recipientToken = registerAndGetToken("repeat-recipient@example.com");
        String recipientId = userIdFor(recipientToken);
        String requestId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/friend-requests")
                                .header("Authorization", "Bearer " + requesterToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"recipientUserId":"%s"}
                                        """.formatted(recipientId)))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.requestId");

        mockMvc.perform(post("/api/v1/friend-requests/{requestId}/reject", requestId)
                        .header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.matchId").doesNotExist());
        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + requesterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(post("/api/v1/friend-requests")
                        .header("Authorization", "Bearer " + requesterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipientUserId":"%s"}
                                """.formatted(recipientId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void blockingAcceptedMatchHidesMatchAndDisablesChat() throws Exception {
        String blockerToken = registerAndGetToken("blocker@example.com");
        String blockedToken = registerAndGetToken("blocked@example.com");
        String blockedId = userIdFor(blockedToken);
        String requestId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/friend-requests")
                                .header("Authorization", "Bearer " + blockerToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"recipientUserId":"%s"}
                                        """.formatted(blockedId)))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.requestId");
        String matchId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/friend-requests/{requestId}/accept", requestId)
                                .header("Authorization", "Bearer " + blockedToken))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.matchId");

        mockMvc.perform(post("/api/v1/users/me/blocks/{userId}", blockedId)
                        .header("Authorization", "Bearer " + blockerToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + blockerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + blockedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + blockerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/friend-requests")
                        .header("Authorization", "Bearer " + blockedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipientUserId":"%s"}
                                """.formatted(userIdFor(blockerToken))))
                .andExpect(status().isForbidden());
    }

    @Test
    void onlyActiveMatchParticipantsCanReadAndSendChatMessages() throws Exception {
        String firstToken = registerAndGetToken("chat-first@example.com");
        String secondToken = registerAndGetToken("chat-second@example.com");
        String strangerToken = registerAndGetToken("chat-stranger@example.com");
        String firstUserId = userIdFor(firstToken);
        String secondUserId = userIdFor(secondToken);

        String requestId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/swipes")
                        .header("Authorization", "Bearer " + firstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"targetUserId":"%s","direction":"LIKE"}
                                """.formatted(secondUserId)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString(),
                "$.friendRequestId");

        String matchId = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(post("/api/v1/friend-requests/{requestId}/accept", requestId)
                                .header("Authorization", "Bearer " + secondToken))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.matchId");

        mockMvc.perform(post("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + strangerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"body":"This user is not part of the match."}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + firstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"body":"Hello there!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.body").value("Hello there!"))
                .andExpect(jsonPath("$.senderId").value(firstUserId));

        mockMvc.perform(get("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].body").value("Hello there!"));

        mockMvc.perform(post("/api/v1/matches/{matchId}/messages/read", matchId)
                        .header("Authorization", "Bearer " + strangerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/matches/{matchId}/messages/read", matchId)
                        .header("Authorization", "Bearer " + secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readerId").value(secondUserId))
                .andExpect(jsonPath("$.updatedCount").value(1));

        mockMvc.perform(get("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].readAt").isNotEmpty());

        mockMvc.perform(post("/api/v1/matches/{matchId}/messages/read", matchId)
                        .header("Authorization", "Bearer " + secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updatedCount").value(0));

        mockMvc.perform(get("/api/v1/matches/{matchId}/messages", matchId)
                        .header("Authorization", "Bearer " + strangerToken))
                .andExpect(status().isForbidden());
    }

    private String registerAndGetToken(String email) throws Exception {
        String response = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"a-secure-password"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(response, "$.accessToken");
    }

    private String userIdFor(String token) throws Exception {
        String response = mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(response, "$.id");
    }

    private String cookieValue(String setCookieHeader) {
        org.junit.jupiter.api.Assertions.assertNotNull(setCookieHeader);
        org.junit.jupiter.api.Assertions.assertTrue(setCookieHeader.startsWith("pairly_refresh="));
        return setCookieHeader.substring("pairly_refresh=".length(), setCookieHeader.indexOf(';'));
    }
}
