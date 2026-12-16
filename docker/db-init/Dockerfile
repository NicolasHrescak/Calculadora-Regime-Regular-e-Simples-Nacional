# Gera o banco SQLite oficial (calculadora-pro.db) com os scripts Flyway do repositório
# calculadora-rtc-regime-regular. O mesmo banco serve às duas APIs (Regime Regular e Simples Nacional).
#
# O banco é gerado durante o BUILD da imagem (fica em cache). Ao subir, o container só copia o
# arquivo para o volume compartilhado, se ele mudou, e termina.

ARG BUILD_IMAGE=mcr.microsoft.com/openjdk/jdk:25-ubuntu
ARG RUNTIME_IMAGE=mcr.microsoft.com/openjdk/jdk:25-ubuntu

# ---------- Etapa 1: gera o banco ----------
FROM ${BUILD_IMAGE} AS gerador

ARG REGIME_REGULAR_REPO=https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git
ARG REGIME_REGULAR_REF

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

ADD ${REGIME_REGULAR_REPO}#${REGIME_REGULAR_REF} /src
WORKDIR /src

RUN --mount=type=cache,target=/root/.m2/repository \
    mkdir -p calculadora/db \
    && mvn flyway:migrate -Dflyway.configFiles=./flyway/flyway-pro.conf \
       --batch-mode --errors --no-transfer-progress \
    && ls -lah calculadora/db/calculadora-pro.db

# ---------- Etapa 2: só o banco + o script que o copia para o volume ----------
FROM ${RUNTIME_IMAGE}

COPY --from=gerador /src/calculadora/db/calculadora-pro.db /opt/banco/calculadora-pro.db
COPY copiar-banco.sh /usr/local/bin/copiar-banco.sh
RUN chmod +x /usr/local/bin/copiar-banco.sh

CMD ["/usr/local/bin/copiar-banco.sh"]
