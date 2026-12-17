FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && useradd --system --no-create-home app
COPY app ./app
USER app
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8001/health', timeout=2).status==200 else 1)"
# Internal network only: do not publish this port.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
