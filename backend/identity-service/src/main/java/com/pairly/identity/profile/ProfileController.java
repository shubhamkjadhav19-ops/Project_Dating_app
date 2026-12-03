package com.pairly.identity.profile;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/profiles/me")
public class ProfileController {
    private final ProfileService profiles;

    public ProfileController(ProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping
    public ProfileDtos.ProfileResponse get(@AuthenticationPrincipal UUID userId) {
        return profiles.get(userId);
    }

    @PutMapping
    public ProfileDtos.ProfileResponse upsert(
            @AuthenticationPrincipal UUID userId, @Valid @RequestBody ProfileDtos.UpdateRequest request) {
        return profiles.upsert(userId, request);
    }

    @PostMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileDtos.ProfileResponse uploadPhoto(
            @AuthenticationPrincipal UUID userId, @RequestPart("photo") MultipartFile photo) {
        return profiles.uploadPhoto(userId, photo);
    }

    @GetMapping("/photo")
    public ResponseEntity<byte[]> getPhoto(@AuthenticationPrincipal UUID userId) {
        ProfileService.ProfilePhoto photo = profiles.getPhoto(userId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(photo.mediaType())
                .body(photo.content());
    }
}
