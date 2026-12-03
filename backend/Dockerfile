FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /app

COPY pom.xml .
COPY identity-service/pom.xml identity-service/pom.xml
COPY identity-service/src identity-service/src

RUN mvn -B clean package -DskipTests
RUN jar tf /app/identity-service/target/identity-service-*.jar | grep -q '^BOOT-INF/' || \
    (echo "Build did not produce an executable Spring Boot JAR" >&2; exit 1)

FROM eclipse-temurin:21-jre

WORKDIR /app
RUN groupadd --system --gid 10001 app && useradd --system --uid 10001 --gid app --no-create-home app
COPY --from=build /app/identity-service/target/identity-service-*.jar /app/app.jar
RUN mkdir -p /app/uploads/profile-photos && chown -R app:app /app/uploads

USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
