import { describe, expect, it } from "vitest";
import { atrasada, estilo, hora, numero, prioridade, sensorPadrao, tempoRelativo, textoModelo } from "../util.js";

const AGORA = Date.parse("2026-11-24T12:00:00Z");
const ha = (s) => new Date(AGORA - s * 1000).toISOString();

describe("formatação", () => {
  it("usa vírgula decimal (pt-BR)", () => {
    expect(numero(4.5)).toBe("4,50");
    expect(numero(3564, 0)).toBe("3.564");
    expect(numero(null)).toBe("—");
  });

  it("mostra a hora em UTC", () => {
    expect(hora("2026-11-24T09:05:00Z")).toBe("24/11/2026 09:05 UTC");
    expect(hora(null)).toBe("—");
  });

  it.each([
    [2, "agora"],
    [40, "há 40 s"],
    [180, "há 3 min"],
    [7200, "há 2 h"],
    [86400, "há 1 dia"],
    [3 * 86400, "há 3 dias"],
  ])("tempo relativo de %i s é '%s'", (segundos, esperado) => {
    expect(tempoRelativo(ha(segundos), AGORA)).toBe(esperado);
  });
});

describe("regras de exibição", () => {
  it("leitura com mais de 5 minutos conta como atrasada", () => {
    expect(atrasada({ timestamp: ha(4 * 60) }, AGORA)).toBe(false);
    expect(atrasada({ timestamp: ha(6 * 60) }, AGORA)).toBe(true);
    expect(atrasada({ timestamp: null }, AGORA)).toBe(false);
  });

  it("status desconhecido vira 'Sem dados' (nunca quebra a tela)", () => {
    expect(estilo(undefined).rotulo).toBe("Sem dados");
    expect(estilo("CRITICO").rotulo).toBe("Crítico");
  });

  it("prioridade: crítico, atenção, anômalo pelo modelo, normal, sem dados", () => {
    const sensores = [
      { status_alerta: null },
      { status_alerta: "NORMAL" },
      { status_alerta: "NORMAL", modelo: { anomalia: true } },
      { status_alerta: "ATENCAO" },
      { status_alerta: "CRITICO" },
    ];
    expect([...sensores].sort((a, b) => prioridade(a) - prioridade(b)).map((s) => sensores.indexOf(s))).toEqual([4, 3, 2, 1, 0]);
    expect(sensorPadrao(sensores)).toBe(4);
    expect(sensorPadrao([{ status_alerta: "NORMAL" }, { status_alerta: "NORMAL", modelo: { anomalia: true } }])).toBe(1);
  });

  it("texto do modelo cobre os três casos", () => {
    expect(textoModelo(null).titulo).toMatch(/não treinado/);
    expect(textoModelo({ anomalia: true, score: 0.72 }).titulo).toBe("Padrão anômalo (score 0,72)");
    expect(textoModelo({ anomalia: false, score: 0.4 }).titulo).toBe("Dentro do padrão aprendido (score 0,40)");
  });
});
