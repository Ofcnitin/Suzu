FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY server/requirements.txt server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt
COPY server server
COPY web web
RUN useradd --no-create-home suzu
USER suzu
EXPOSE 8787
CMD ["sh", "-c", "exec uvicorn main:app --app-dir server --host 0.0.0.0 --port ${PORT:-8787}"]
