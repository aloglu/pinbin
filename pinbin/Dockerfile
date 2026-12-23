# The new Pinbin. Build it from the repository's main folder: docker build -f pinbin/Dockerfile -t pinbin:new .
FROM node:22-slim AS node

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PINBIN_DATA=/data
WORKDIR /srv
COPY pinbin/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# The server uses the page's own code to plan a project and to check it, so it needs Node
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY pinbin/ ./pinbin/
COPY app/ste_lint.py ./app/ste_lint.py
RUN node --version && python -c "import pinbin.server"
RUN useradd --system --uid 10001 --no-create-home pinbin && mkdir /data && chown pinbin /data
USER pinbin
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=3)" || exit 1
CMD ["uvicorn", "pinbin.server:create_app", "--factory", "--host", "0.0.0.0", "--port", "8080", "--no-server-header"]
