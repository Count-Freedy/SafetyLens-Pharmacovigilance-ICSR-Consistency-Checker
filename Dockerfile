# Stage 1: Build React 19 + Three.js 3D Studio
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Hardened non-root Python runtime
FROM python:3.12-slim AS runtime
LABEL org.opencontainers.image.title="SafetyLens" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.authors="Count Freedy (@Count-Freedy)" \
      org.opencontainers.image.licenses="MIT"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Create dedicated non-root user
RUN addgroup --system safetylens && adduser --system --ingroup safetylens safetylens

COPY requirements.txt pyproject.toml ./
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py config.toml ./
COPY safetylens/ ./safetylens/
COPY api/ ./api/
COPY data/ ./data/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN mkdir -p /app/data/feedback && chown -R safetylens:safetylens /app

USER safetylens
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)" || exit 1

CMD ["uvicorn", "api.server:app", "--host", "0.0.0.0", "--port", "8000"]
