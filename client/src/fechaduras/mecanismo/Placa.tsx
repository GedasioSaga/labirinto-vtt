import type { QuadroDoGiro } from './giro'
import { DENTES, RAIO, type Peca, type QuadroVisivel, type Tamanho } from './logica'

/**
 * A PLACA DO MECANISMO, só desenho (SVG puro, sem estado): a tela viva gira
 * as engrenagens escrevendo o `transform` dos grupos `data-giro` (o mesmo
 * `amostrarGiro` do gráfico), e a folha de contato desenha esta mesma placa
 * em quadros parados (`giro`).
 */

/** Pixels do viewBox por unidade (o espaço entre eixos). */
export const U = 100
const MARGEM = 80
/** Espaço à direita da trava para o ferrolho correr. */
const FOLGA_DO_FERROLHO = 90
/** O ferrolho sai do batente para a esquerda (negativo) quando a trava solta. */
export const CURSO_DO_FERROLHO = -46
const ALTURA_DO_DENTE = 0.075
/** Pixels por unidade no ícone da bandeja: a grande cabe em ~47 px, a pequena fica com ~17 px. */
const PIXELS_DO_ICONE = 30

/** O retângulo da placa começa a tantos pixels da beira do viewBox. */
export const BORDA_DA_PLACA = 6
/** Respiro entre o que gira e a borda da placa. */
const RESPIRO = 6
/** A sombra da engrenagem: raio + 3, deslocada (3, 5). */
const ALCANCE_DA_SOMBRA = 9
/** O punho da manivela: centro a raio + 22, raio 10; no giro ele passa por todos os lados. */
const ALCANCE_DO_BRACO = 32
/** A seta do sentido em volta da trava: raio + 20 e a ponta. */
const ALCANCE_DA_SETA = 30
/** O batente do ferrolho: começa a raio + 46 da trava e tem 14 de largura. */
const ALCANCE_DO_BATENTE = 60

/** As medidas da placa e onde fica o eixo (0, 0): as margens crescem com a maior engrenagem do quadro. */
export interface MedidasDaPlaca {
  largura: number
  altura: number
  esquerda: number
  cima: number
}

type QuadroDaPlaca = Pick<QuadroVisivel, 'colunas' | 'linhas' | 'manivela' | 'trava' | 'pecas' | 'encaixe' | 'eixos'>

/** O maior alcance de uma engrenagem de bronze ou da peça que falta, com a sombra. */
function alcanceDoBronze(q: QuadroDaPlaca): number {
  const tamanhos = [...q.pecas.map((p) => p.tamanho), ...(q.encaixe === null ? [] : [q.encaixe.tamanho])]
  return Math.max(0, ...tamanhos.map((t) => (RAIO[t] + ALTURA_DO_DENTE / 2) * U + ALCANCE_DA_SOMBRA))
}

/**
 * A margem de cada lado cresce com o que gira perto dela (a manivela grande
 * com o braço, a trava grande com a seta, a maior engrenagem da bandeja): o
 * print do gate de 30/11 21:03 mostrou a manivela e a seta da trava passando
 * da borda de cima e da esquerda com a margem fixa de 80.
 */
export function medidasDaPlaca(q: QuadroDaPlaca): MedidasDaPlaca {
  const folga = BORDA_DA_PLACA + RESPIRO
  const manivela = RAIO[q.manivela.tamanho] * U + ALCANCE_DO_BRACO
  const rTrava = RAIO[q.trava.tamanho] * U
  const bronze = alcanceDoBronze(q)
  // A manivela mora na coluna 0; os eixos livres começam na coluna 1.
  const esquerda = Math.ceil(Math.max(MARGEM, manivela + folga, bronze + folga - U))
  const vertical = Math.ceil(Math.max(MARGEM, manivela + folga, rTrava + ALCANCE_DA_SETA + folga, bronze + folga))
  const direita = Math.ceil(Math.max(MARGEM + FOLGA_DO_FERROLHO, rTrava + ALCANCE_DO_BATENTE + folga, rTrava + ALCANCE_DA_SETA + folga))
  return { largura: esquerda + (q.colunas - 1) * U + direita, altura: 2 * vertical + (q.linhas - 1) * U, esquerda, cima: vertical }
}

export function pontoDoEixo(medidas: Pick<MedidasDaPlaca, 'esquerda' | 'cima'>, col: number, lin: number): { x: number; y: number } {
  return { x: medidas.esquerda + col * U, y: medidas.cima + lin * U }
}

/** Um círculo do que a placa desenha, no pior giro (a prova de que tudo cabe na borda). */
export interface CirculoNaPlaca {
  oQue: string
  x: number
  y: number
  raio: number
}

export function circulosDaPlaca(q: QuadroDaPlaca, medidas: MedidasDaPlaca): CirculoNaPlaca[] {
  const manivela = pontoDoEixo(medidas, q.manivela.eixo.col, q.manivela.eixo.lin)
  const trava = pontoDoEixo(medidas, q.trava.eixo.col, q.trava.eixo.lin)
  const rTrava = RAIO[q.trava.tamanho] * U
  const bronze = alcanceDoBronze(q)
  const livres = [...q.eixos, ...(q.encaixe === null ? [] : [q.encaixe.eixo])]
  return [
    { oQue: 'manivela com o braço', ...manivela, raio: RAIO[q.manivela.tamanho] * U + ALCANCE_DO_BRACO },
    { oQue: 'trava com a seta', ...trava, raio: rTrava + ALCANCE_DA_SETA },
    { oQue: 'batente do ferrolho', x: trava.x + rTrava + ALCANCE_DO_BATENTE, y: trava.y, raio: 0 },
    ...livres.map((e) => ({ oQue: `a maior engrenagem no eixo ${e.id}`, ...pontoDoEixo(medidas, e.col, e.lin), raio: bronze })),
  ]
}

/** Meio passo de dente nos eixos ímpares: assim o dente de um entra no vão do vizinho, em qualquer direção. */
export function faseDoEixo(col: number, lin: number, tamanho: Tamanho): number {
  return (col + lin) % 2 === 0 ? 0 : 180 / DENTES[tamanho]
}

const caminhos = new Map<Tamanho, string>()

/** O contorno dentado: dente trapezoidal, raio primitivo no meio da altura do dente. */
export function caminhoDaEngrenagem(tamanho: Tamanho): string {
  const pronto = caminhos.get(tamanho)
  if (pronto !== undefined) return pronto
  const n = DENTES[tamanho]
  const passo = (2 * Math.PI) / n
  const fora = (RAIO[tamanho] + ALTURA_DO_DENTE / 2) * U
  const dentro = (RAIO[tamanho] - ALTURA_DO_DENTE / 2) * U
  const pontos: string[] = []
  for (let k = 0; k < n; k++) {
    const c = k * passo
    for (const [r, a] of [
      [dentro, c - 0.27 * passo],
      [fora, c - 0.13 * passo],
      [fora, c + 0.13 * passo],
      [dentro, c + 0.27 * passo],
    ]) pontos.push(`${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`)
  }
  const d = `M${pontos.join('L')}Z`
  caminhos.set(tamanho, d)
  return d
}

export type Material = 'bronze' | 'ferro' | 'aco' | 'peca'

interface EngrenagemProps {
  medidas: MedidasDaPlaca
  id: string
  col: number
  lin: number
  tamanho: Tamanho
  material: Material
  angulo: number
  /** Só a manivela: o braço e o punho giram junto. */
  braco?: boolean
  bate?: boolean
}

function Engrenagem({ medidas, id, col, lin, tamanho, material, angulo, braco = false, bate = false }: EngrenagemProps) {
  const { x, y } = pontoDoEixo(medidas, col, lin)
  const fase = faseDoEixo(col, lin, tamanho)
  const r = RAIO[tamanho] * U
  return (
    <g className={`fch-mec__engrenagem fch-mec__engrenagem--${material}${bate ? ' fch-mec__engrenagem--bate' : ''}`} transform={`translate(${x} ${y})`}>
      <circle className="fch-mec__sombra" r={r + 3} cx={3} cy={5} />
      <g className="fch-mec__gira" data-giro={id} data-fase={fase} transform={`rotate(${(fase + angulo).toFixed(3)})`}>
        <path className="fch-mec__dentes" d={caminhoDaEngrenagem(tamanho)} />
        {tamanho > 1 && [0, 120, 240].map((a) => <circle key={a} className="fch-mec__furo" r={r * 0.17} cx={r * 0.52 * Math.cos((a * Math.PI) / 180)} cy={r * 0.52 * Math.sin((a * Math.PI) / 180)} />)}
        {braco && (
          <>
            <rect className="fch-mec__braco" x={-6} y={-r - 26} width={12} height={r + 26} rx={6} />
            <circle className="fch-mec__punho" cy={-r - 22} r={10} />
          </>
        )}
        <circle className="fch-mec__cubo" r={Math.max(7, r * 0.22)} />
      </g>
    </g>
  )
}

export interface PlacaProps {
  quadro: QuadroVisivel
  /** `eixo -> peça`. */
  postas: Readonly<Record<string, string>>
  pecaPosta: boolean
  /** Quadro parado do giro (folha de contato); ausente = tudo em 0 e a tela viva gira por fora. */
  giro?: QuadroDoGiro
  /** Eixo da engrenagem que bateu agora (pisca). */
  bateu?: string | null
}

function tamanhoDe(pecas: readonly Peca[], id: string): Tamanho | undefined {
  return pecas.find((p) => p.id === id)?.tamanho
}

/** A seta curva do sentido em que a trava solta (horário ou anti-horário). */
function SetaDoSentido({ x, y, r, sentido }: { x: number; y: number; r: number; sentido: 1 | -1 }) {
  const raio = r + 20
  const ini = sentido === 1 ? -150 : -30
  const fim = sentido === 1 ? -30 : -150
  const p = (graus: number) => ({ x: x + raio * Math.cos((graus * Math.PI) / 180), y: y + raio * Math.sin((graus * Math.PI) / 180) })
  const a = p(ini)
  const b = p(fim)
  // Ponta da seta: tangente ao arco no fim, no sentido do giro (y para baixo: ângulo crescente = horário).
  const rad = (fim * Math.PI) / 180
  const dir = { x: -Math.sin(rad) * sentido, y: Math.cos(rad) * sentido }
  const nor = { x: Math.cos(rad), y: Math.sin(rad) }
  const tip = { x: b.x + dir.x * 7, y: b.y + dir.y * 7 }
  const c1 = { x: b.x - dir.x * 5 + nor.x * 7, y: b.y - dir.y * 5 + nor.y * 7 }
  const c2 = { x: b.x - dir.x * 5 - nor.x * 7, y: b.y - dir.y * 5 - nor.y * 7 }
  return (
    <g className="fch-mec__seta" aria-hidden="true">
      <path d={`M${a.x.toFixed(1)},${a.y.toFixed(1)} A${raio},${raio} 0 0 ${sentido === 1 ? 1 : 0} ${b.x.toFixed(1)},${b.y.toFixed(1)}`} />
      <path className="fch-mec__ponta" d={`M${tip.x.toFixed(1)},${tip.y.toFixed(1)} L${c1.x.toFixed(1)},${c1.y.toFixed(1)} L${c2.x.toFixed(1)},${c2.y.toFixed(1)}Z`} />
    </g>
  )
}

export function Placa({ quadro, postas, pecaPosta, giro, bateu = null }: PlacaProps) {
  const medidas = medidasDaPlaca(quadro)
  const { largura, altura } = medidas
  const angulo = (id: string) => giro?.angulos[id] ?? 0
  const trava = pontoDoEixo(medidas, quadro.trava.eixo.col, quadro.trava.eixo.lin)
  const rTrava = RAIO[quadro.trava.tamanho] * U
  const enc = quadro.encaixe
  return (
    <svg className="fch-mec__svg" viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Placa do mecanismo: ${quadro.eixos.length} eixos livres, a manivela à esquerda e a trava à direita.`}>
      <rect className="fch-mec__placa" x={BORDA_DA_PLACA} y={BORDA_DA_PLACA} width={largura - 2 * BORDA_DA_PLACA} height={altura - 2 * BORDA_DA_PLACA} rx={14} />
      {[
        [22, 22],
        [largura - 22, 22],
        [22, altura - 22],
        [largura - 22, altura - 22],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} className="fch-mec__rebite" cx={cx} cy={cy} r={5} />
      ))}
      {/* O ferrolho: entra no batente da porta; recolhe para a esquerda quando a trava solta. */}
      <g className="fch-mec__ferrolho" data-ferrolho="" transform={`translate(${((giro?.ferrolho ?? 0) * CURSO_DO_FERROLHO).toFixed(2)} 0)`}>
        <rect x={trava.x} y={trava.y - 9} width={rTrava + 54} height={18} rx={4} />
      </g>
      <rect className="fch-mec__batente" x={trava.x + rTrava + 46} y={trava.y - 16} width={14} height={32} rx={3} />
      {quadro.eixos.map((e) => {
        const { x, y } = pontoDoEixo(medidas, e.col, e.lin)
        return <circle key={e.id} className="fch-mec__eixo" cx={x} cy={y} r={7} />
      })}
      {enc !== null && !pecaPosta && (() => {
        const { x, y } = pontoDoEixo(medidas, enc.eixo.col, enc.eixo.lin)
        return <circle className="fch-mec__encaixe" cx={x} cy={y} r={RAIO[enc.tamanho] * U} />
      })()}
      <SetaDoSentido x={trava.x} y={trava.y} r={rTrava} sentido={quadro.trava.sentido} />
      <Engrenagem medidas={medidas} id="trava" col={quadro.trava.eixo.col} lin={quadro.trava.eixo.lin} tamanho={quadro.trava.tamanho} material="aco" angulo={angulo('trava')} />
      <Engrenagem medidas={medidas} id="manivela" col={quadro.manivela.eixo.col} lin={quadro.manivela.eixo.lin} tamanho={quadro.manivela.tamanho} material="ferro" angulo={angulo('manivela')} braco />
      {Object.entries(postas).map(([eixoId, pecaId]) => {
        const eixo = quadro.eixos.find((e) => e.id === eixoId)
        const tamanho = tamanhoDe(quadro.pecas, pecaId)
        if (eixo === undefined || tamanho === undefined) return null
        return <Engrenagem medidas={medidas} key={pecaId} id={eixoId} col={eixo.col} lin={eixo.lin} tamanho={tamanho} material="bronze" angulo={angulo(eixoId)} bate={bateu === eixoId} />
      })}
      {enc !== null && pecaPosta && <Engrenagem medidas={medidas} id={enc.eixo.id} col={enc.eixo.col} lin={enc.eixo.lin} tamanho={enc.tamanho} material="peca" angulo={angulo(enc.eixo.id)} />}
    </svg>
  )
}

/** O ícone da engrenagem na bandeja e no fantasma do arrasto. */
export function IconeDaEngrenagem({ tamanho, material = 'bronze' }: { tamanho: Tamanho; material?: Material }) {
  const r = (RAIO[tamanho] + ALTURA_DO_DENTE / 2) * U
  return (
    <svg className={`fch-mec__icone fch-mec__engrenagem--${material}`} viewBox={`${-r - 2} ${-r - 2} ${2 * r + 4} ${2 * r + 4}`} aria-hidden="true" style={{ width: `${(RAIO[tamanho] + ALTURA_DO_DENTE / 2) * 2 * PIXELS_DO_ICONE}px` }}>
      <path className="fch-mec__dentes" d={caminhoDaEngrenagem(tamanho)} />
      <circle className="fch-mec__cubo" r={Math.max(7, RAIO[tamanho] * U * 0.22)} />
    </svg>
  )
}
