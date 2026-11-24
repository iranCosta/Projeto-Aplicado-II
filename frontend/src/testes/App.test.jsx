// Testes de interface: o painel inteiro com a API simulada
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../api.js";
import App, { ATUALIZAR_MS } from "../App.jsx";

vi.mock("../api.js", () => ({
  API_URL: "http://api.teste",
  ApiIndisponivel: class extends Error {},
  statusSensores: vi.fn(),
  historico: vi.fn(),
  alertasPendentes: vi.fn(),
  reconhecer: vi.fn(),
}));

const ha = (s) => new Date(Date.now() - s * 1000).toISOString();

function sensor(id, tag, posicao, status, extra = {}) {
  return {
    sensor_id: id, tag, posicao, ativo: `Ativo ${tag}`, leitura_id: 100 + id, timestamp: ha(20),
    rms: 1.5, assimetria: 0.1, curtose: 3, frequencia_pico: 30, rotacao_rpm: 1780,
    status_alerta: status, motivos: ["indicadores dentro dos limites"], modelo: { anomalia: false, score: 0.4 }, ...extra,
  };
}

const SENSORES = [
  sensor(1, "MOT-101", "LADO_ACOPLADO", "NORMAL"),
  sensor(2, "MOT-102", "LADO_ACOPLADO", "CRITICO", { rms: 8.2, motivos: ["RMS 8.20 >= 7.1 (crítico)"] }),
  sensor(3, "CMP-201", "LADO_ACOPLADO", "NORMAL", { modelo: { anomalia: true, score: 0.73 } }),
  sensor(4, "CMP-202", "LADO_ACOPLADO", "NORMAL", { timestamp: ha(10 * 60) }),
  { ...sensor(5, "MOT-101", "LADO_LIVRE", null), leitura_id: null, timestamp: null, rms: null, curtose: null, modelo: null },
];

const ALERTAS = {
  total: 2, nao_reconhecidos: 2,
  alertas: [
    { id: 11, sensor_id: 2, tag: "MOT-102", posicao: "LADO_ACOPLADO", timestamp: ha(30), severidade: "CRITICO", mensagem: "RMS 8.20 >= 7.1 (crítico)" },
    { id: 10, sensor_id: 3, tag: "CMP-201", posicao: "LADO_ACOPLADO", timestamp: ha(90), severidade: "ATENCAO", mensagem: "curtose 4.10 >= 4.0 (atenção)" },
  ],
};

function historico(id) {
  const s = SENSORES.find((x) => x.sensor_id === id);
  if (!s.leitura_id) return Promise.resolve([]);
  return Promise.resolve([0, 1, 2].map((i) => ({ ...s, id: s.leitura_id - i, timestamp: ha(20 + i * 60) })));
}

beforeEach(() => {
  api.statusSensores.mockResolvedValue(SENSORES);
  api.historico.mockImplementation(historico);
  api.alertasPendentes.mockResolvedValue(ALERTAS);
  api.reconhecer.mockResolvedValue({});
});

// cartões ficam na região "Sensores"; o nome acessível começa por "TAG · Posição: Status"
const regiaoSensores = () => screen.getByRole("region", { name: "Sensores" });
const cartao = (nome) => within(regiaoSensores()).getByRole("button", { name: new RegExp(`^${nome}`) });
async function abrir() {
  render(<App />);
  await screen.findByRole("heading", { name: "Sensores" });
}

describe("carregamento e erro", () => {
  it("mostra o esqueleto enquanto a API não responde", () => {
    api.statusSensores.mockReturnValue(new Promise(() => {}));
    render(<App />);
    expect(screen.getByLabelText("Carregando sensores")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Conectando à API…")).toBeInTheDocument();
  });

  it("explica o erro e deixa tentar de novo", async () => {
    api.statusSensores.mockRejectedValueOnce(new Error("conexão recusada"));
    render(<App />);
    const erro = await screen.findByRole("alert");
    expect(erro).toHaveTextContent("Não foi possível conectar à API");
    expect(erro).toHaveTextContent("http://api.teste");

    await userEvent.click(within(erro).getByRole("button", { name: "Tentar agora" }));
    expect(await screen.findByRole("heading", { name: "Sensores" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("se a API cai depois, mantém os dados esmaecidos e avisa", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await abrir();
      api.statusSensores.mockRejectedValue(new Error("timeout"));
      await act(() => vi.advanceTimersByTimeAsync(ATUALIZAR_MS));
      expect(await screen.findByText(/Sem comunicação com a API desde/)).toBeInTheDocument();
      expect(cartao("MOT-102 · Lado acoplado")).toHaveClass("velho");
      expect(screen.getByText(/Sem conexão desde/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("visão geral", () => {
  it("resume os status nos indicadores e no título da aba", async () => {
    await abrir();
    const resumo = screen.getByRole("list", { name: "Resumo" });
    expect(within(resumo).getByText("Críticos").closest("li")).toHaveTextContent("1");
    expect(within(resumo).getByText("Normais").closest("li")).toHaveTextContent("3");
    expect(within(resumo).getByText("Anômalos pelo modelo").closest("li")).toHaveTextContent("1");
    await waitFor(() => expect(within(resumo).getByText("Alertas pendentes").closest("li")).toHaveTextContent("2"));
    expect(document.title).toMatch(/^\(1\) Painel/);
  });

  it("cada cartão diz o status em texto, não só na cor", async () => {
    await abrir();
    expect(cartao("MOT-102 · Lado acoplado")).toHaveTextContent("Crítico");
    expect(cartao("MOT-101 · Lado acoplado")).toHaveTextContent("Normal");
    expect(cartao("CMP-201")).toHaveTextContent("Modelo: padrão anômalo");
    // o leitor de tela ouve um resumo curto e ordenado
    expect(cartao("MOT-102").getAttribute("aria-label")).toBe("MOT-102 · Lado acoplado: Crítico. RMS 8,20 mm/s, curtose 3,0");
    expect(screen.getByText("Aguardando a primeira leitura")).toBeInTheDocument();
  });

  it("avisa quando um sensor está sem leitura recente", async () => {
    await abrir();
    expect(cartao("CMP-202")).toHaveTextContent("Sem leitura recente");
    expect(cartao("CMP-202").getAttribute("aria-label")).toMatch(/sem leitura recente/);
    expect(cartao("MOT-101 · Lado acoplado")).not.toHaveTextContent("Sem leitura recente");
  });

  it("o filtro 'Só com problema' deixa só crítico e anômalo, crítico primeiro", async () => {
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Só com problema" }));
    const cartoes = within(regiaoSensores()).getAllByRole("button", { name: /^(MOT|CMP)-/ });
    expect(cartoes.map((c) => c.getAttribute("aria-label").slice(0, 7))).toEqual(["MOT-102", "CMP-201"]);
    await userEvent.click(screen.getByRole("button", { name: "Todos" }));
    expect(within(regiaoSensores()).getAllByRole("button", { name: /^(MOT|CMP)-/ })).toHaveLength(5);
  });
});

describe("detalhe do sensor", () => {
  it("abre sozinho no sensor crítico", async () => {
    await abrir();
    expect(await screen.findByRole("heading", { name: "MOT-102 · Lado acoplado" })).toBeInTheDocument();
    expect(cartao("MOT-102")).toHaveAttribute("aria-pressed", "true");
  });

  it("clicar num cartão abre o detalhe dele", async () => {
    await abrir();
    await userEvent.click(cartao("CMP-201"));
    expect(await screen.findByRole("heading", { name: "CMP-201 · Lado acoplado" })).toBeInTheDocument();
    expect(cartao("CMP-201")).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Padrão anômalo (score 0,73)")).toBeInTheDocument();
  });

  it("o nome do sensor no alerta também abre o detalhe", async () => {
    await abrir();
    const alertas = screen.getByRole("region", { name: /Alertas pendentes/ });
    await userEvent.click(within(alertas).getByRole("button", { name: "CMP-201 · Lado acoplado" }));
    expect(await screen.findByRole("heading", { name: "CMP-201 · Lado acoplado" })).toBeInTheDocument();
  });

  it("troca o gráfico entre RMS e curtose pelo teclado", async () => {
    await abrir();
    const rms = await screen.findByRole("button", { name: "RMS" });
    const curtose = screen.getByRole("button", { name: "Curtose" });
    expect(rms).toHaveAttribute("aria-pressed", "true");
    curtose.focus();
    await userEvent.keyboard("{Enter}");
    expect(curtose).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: /^Curtose: 3 leituras/ })).toBeInTheDocument();
  });

  it("sensor sem leituras mostra um estado vazio, sem quebrar", async () => {
    await abrir();
    await userEvent.click(cartao("MOT-101 · Lado livre"));
    expect(await screen.findByText("Este sensor ainda não tem leituras.")).toBeInTheDocument();
  });
});

describe("alertas", () => {
  it("reconhecer bloqueia o clique duplo, tira o alerta e confirma", async () => {
    let liberar;
    api.reconhecer.mockReturnValue(new Promise((r) => { liberar = r; }));
    await abrir();
    const botao = await screen.findByRole("button", { name: "Reconhecer alerta de MOT-102 · Lado acoplado" });
    api.alertasPendentes.mockResolvedValue({ ...ALERTAS, nao_reconhecidos: 1, alertas: ALERTAS.alertas.slice(1) });

    await userEvent.click(botao);
    expect(botao).toBeDisabled();
    expect(botao).toHaveTextContent("Reconhecendo…");
    await userEvent.click(botao);
    expect(api.reconhecer).toHaveBeenCalledTimes(1);

    await act(async () => liberar({}));
    expect(await screen.findByText("Alerta de MOT-102 · Lado acoplado reconhecido.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reconhecer alerta de MOT-102/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("1 alertas pendentes")).toBeInTheDocument();
  });

  it("se o reconhecimento falha, o alerta continua e o erro aparece", async () => {
    api.reconhecer.mockRejectedValue(new Error("HTTP 500"));
    await abrir();
    await userEvent.click(await screen.findByRole("button", { name: /Reconhecer alerta de MOT-102/ }));
    expect(await screen.findByText("Não foi possível reconhecer o alerta de MOT-102 · Lado acoplado. Tente de novo.")).toBeInTheDocument();
    expect(screen.getByText("HTTP 500")).not.toBeVisible(); // detalhe técnico fica recolhido
    expect(screen.getByRole("button", { name: /Reconhecer alerta de MOT-102/ })).toBeEnabled();
  });

  it("sem alertas, mostra um estado vazio positivo", async () => {
    api.alertasPendentes.mockResolvedValue({ total: 0, nao_reconhecidos: 0, alertas: [] });
    await abrir();
    expect(await screen.findByText("Nenhum alerta pendente.")).toBeInTheDocument();
  });
});

describe("tema e acessibilidade", () => {
  it("o botão de tema informa o estado e guarda a escolha", async () => {
    await abrir();
    const botao = screen.getByRole("button", { name: /Tema escuro/ });
    expect(botao).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(botao);
    expect(botao).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.tema).toBe("escuro");
    expect(localStorage.getItem("tema")).toBe("escuro");
  });

  it("tem link para pular direto ao conteúdo", async () => {
    await abrir();
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute("href", "#conteudo");
  });

  it("não tem violações de acessibilidade (axe-core, WCAG 2.1 A/AA)", async () => {
    const { container } = render(<App />);
    await screen.findByRole("heading", { name: "MOT-102 · Lado acoplado" });
    await screen.findByRole("img", { name: /^RMS:/ });
    const r = await axe.run(container, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      rules: { "color-contrast": { enabled: false } }, // o jsdom não calcula cores; contraste conferido no navegador
    });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});
