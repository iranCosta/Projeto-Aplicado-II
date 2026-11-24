// Limiares da regra (espelham services/regras.py: ISO 10816 adaptada)
export const LIM = { rms: [4.5, 7.1], curtose: [4.0, 8.0] };

// Status: rótulo, ícone (a cor nunca é o único sinal) e ordem de gravidade
export const ESTILO = {
  CRITICO: { rotulo: "Crítico", icone: "▲", cor: "var(--critico)", gravidade: 0 },
  ATENCAO: { rotulo: "Atenção", icone: "!", cor: "var(--atencao)", gravidade: 1 },
  NORMAL: { rotulo: "Normal", icone: "✓", cor: "var(--normal)", gravidade: 2 },
};
export const SEM_DADOS = { rotulo: "Sem dados", icone: "–", cor: "var(--sem)", gravidade: 3 };
export const estilo = (status) => ESTILO[status] || SEM_DADOS;

export const POSICAO = { LADO_ACOPLADO: "Lado acoplado", LADO_LIVRE: "Lado livre" };
export const nomeSensor = (s) => `${s.tag} · ${POSICAO[s.posicao] || s.posicao}`;
export const anomalo = (s) => Boolean(s?.modelo?.anomalia);

// leitura mais velha que isso conta como "sem leitura recente" (sensor parado ou sem comunicação)
export const ATRASO_MAX_MS = 5 * 60 * 1000;
export const atrasada = (s, agora = Date.now()) =>
  Boolean(s?.timestamp) && agora - new Date(s.timestamp).getTime() > ATRASO_MAX_MS;

const p2 = (n) => String(n).padStart(2, "0");

// números no formato brasileiro (vírgula decimal)
export const numero = (v, casas = 2) =>
  v == null ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function hora(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} UTC`;
}
export const horaCurta = (ms) => {
  const d = new Date(ms);
  return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
};

// "agora", "há 40 s", "há 3 min", "há 2 h", "há 4 dias" — com o horário exato no title de quem usa
export function tempoRelativo(ts, agora = Date.now()) {
  if (!ts) return "—";
  const s = Math.max(0, Math.round((agora - new Date(ts).getTime()) / 1000));
  if (s < 5) return "agora";
  if (s < 60) return `há ${s} s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const dias = Math.floor(s / 86400);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
}

export function textoModelo(m) {
  if (!m) return { titulo: "Modelo preditivo não treinado", detalhe: "Rode python -m services.modelo e reinicie a API." };
  if (m.anomalia)
    return {
      titulo: `Padrão anômalo (score ${numero(m.score)})`,
      detalhe: "Comportamento fora do aprendido para este sensor: possível início de degradação, mesmo abaixo dos limiares.",
    };
  return { titulo: `Dentro do padrão aprendido (score ${numero(m.score)})`, detalhe: "" };
}

// ordem de prioridade: crítico, atenção, anômalo pelo modelo, normal, sem dados
export const prioridade = (s) => {
  const g = estilo(s.status_alerta).gravidade;
  return g === 2 && anomalo(s) ? 1.5 : g;
};

// abre no primeiro sensor com problema
export function sensorPadrao(sensores) {
  return sensores.reduce((m, s, i) => (prioridade(s) < prioridade(sensores[m]) ? i : m), 0);
}
