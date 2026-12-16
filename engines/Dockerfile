# Imagem de um motor oficial de cálculo da Receita Federal (Reforma Tributária do Consumo).
#
# O mesmo Dockerfile constrói as duas APIs; o docker-compose.yml passa os argumentos de cada uma.
# O código-fonte vem do GitHub oficial numa versão FIXA (commit), sem nenhuma alteração nossa.
# Para atualizar um motor, troque o commit no docker-compose.yml e rode o teste (scripts/smoke-test.sh).

ARG BUILD_IMAGE=mcr.microsoft.com/openjdk/jdk:25-ubuntu
ARG RUNTIME_IMAGE=mcr.microsoft.com/openjdk/jdk:25-ubuntu

# ---------- Etapa 1: compila o JAR a partir do repositório oficial ----------
FROM ${BUILD_IMAGE} AS build

ARG ENGINE_REPO
ARG ENGINE_REF
ARG JAR_NAME

# Maven com versão e checksum fixos. O mvnw dos repositórios oficiais precisa de curl/wget,
# que a imagem do JDK não tem.
ARG MAVEN_VERSION=3.9.11
ARG MAVEN_SHA256=4b7195b6a4f5c81af4c0212677a32ee8143643401bc6e1e8412e6b06ea82beac
ADD --checksum=sha256:${MAVEN_SHA256} \
    https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/${MAVEN_VERSION}/apache-maven-${MAVEN_VERSION}-bin.tar.gz \
    /tmp/maven.tar.gz
RUN tar -xzf /tmp/maven.tar.gz -C /opt \
    && ln -s /opt/apache-maven-${MAVEN_VERSION}/bin/mvn /usr/local/bin/mvn \
    && rm /tmp/maven.tar.gz

ADD ${ENGINE_REPO}#${ENGINE_REF} /src
WORKDIR /src

# Os testes oficiais exigem o banco gerado; aqui só empacotamos. A validação fica no smoke test.
RUN --mount=type=cache,target=/root/.m2/repository \
    mvn clean package -DskipTests --batch-mode --errors --no-transfer-progress \
    && cp "target/${JAR_NAME}.jar" /app.jar

# ---------- Etapa 2: imagem de execução ----------
FROM ${RUNTIME_IMAGE}

RUN useradd --system --uid 10001 --home-dir /app motor \
    && mkdir -p /app/calculadora/db \
    && chown -R motor /app

WORKDIR /app
COPY --from=build --chown=motor /app.jar /app/app.jar
USER motor

# O banco SQLite é montado (somente leitura) em /app/calculadora/db pelo docker-compose.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dspring.profiles.active=offline -jar /app/app.jar"]
