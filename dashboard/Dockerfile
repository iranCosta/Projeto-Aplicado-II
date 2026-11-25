# Painel Streamlit. Lê os dados só pela API (API_URL).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

RUN pip install --no-cache-dir "streamlit>=1.50" "requests>=2.31" "pandas>=2.0" "python-dotenv>=1.0"

# o painel importa os limiares de services/regras.py
COPY services/ services/
COPY dashboard/ dashboard/

EXPOSE 8501
CMD ["streamlit", "run", "dashboard/app.py", "--server.port", "8501", "--server.address", "0.0.0.0", \
     "--server.headless", "true", "--browser.gatherUsageStats", "false"]
