import { useCallback, useState } from "react";
import * as api from "./api.js";
import { Faixa, Selo } from "./componentes.jsx";
import { useAtualizacao } from "./hooks.js";
import { hora, nomeSensor, tempoRelativo } from "./util.js";

const LIMITE = 10;

// Fila de alertas pendentes. "Reconhecer" desabilita o botão enquanto envia (sem clique duplo),
// tira o alerta da lista e avisa por uma mensagem que o leitor de tela também lê.
export default function Alertas({ ms, agora, aoMudarTotal, aoAvisar, aoEscolherSensor }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null); // falha ao carregar a lista
  const [erroAcao, setErroAcao] = useState(null); // falha ao reconhecer
  const [enviando, setEnviando] = useState(() => new Set());

  const carregar = useCallback(async () => {
    try {
      const d = await api.alertasPendentes(LIMITE);
      setDados(d);
      setErro(null);
      aoMudarTotal?.(d.nao_reconhecidos);
    } catch (e) {
      setErro(e.message);
    }
  }, [aoMudarTotal]);
  useAtualizacao(carregar, ms);

  const reconhecer = async (a) => {
    setEnviando((s) => new Set(s).add(a.id));
    setErroAcao(null);
    try {
      await api.reconhecer(a.id);
      setDados((d) => {
        const total = Math.max(0, d.nao_reconhecidos - 1);
        aoMudarTotal?.(total);
        return { ...d, nao_reconhecidos: total, alertas: d.alertas.filter((x) => x.id !== a.id) };
      });
      aoAvisar?.(`Alerta de ${nomeSensor(a)} reconhecido.`);
      carregar();
    } catch (e) {
      setErroAcao({ texto: `Não foi possível reconhecer o alerta de ${nomeSensor(a)}. Tente de novo.`, tecnico: e.message });
    } finally {
      setEnviando((s) => {
        const n = new Set(s);
        n.delete(a.id);
        return n;
      });
    }
  };

  return (
    <section className="painel painel-alertas" aria-labelledby="titulo-alertas">
      <div className="painel-topo">
        <h2 id="titulo-alertas">Alertas pendentes</h2>
        {dados && <span className="contador" aria-label={`${dados.nao_reconhecidos} alertas pendentes`}>{dados.nao_reconhecidos}</span>}
      </div>

      {erro && !dados && (
        <Faixa tipo="erro" titulo="Não foi possível carregar os alertas">
          <details><summary>Detalhe técnico</summary><code>{erro}</code></details>
        </Faixa>
      )}
      {erro && dados && (
        <Faixa tipo="aviso" titulo="Lista possivelmente desatualizada">
          Sem comunicação com a API. Mostrando a última lista recebida.
        </Faixa>
      )}
      {erroAcao && (
        <Faixa tipo="erro" titulo={erroAcao.texto}>
          <details><summary>Detalhe técnico</summary><code>{erroAcao.tecnico}</code></details>
        </Faixa>
      )}
      {!dados && !erro && <div className="esqueleto esqueleto-lista" aria-busy="true" aria-label="Carregando alertas" />}

      {dados && dados.nao_reconhecidos === 0 && (
        <div className="vazio">
          <span aria-hidden="true" className="vazio-icone">✓</span>
          <p>Nenhum alerta pendente.</p>
        </div>
      )}

      {dados && dados.alertas.length > 0 && (
        <ul className={`lista-alertas${erro ? " velho" : ""}`}>
          {dados.alertas.map((a) => (
            <li key={a.id} className={`alerta alerta-${a.severidade}`}>
              <div className="alerta-topo">
                <Selo status={a.severidade} />
                <time dateTime={a.timestamp} title={hora(a.timestamp)}>{tempoRelativo(a.timestamp, agora)}</time>
              </div>
              <button type="button" className="link-sensor" onClick={() => aoEscolherSensor?.(a.sensor_id)}>
                {nomeSensor(a)}
              </button>
              <p className="alerta-msg">{a.mensagem}</p>
              <button
                type="button"
                className="botao botao-secundario"
                onClick={() => reconhecer(a)}
                disabled={enviando.has(a.id)}
                aria-label={`Reconhecer alerta de ${nomeSensor(a)}`}
              >
                {enviando.has(a.id) ? "Reconhecendo…" : "Reconhecer"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {dados && dados.nao_reconhecidos > dados.alertas.length && (
        <p className="nota">Mostrando os {dados.alertas.length} mais recentes de {dados.nao_reconhecidos}.</p>
      )}
    </section>
  );
}
