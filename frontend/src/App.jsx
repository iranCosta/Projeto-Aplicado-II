import { useCallback, useEffect, useState } from "react";
import Alertas from "./Alertas.jsx";
import * as api from "./api.js";
import { BarraRms, Faixa, Medida, Selo } from "./componentes.jsx";
import Detalhe from "./Detalhe.jsx";
import { useAgora, useAtualizacao } from "./hooks.js";
import {
  ESTILO, POSICAO, anomalo, atrasada, estilo, hora, nomeSensor, numero, prioridade, sensorPadrao, tempoRelativo,
} from "./util.js";

export const ATUALIZAR_MS = 10000;

const reduzirMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Cartão de um sensor: é um botão (abre o detalhe) e mostra status, valores e avisos.
function Cartao({ s, selecionado, desatualizado, agora, aoEscolher }) {
  const semLeitura = s.leitura_id == null;
  const parado = !semLeitura && atrasada(s, agora);
  const classes = ["cartao", `cartao-${s.status_alerta || "SEM"}`, selecionado && "selecionado", desatualizado && "velho"]
    .filter(Boolean)
    .join(" ");
  // nome curto e ordenado para leitor de tela (começa pelo texto visível do cartão)
  const rotulo = [
    `${nomeSensor(s)}: ${estilo(s.status_alerta).rotulo}`,
    !semLeitura && `RMS ${numero(s.rms)} mm/s, curtose ${numero(s.curtose, 1)}`,
    parado && "sem leitura recente",
    anomalo(s) && "modelo: padrão anômalo",
  ].filter(Boolean).join(". ");
  return (
    <button type="button" className={classes} aria-pressed={selecionado} aria-label={rotulo}
      onClick={() => aoEscolher(s.sensor_id)}>
      <span className="cartao-topo">
        <span>
          <span className="cartao-tag">{s.tag}</span>
          <span className="cartao-sub">{POSICAO[s.posicao] || s.posicao}</span>
        </span>
        <Selo status={s.status_alerta} />
      </span>
      <span className="cartao-ativo">{s.ativo}</span>
      {semLeitura ? (
        <span className="cartao-vazio">Aguardando a primeira leitura</span>
      ) : (
        <>
          <span className="cartao-medidas">
            <Medida rotulo="RMS" valor={s.rms} unidade="mm/s" />
            <Medida rotulo="Curtose" valor={s.curtose} casas={1} />
          </span>
          <BarraRms valor={s.rms} />
        </>
      )}
      <span className="cartao-rodape">
        {!semLeitura && (
          <time dateTime={s.timestamp} title={hora(s.timestamp)} className={parado ? "atrasada" : ""}>
            {parado ? "⏱ Sem leitura recente · " : ""}
            {tempoRelativo(s.timestamp, agora)}
          </time>
        )}
        {anomalo(s) && <span className="etiqueta-modelo">◆ Modelo: padrão anômalo</span>}
      </span>
    </button>
  );
}

function Indicadores({ sensores, alertas }) {
  const n = (k) => sensores.filter((s) => s.status_alerta === k).length;
  const itens = [
    { chave: "CRITICO", rotulo: "Críticos", valor: n("CRITICO"), icone: ESTILO.CRITICO.icone },
    { chave: "ATENCAO", rotulo: "Em atenção", valor: n("ATENCAO"), icone: ESTILO.ATENCAO.icone },
    { chave: "NORMAL", rotulo: "Normais", valor: n("NORMAL"), icone: ESTILO.NORMAL.icone },
    { chave: "MODELO", rotulo: "Anômalos pelo modelo", valor: sensores.filter(anomalo).length, icone: "◆" },
    { chave: "ALERTAS", rotulo: "Alertas pendentes", valor: alertas ?? "…", icone: "●" },
  ];
  return (
    <ul className="indicadores" aria-label="Resumo">
      {itens.map((i) => (
        <li key={i.chave} className={`indicador indicador-${i.chave}${i.valor > 0 ? " ativo" : ""}`}>
          <span className="indicador-valor">{i.valor}</span>
          <span className="indicador-rotulo"><span aria-hidden="true">{i.icone}</span> {i.rotulo}</span>
        </li>
      ))}
    </ul>
  );
}

function Conexao({ estado, atualizadoEm, falhaDesde, agora }) {
  const textos = {
    carregando: "Conectando à API…",
    ok: `Ao vivo · atualizado ${tempoRelativo(atualizadoEm, agora)}`,
    falha: `Sem conexão desde ${falhaDesde ? hora(falhaDesde).slice(11) : "—"}`,
  };
  return (
    <span className={`conexao conexao-${estado}`} role="status">
      <span className="conexao-ponto" aria-hidden="true" />
      {textos[estado]}
    </span>
  );
}

export default function App() {
  const agora = useAgora();
  const [sensores, setSensores] = useState(null);
  const [falhaDesde, setFalhaDesde] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [erro, setErro] = useState(null);
  const [escolhido, setEscolhido] = useState(null);
  const [soProblemas, setSoProblemas] = useState(false);
  const [totalAlertas, setTotalAlertas] = useState(null);
  const [aviso, setAviso] = useState("");
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema || "claro");

  const carregar = useCallback(async () => {
    try {
      const lista = await api.statusSensores();
      setSensores(lista);
      setAtualizadoEm(new Date().toISOString());
      setFalhaDesde(null);
      setErro(null);
      setEscolhido((atual) => atual ?? lista[sensorPadrao(lista)]?.sensor_id ?? null);
    } catch (e) {
      setFalhaDesde((d) => d || new Date().toISOString());
      setErro(e.message);
    }
  }, []);
  useAtualizacao(carregar, ATUALIZAR_MS);

  // título da aba mostra quantos sensores pedem atenção (útil com a aba em segundo plano)
  useEffect(() => {
    const n = sensores?.filter((s) => s.status_alerta === "CRITICO" || s.status_alerta === "ATENCAO").length ?? 0;
    document.title = `${n ? `(${n}) ` : ""}Painel de Saúde dos Ativos — ArcelorMittal Tuper`;
  }, [sensores]);

  // a mensagem de confirmação some sozinha
  useEffect(() => {
    if (!aviso) return undefined;
    const id = setTimeout(() => setAviso(""), 4000);
    return () => clearTimeout(id);
  }, [aviso]);

  const escolher = (id) => {
    setEscolhido(id);
    document.getElementById("detalhe")?.scrollIntoView?.({ behavior: reduzirMovimento() ? "auto" : "smooth", block: "start" });
  };

  const alternarTema = () => {
    const novo = tema === "claro" ? "escuro" : "claro";
    document.documentElement.dataset.tema = novo;
    try {
      localStorage.setItem("tema", novo);
    } catch {
      /* sem armazenamento: só não persiste */
    }
    setTema(novo);
  };

  const estado = !sensores && !erro ? "carregando" : erro ? "falha" : "ok";
  const desatualizado = Boolean(falhaDesde && sensores);
  const sensorAtual = sensores?.find((s) => s.sensor_id === escolhido);
  const visiveis = (sensores || [])
    .filter((s) => !soProblemas || prioridade(s) < 2)
    .sort((a, b) => (soProblemas ? prioridade(a) - prioridade(b) : 0));

  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="topo">
        <div className="topo-marca">
          <h1>Painel de Saúde dos Ativos</h1>
          <p>ArcelorMittal Tuper · motores e compressores</p>
        </div>
        <div className="topo-acoes">
          <Conexao estado={estado} atualizadoEm={atualizadoEm} falhaDesde={falhaDesde} agora={agora} />
          <button type="button" className="botao botao-icone" onClick={alternarTema} aria-pressed={tema === "escuro"}>
            <span aria-hidden="true">{tema === "escuro" ? "☾" : "☀"}</span> <span className="texto-botao">Tema escuro</span>
          </button>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        {estado === "carregando" && (
          <div className="grade-cartoes" aria-busy="true" aria-label="Carregando sensores">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="esqueleto esqueleto-cartao" />)}
          </div>
        )}

        {!sensores && erro && (
          <Faixa
            tipo="erro"
            titulo="Não foi possível conectar à API"
            acao={<button type="button" className="botao" onClick={carregar}>Tentar agora</button>}
          >
            <p>Confira se a API está no ar (<code>uvicorn src.main:app</code>) e o endereço em <code>VITE_API_URL</code>: {api.API_URL}.
              No servidor gratuito, a primeira chamada pode levar cerca de 1 minuto.</p>
            <details><summary>Detalhe técnico</summary><code>{erro}</code></details>
          </Faixa>
        )}

        {sensores && (
          <>
            {desatualizado && (
              <Faixa
                tipo="aviso"
                titulo={`Sem comunicação com a API desde ${hora(falhaDesde).slice(11)}`}
                acao={<button type="button" className="botao" onClick={carregar}>Tentar agora</button>}
              >
                Os dados abaixo são os últimos recebidos ({tempoRelativo(atualizadoEm, agora)}) e podem estar desatualizados.
                Tentando de novo a cada {ATUALIZAR_MS / 1000} s.
              </Faixa>
            )}

            <Indicadores sensores={sensores} alertas={totalAlertas} />

            <div className="layout">
              <div className="coluna-principal">
                <section className="painel" aria-labelledby="titulo-ativos">
                  <div className="painel-topo">
                    <h2 id="titulo-ativos">Sensores</h2>
                    <div className="segmentado" role="group" aria-label="Filtrar sensores">
                      <button type="button" aria-pressed={!soProblemas} onClick={() => setSoProblemas(false)}>Todos</button>
                      <button type="button" aria-pressed={soProblemas} onClick={() => setSoProblemas(true)}>Só com problema</button>
                    </div>
                  </div>
                  {visiveis.length === 0 ? (
                    <div className="vazio">
                      <span aria-hidden="true" className="vazio-icone">✓</span>
                      <p>Nenhum sensor com problema agora.</p>
                    </div>
                  ) : (
                    <div className="grade-cartoes">
                      {visiveis.map((s) => (
                        <Cartao key={s.sensor_id} s={s} agora={agora} desatualizado={desatualizado}
                          selecionado={s.sensor_id === escolhido} aoEscolher={escolher} />
                      ))}
                    </div>
                  )}
                </section>

                {sensorAtual && <Detalhe sensor={sensorAtual} ms={ATUALIZAR_MS} agora={agora} />}
              </div>

              <aside className="coluna-lateral">
                <Alertas ms={ATUALIZAR_MS} agora={agora} aoMudarTotal={setTotalAlertas} aoAvisar={setAviso}
                  aoEscolherSensor={escolher} />
              </aside>
            </div>
          </>
        )}

        <p className="rodape">Dados simulados para demonstração. O alerta é apoio à decisão, não confirmação de falha.</p>
      </main>

      <div className="aviso-flutuante" role="status" aria-live="polite">
        {aviso && <span>{aviso}</span>}
      </div>
    </>
  );
}
