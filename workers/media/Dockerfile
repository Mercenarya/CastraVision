FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-vie tesseract-ocr-eng ffmpeg poppler-utils libglib2.0-0 libgl1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY workers/media/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt && pip freeze > /app/installed-packages.txt
COPY workers /app/workers
COPY CastraServices/media_contract.py /app/CastraServices/media_contract.py
RUN useradd -u 10001 -m scanner && mkdir /jobs && chown scanner /jobs
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
USER 10001
CMD ["python", "-m", "workers.media.scanner_service"]
