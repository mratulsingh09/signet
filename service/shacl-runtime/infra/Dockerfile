# SHACL-AF runtime sidecar: Python + pyshacl. Base digest pinned; the build
# installs hash-pinned requirements only and runs as a non-root user.
FROM python:3.15-slim-bookworm@sha256:d774b04182cb28e408cc2857045ca7de23fcd4e813e901ea7c7038c0f43c8017

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app
COPY service/shacl-runtime/requirements.txt ./requirements.txt
RUN pip install --require-hashes -r requirements.txt
COPY service/shacl-runtime/server.py service/shacl-runtime/engine.py service/shacl-runtime/worker.py service/shacl-runtime/expression_compat.py ./
RUN useradd --create-home --uid 10001 signet && chown -R signet /app
USER signet

EXPOSE 3300
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s \
  CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:3300/healthz', timeout=3).status==200 else 1)"]

CMD ["python", "server.py"]
