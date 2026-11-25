# API FastAPI + dados simulados + modelo (mesmo início usado no Render: iniciar.sh)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements-api.txt .
RUN pip install --no-cache-dir -r requirements-api.txt

COPY src/ src/
COPY services/ services/
COPY mock/ mock/
COPY iniciar.sh .
# garante quebra de linha Unix mesmo se o arquivo vier do Windows com CRLF
RUN sed -i 's/\r$//' iniciar.sh

EXPOSE 8000
# gera os dados e treina o modelo na primeira subida (ficam nos volumes) e sobe a API
CMD ["bash", "iniciar.sh"]
