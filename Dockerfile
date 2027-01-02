FROM node:22-slim AS node
WORKDIR /srv
COPY package.json package-lock.json ./
# Only the package that draws pictures of a 3D model for an agent
RUN npm ci --omit=dev --no-audit --no-fund

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PINBIN_DATA=/data
WORKDIR /srv
# Exactly the packages that the tests used, each with its checksum
COPY requirements.lock .
RUN pip install --no-cache-dir --require-hashes -r requirements.lock
# The server uses the page's own code to plan a project and to check it, so it needs Node
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /srv/node_modules ./node_modules
COPY package.json ./
COPY pinbin/ ./pinbin/
RUN node --version && node -e "import('@napi-rs/canvas')" && python -c "import pinbin.server"
RUN useradd --system --uid 10001 --no-create-home pinbin && mkdir /data && chown pinbin /data
USER pinbin
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=3)" || exit 1
CMD ["uvicorn", "pinbin.server:create_app", "--factory", "--host", "0.0.0.0", "--port", "8080", "--no-server-header"]
