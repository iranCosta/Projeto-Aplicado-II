// Peças pequenas e reutilizáveis da interface
import { estilo, LIM, numero } from "./util.js";

// Selo de status: ícone + texto (a cor nunca é o único sinal)
export function Selo({ status, grande = false }) {
  const e = estilo(status);
  return (
    <span className={`selo selo-${status || "SEM"}${grande ? " selo-grande" : ""}`}>
      <span aria-hidden="true" className="selo-icone">{e.icone}</span>
      {e.rotulo}
    </span>
  );
}

// Barra de RMS com as faixas da norma: mostra onde a leitura está em relação aos limiares
export function BarraRms({ valor }) {
  const [atencao, critico] = LIM.rms;
  const max = critico * 1.4;
  const pos = (v) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="barra" aria-hidden="true">
      <div className="barra-faixa faixa-normal" style={{ width: pos(atencao) }} />
      <div className="barra-faixa faixa-atencao" style={{ left: pos(atencao), width: `calc(${pos(critico)} - ${pos(atencao)})` }} />
      <div className="barra-faixa faixa-critico" style={{ left: pos(critico), right: 0 }} />
      {valor != null && <div className="barra-marcador" style={{ left: pos(valor) }} />}
    </div>
  );
}

// Valor com rótulo e unidade, em números tabulares
export function Medida({ rotulo, valor, unidade, casas = 2 }) {
  return (
    <div className="medida">
      <span className="medida-rotulo">{rotulo}</span>
      <span className="medida-valor">
        {numero(valor, casas)}
        {unidade && <small> {unidade}</small>}
      </span>
    </div>
  );
}

// Aviso em faixa (erro, atenção ou informação), com ação opcional
export function Faixa({ tipo = "erro", titulo, children, acao }) {
  return (
    <div className={`faixa faixa-${tipo}`} role={tipo === "erro" ? "alert" : "status"}>
      <div className="faixa-texto">
        <strong>{titulo}</strong>
        {children && <div>{children}</div>}
      </div>
      {acao}
    </div>
  );
}
