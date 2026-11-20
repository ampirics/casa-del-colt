FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.12 /uv /bin/uv

WORKDIR /app
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY alembic.ini ./
COPY migrations ./migrations
COPY src ./src
RUN uv sync --frozen --no-dev
ENV PATH=/app/.venv/bin:$PATH

EXPOSE 4100
# Migra, siembra si la base está vacía y arranca.
CMD ["sh", "-c", "alembic upgrade head && python -m lcdc_api.semilla && uvicorn lcdc_api.main:app --host 0.0.0.0 --port 4100"]
