import { useCallback, useEffect, useState } from "react";
import * as api from "./api.js";
import { Faixa, Medida, Selo } from "./componentes.jsx";
import Grafico from "./Grafico.jsx";
import { useAtualizacao } from "./hooks.js";
import { LIM, hora, nomeSensor, tempoRelativo, textoModelo } from "./util.js";

const GRANDEZAS = [
  { id: "rms", rotulo: "RMS", unidade: "mm/s" },
  { id: "curtose", rotulo: "Curtose", unidade: "" },
];

export default function Detalhe({ sensor, ms, agora }) {
  const [leituras, setLeituras] = useState(null);
  const [erro, setErro] = useState(null);
  const [campo, setCampo] = useState("rms");

  useEffect(() => setLeituras(null), [sensor.sensor_id]);
  const carregar = useCallback(async () => {
    try {
      setLeituras(await api.historico(sensor.sensor_id));
      setErro(null);
    } catch (e) {
      setErro(e.message);
    }
  }, [sensor.sensor_id]);
  useAtualizacao(carregar, ms, sensor.sensor_id);

  const u = leituras?.[0];
  const modelo = u ? textoModelo(u.modelo) : null;
  const grandeza = GRANDEZAS.find((g) => g.id === campo);

  return (
    <section className="painel" aria-labelledby="titulo-detalhe" id="detalhe" tabIndex={-1}>
      <div className="painel-topo">
        <div>
          <p className="sobretitulo">Detalhe do sensor</p>
          <h2 id="titulo-detalhe">{nomeSensor(sensor)}</h2>
          <p className="nota">{sensor.ativo}</p>
        </div>
        {u && <Selo status={u.status_alerta} grande />}
      </div>

      {erro && !leituras && <Faixa tipo="erro" titulo="Não foi possível carregar o histórico">{erro}</Faixa>}
      {!leituras && !erro && <div className="esqueleto esqueleto-grafico" aria-busy="true" aria-label="Carregando histórico" />}
      {leituras && leituras.length === 0 && (
        <div className="vazio"><p>Este sensor ainda não tem leituras.</p></div>
      )}

      {u && (
        <>
          <div className={`diagnostico diagnostico-${u.status_alerta}`}>
            <div className="diagnostico-medidas">
              <Medida rotulo="RMS" valor={u.rms} unidade="mm/s" />
              <Medida rotulo="Curtose" valor={u.curtose} casas={1} />
              <Medida rotulo="Freq. de pico" valor={u.frequencia_pico} unidade="Hz" casas={0} />
              <Medida rotulo="Rotação" valor={u.rotacao_rpm} unidade="rpm" casas={0} />
            </div>
            <div className="diagnostico-texto">
              <h3>Regra (ISO 10816)</h3>
              <ul>{u.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
              <h3>Modelo preditivo</h3>
              <p className={u.modelo?.anomalia ? "modelo-alerta" : ""}>
                <strong>{modelo.titulo}</strong>
                {modelo.detalhe && <> — {modelo.detalhe}</>}
              </p>
              <p className="nota">
                Última leitura <time dateTime={u.timestamp} title={hora(u.timestamp)}>{tempoRelativo(u.timestamp, agora)}</time>
              </p>
            </div>
          </div>

          <div className="grafico-topo">
            <h3>Histórico</h3>
            <div className="segmentado" role="group" aria-label="Grandeza do gráfico">
              {GRANDEZAS.map((g) => (
                <button key={g.id} type="button" aria-pressed={campo === g.id} onClick={() => setCampo(g.id)}>
                  {g.rotulo}
                </button>
              ))}
            </div>
          </div>
          <Grafico leituras={leituras} campo={campo} titulo={grandeza.rotulo} unidade={grandeza.unidade} limites={LIM[campo]} />
          <details className="ajuda">
            <summary>Como ler este diagnóstico</summary>
            <p>
              A <strong>cor</strong> do sensor vem da regra de limiar (ISO 10816 adaptada): RMS ≥ 4,5 mm/s ou curtose ≥ 4 é
              atenção; RMS ≥ 7,1 ou curtose ≥ 8 é crítico. A regra não dá alarme falso, mas só avisa quando o limite é cruzado.
            </p>
            <p>
              O <strong>modelo preditivo</strong> (Isolation Forest, um por sensor) aprende o comportamento normal de cada
              máquina e marca leituras fora do padrão, mesmo abaixo dos limiares. No gráfico, elas aparecem com um anel. Ele
              antecipa a degradação, mas cerca de 1 em cada 4 avisos é falso: por isso não muda a cor nem gera alerta.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
