package com.pairly.identity.profile;

import com.pairly.identity.user.UserAccountRepository;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProfileService {
    private static final Logger LOGGER = LoggerFactory.getLogger(ProfileService.class);

    private final UserProfileRepository profiles;
    private final UserAccountRepository accounts;
    private final ImageStorageService photos;

    public ProfileService(
            UserProfileRepository profiles, UserAccountRepository accounts, ImageStorageService photos) {
        this.profiles = profiles;
        this.accounts = accounts;
        this.photos = photos;
    }

    @Transactional
    public ProfileDtos.ProfileResponse upsert(UUID userId, ProfileDtos.UpdateRequest request) {
        if (!accounts.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists");
        }
        LocalDate latestAllowedBirthDate = LocalDate.now(ZoneOffset.UTC).minusYears(18);
        if (request.birthDate() == null || request.birthDate().isAfter(latestAllowedBirthDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Users must be at least 18 years old");
        }
        UserProfile profile = profiles.findById(userId)
                .map(existing -> {
                    existing.update(request.displayName(), request.birthDate(), request.bio(),
                            request.gender(), request.interestedIn());
                    return existing;
                })
                .orElseGet(() -> new UserProfile(userId, request.displayName(), request.birthDate(),
                        request.bio(), request.gender(), request.interestedIn()));
        return toResponse(profiles.save(profile));
    }

    @Transactional(readOnly = true)
    public ProfileDtos.ProfileResponse get(UUID userId) {
        return profiles.findById(userId)
                .map(ProfileService::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
    }

    @Transactional
    public ProfileDtos.ProfileResponse uploadPhoto(UUID userId, MultipartFile upload) {
        UserProfile profile = profiles.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Save your profile before uploading a photo"));
        ImageStorageService.StoredImage stored = photos.store(userId, upload);
        String previousKey = profile.getPhotoKey();
        profile.updatePhoto(stored.key());

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                if (previousKey != null) {
                    deletePhoto(previousKey);
                }
            }

            @Override
            public void afterCompletion(int status) {
                if (status != TransactionSynchronization.STATUS_COMMITTED) {
                    deletePhoto(stored.key());
                }
            }
        });
        profiles.save(profile);
        return toResponse(profile);
    }

    @Transactional(readOnly = true)
    public ProfilePhoto getPhoto(UUID userId) {
        UserProfile profile = profiles.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
        String key = profile.getPhotoKey();
        if (key == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile photo not found");
        }
        return new ProfilePhoto(photos.read(key), photos.mediaType(key));
    }

    private static ProfileDtos.ProfileResponse toResponse(UserProfile profile) {
        return new ProfileDtos.ProfileResponse(profile.getUserId(), profile.getDisplayName(),
                profile.getBirthDate(), profile.getBio(), profile.getGender(), profile.getInterestedIn(),
                profile.getPhotoKey() == null ? null : "/api/v1/profiles/me/photo",
                profile.getCreatedAt(), profile.getUpdatedAt());
    }

    private void deletePhoto(String key) {
        try {
            photos.delete(key);
        } catch (IllegalStateException exception) {
            LOGGER.warn("Could not clean up profile photo storage", exception);
        }
    }

    public record ProfilePhoto(byte[] content, MediaType mediaType) {
    }
}
