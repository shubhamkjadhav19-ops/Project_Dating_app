package com.pairly.identity.profile;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.util.Iterator;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Component
public class ImageStorageService {
    public static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
    private static final long MAX_IMAGE_PIXELS = 12_000_000;

    private final Path directory;

    public ImageStorageService(
            @Value("${app.image-storage-path:./uploads/profile-photos}") String storagePath) {
        this.directory = Paths.get(storagePath).toAbsolutePath().normalize();
    }

    public StoredImage store(UUID userId, MultipartFile upload) {
        if (upload == null || upload.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an image to upload");
        }
        if (upload.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Images must be 5 MB or smaller");
        }

        try {
            byte[] content = upload.getBytes();
            if (content.length > MAX_FILE_SIZE) {
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Images must be 5 MB or smaller");
            }
            ImageType imageType;
            try {
                imageType = validateImage(content);
            } catch (IOException exception) {
                throw invalidImage();
            }
            String key = userId + "-" + UUID.randomUUID() + imageType.extension();
            Files.createDirectories(directory);
            Files.write(directory.resolve(key), content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            return new StoredImage(key);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to store the image", exception);
        }
    }

    public byte[] read(String key) {
        Path file = resolve(key);
        try {
            return Files.readAllBytes(file);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found", exception);
        }
    }

    public MediaType mediaType(String key) {
        if (key.endsWith(".jpg")) {
            return MediaType.IMAGE_JPEG;
        }
        if (key.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found");
    }

    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to remove the previous image", exception);
        }
    }

    private Path resolve(String key) {
        Path file = directory.resolve(key).normalize();
        if (!file.getParent().equals(directory) || !(key.endsWith(".jpg") || key.endsWith(".png"))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found");
        }
        return file;
    }

    private static ImageType validateImage(byte[] content) throws IOException {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
            if (input == null) {
                throw invalidImage();
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw invalidImage();
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName();
                ImageType imageType;
                if ("jpeg".equalsIgnoreCase(format) || "jpg".equalsIgnoreCase(format)) {
                    imageType = ImageType.JPEG;
                } else if ("png".equalsIgnoreCase(format)) {
                    imageType = ImageType.PNG;
                } else {
                    throw invalidImage();
                }

                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || (long) width * height > MAX_IMAGE_PIXELS) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image dimensions are too large");
                }
                BufferedImage decoded = reader.read(0);
                if (decoded == null) {
                    throw invalidImage();
                }
                return imageType;
            } finally {
                reader.dispose();
            }
        }
    }

    private static ResponseStatusException invalidImage() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload a valid JPEG or PNG image");
    }

    public record StoredImage(String key) {
    }

    private enum ImageType {
        JPEG(".jpg"),
        PNG(".png");

        private final String extension;

        ImageType(String extension) {
            this.extension = extension;
        }

        String extension() {
            return extension;
        }
    }
}
