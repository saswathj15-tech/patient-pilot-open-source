FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=7860 \
    DEBUG=0 \
    PRODUCTION=1

WORKDIR /app

COPY requirements.txt ./
RUN apt-get update && apt-get install -y --no-install-recommends curl unzip \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir -r requirements.txt

ARG VOSK_MODEL_URL=https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
RUN mkdir -p /app/vosk_models \
    && curl -fsSL "$VOSK_MODEL_URL" -o /tmp/vosk.zip \
    && unzip -q /tmp/vosk.zip -d /app/vosk_models \
    && rm /tmp/vosk.zip

COPY . .

RUN python manage.py collectstatic --noinput

EXPOSE 7860

CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn patientpilot.wsgi:application --bind 0.0.0.0:${PORT:-7860} --workers 1 --threads 4 --timeout 180"]
