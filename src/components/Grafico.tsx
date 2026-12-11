import { moeda } from '@/lib/regras'

type Mes = { mes: string; recebido: number; aReceber: number }

const abreviado = (mes: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'short' }).format(new Date(`${mes}-01T00:00:00Z`)).replace('.', '')

/** Maior valor arredondado para cima em 1, 2 ou 5 × 10^n, para o eixo ter números redondos. */
function tetoDoEixo(maximo: number) {
  if (maximo <= 0) return 100
  const base = 10 ** Math.floor(Math.log10(maximo))
  return ([1, 2, 5, 10].map((f) => f * base).find((v) => v >= maximo) ?? maximo)
}

const L = 640
const A = 230
const MARGEM = { esq: 56, dir: 8, topo: 10, base: 28 }

/** Barras agrupadas por mês: recebido x a receber. SVG puro, segue o tema claro/escuro. */
export function GraficoMensal({ meses, atual }: { meses: Mes[]; atual: string }) {
  const teto = tetoDoEixo(Math.max(...meses.flatMap((m) => [m.recebido, m.aReceber])))
  const largura = (L - MARGEM.esq - MARGEM.dir) / meses.length
  const alturaUtil = A - MARGEM.topo - MARGEM.base
  const y = (v: number) => MARGEM.topo + alturaUtil * (1 - v / teto)
  const barra = largura * 0.36
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * teto)

  return (
    <figure className="card space-y-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">Recebido e a receber por mês</span>
        <span className="flex gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-1">
            <i className="inline-block size-3 rounded-sm bg-teal-600 dark:bg-teal-400" /> Recebido
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block size-3 rounded-sm bg-amber-500" /> A receber
          </span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" className="h-auto w-full" aria-label="Gráfico de barras com o valor recebido e a receber em cada mês">
        {marcas.map((v) => (
          <g key={v}>
            <line x1={MARGEM.esq} x2={L - MARGEM.dir} y1={y(v)} y2={y(v)} className="stroke-slate-200" strokeWidth={1} />
            <text x={MARGEM.esq - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-500 text-[11px]">
              {moeda(v).replace(/\u00a0/g, ' ').replace(',00', '')}
            </text>
          </g>
        ))}
        {meses.map((m, i) => {
          const x0 = MARGEM.esq + i * largura + largura / 2
          return (
            <g key={m.mes}>
              <title>{`${abreviado(m.mes)}/${m.mes.slice(2, 4)}: recebido ${moeda(m.recebido)}, a receber ${moeda(m.aReceber)}`}</title>
              <rect x={x0 - barra - 1} y={y(m.recebido)} width={barra} height={alturaUtil * (m.recebido / teto)} rx={2} className="fill-teal-600 dark:fill-teal-400" />
              <rect x={x0 + 1} y={y(m.aReceber)} width={barra} height={alturaUtil * (m.aReceber / teto)} rx={2} className="fill-amber-500" />
              <text x={x0} y={A - 8} textAnchor="middle" className={`text-[11px] ${m.mes === atual ? 'fill-teal-700 font-bold dark:fill-teal-300' : 'fill-slate-500'}`}>
                {abreviado(m.mes)}
              </text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
