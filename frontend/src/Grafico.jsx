import { anomalo, estilo, horaCurta, numero } from "./util.js";

const W = 860, H = 320, M = { t: 24, r: 20, b: 36, l: 52 };

// Gráfico em SVG: linha, pontos coloridos pelo status, anel nas leituras que o modelo considera
// anômalas e linhas tracejadas nos limiares. Tem legenda visível e um resumo para leitor de tela.
export default function Grafico({ leituras, campo, titulo, unidade, limites }) {
  const dados = [...leituras].reverse().map((l) => ({ ...l, t: new Date(l.timestamp).getTime(), v: l[campo] }));
  if (dados.length < 1) return null;

  const t0 = dados[0].t, t1 = dados[dados.length - 1].t || t0 + 1;
  const vmax = Math.max(...dados.map((d) => d.v), limites[1]) * 1.1;
  const x = (t) => M.l + ((t - t0) / Math.max(t1 - t0, 1)) * (W - M.l - M.r);
  const y = (v) => H - M.b - (v / vmax) * (H - M.t - M.b);

  const yTicks = [0, 1, 2, 3, 4].map((i) => (vmax / 4) * i);
  const xTicks = [0, 1, 2, 3].map((i) => t0 + ((t1 - t0) / 3) * i);
  const linha = dados.map((d, i) => `${i ? "L" : "M"}${x(d.t).toFixed(1)},${y(d.v).toFixed(1)}`).join(" ");
  const nomesLim = [["Atenção", "var(--atencao-forte)"], ["Crítico", "var(--critico)"]];

  const ultimo = dados[dados.length - 1];
  const maximo = dados.reduce((m, d) => (d.v > m.v ? d : m), dados[0]);
  const nAnomalos = dados.filter(anomalo).length;
  const resumo =
    `${titulo}: ${dados.length} leituras de ${horaCurta(t0)} a ${horaCurta(t1)} UTC. ` +
    `Valor atual ${numero(ultimo.v)} ${unidade}, máximo ${numero(maximo.v)} ${unidade} às ${horaCurta(maximo.t)}. ` +
    `Limiares: atenção ${numero(limites[0], 1)}, crítico ${numero(limites[1], 1)}. ` +
    `${nAnomalos} leituras marcadas pelo modelo como anômalas.`;

  return (
    <figure className="figura-grafico">
      <svg viewBox={`0 0 ${W} ${H}`} className="grafico" role="img" aria-label={resumo}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} className="grade" />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" className="eixo">{numero(v, 1)}</text>
          </g>
        ))}
        {xTicks.map((t, i) => (
          // primeiro e último rótulos alinhados à borda, para não sair do gráfico
          <text key={t} x={x(t)} y={H - 12} className="eixo"
            textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}>{horaCurta(t)}</text>
        ))}
        <text x={M.l} y={14} className="eixo eixo-titulo">{titulo}{unidade ? ` (${unidade})` : ""} · horário UTC</text>
        {limites.map((v, i) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={nomesLim[i][1]} strokeWidth="2" strokeDasharray="6 4" />
            <text x={W - M.r} y={y(v) - 6} textAnchor="end" fill={nomesLim[i][1]} className="lim">
              {nomesLim[i][0]} · {numero(v, 1)}
            </text>
          </g>
        ))}
        <path d={linha} className="linha" />
        {dados.map((d) => (
          <g key={d.id ?? d.t}>
            {anomalo(d) && <circle cx={x(d.t)} cy={y(d.v)} r="9" className="anel" />}
            <circle cx={x(d.t)} cy={y(d.v)} r="4" fill={estilo(d.status_alerta).cor} className="ponto">
              <title>{`${horaCurta(d.t)} UTC · ${titulo} ${numero(d.v)} · ${estilo(d.status_alerta).rotulo}${anomalo(d) ? " · modelo: anômalo" : ""}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <figcaption className="legenda-grafico">
        <span><i className="leg-ponto" style={{ background: "var(--normal)" }} /> Normal</span>
        <span><i className="leg-ponto" style={{ background: "var(--atencao)" }} /> Atenção</span>
        <span><i className="leg-ponto" style={{ background: "var(--critico)" }} /> Crítico</span>
        <span><i className="leg-anel" /> Anômalo pelo modelo</span>
        <span><i className="leg-tracejado" /> Limiares da norma</span>
      </figcaption>
    </figure>
  );
}
