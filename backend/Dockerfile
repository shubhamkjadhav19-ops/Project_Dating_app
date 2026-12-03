FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace
COPY pom.xml .
COPY identity-service/pom.xml identity-service/pom.xml
COPY identity-service/src identity-service/src
RUN mvn -B -pl identity-service -am package -DskipTests
RUN jar tf /workspace/identity-service/target/identity-service-*.jar | grep -q '^BOOT-INF/' || \
    (echo "Build did not produce an executable Spring Boot JAR" >&2; exit 1)

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app app
COPY --from=build /workspace/identity-service/target/identity-service-*.jar /app/app.jar
RUN mkdir -p /app/uploads/profile-photos && chown -R app:app /app/uploads
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
