package com.pairly.identity.profile;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

class ImageStorageServiceTest {
    @TempDir
    Path tempDirectory;

    @Test
    void storesAndReadsAValidatedPng() throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(12, 12, BufferedImage.TYPE_INT_RGB), "png", output);
        byte[] image = output.toByteArray();
        ImageStorageService storage = new ImageStorageService(tempDirectory.toString());

        ImageStorageService.StoredImage stored = storage.store(
                UUID.randomUUID(), new MockMultipartFile("photo", "photo.png", "image/png", image));

        assertEquals(".png", stored.key().substring(stored.key().length() - 4));
        assertArrayEquals(image, storage.read(stored.key()));
    }

    @Test
    void rejectsNonImageFiles() {
        ImageStorageService storage = new ImageStorageService(tempDirectory.toString());
        MockMultipartFile upload = new MockMultipartFile("photo", "photo.png", "image/png", "not an image".getBytes());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> storage.store(UUID.randomUUID(), upload));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void rejectsFilesAboveTheSizeLimit() {
        ImageStorageService storage = new ImageStorageService(tempDirectory.toString());
        MockMultipartFile upload = new MockMultipartFile(
                "photo", "large.png", "image/png", new byte[(int) ImageStorageService.MAX_FILE_SIZE + 1]);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> storage.store(UUID.randomUUID(), upload));

        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, exception.getStatusCode());
    }
}
