import type { CSSProperties } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { tempoDePensar } from '../../regras/cassino/poquer/cegas'
import type { VisaoPoquer } from '../../regras/cassino/poquer/visao'
import { AnelDoTempo, type TempoDaVez } from './AnelDoTempo'
import { pecaDaCarta, pecaDaPlaca, type GuardarPeca } from './animacoesDoPoquer'
import { CostasDaCarta } from './cartaDoUno'
import { CartaFrancesa, nomeDaCartaFrancesa } from './cartaFrancesa'
import { emNumero, situacaoDoLugar } from './relatoDoPoquer'

/** O lugar de um jogador em volta da mesa: as duas cartas atrás da placa, o nome, as fichas e o que ele fez. */

/** Onde cada um senta, em % da sala, no sentido da mesa a partir da minha esquerda. A linha é o número de pessoas em volta. */
const EM_VOLTA: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[50, 10]],
  [[26, 11], [74, 11]],
  [[9, 42], [50, 10], [91, 42]],
  [[9, 46], [31, 10], [69, 10], [91, 46]],
  [[9, 50], [22, 11], [50, 10], [78, 11], [91, 50]],
  [[9, 62], [10, 30], [36, 10], [64, 10], [90, 30], [91, 62]],
  [[9, 64], [9, 35], [28, 10], [50, 10], [72, 10], [91, 35], [91, 64]],
  [[9, 66], [9, 38], [20, 10], [40, 10], [60, 10], [80, 10], [91, 38], [91, 66]],
]

/** O lugar de quem fica embaixo quando a tela só assiste. */
const EMBAIXO: readonly [number, number] = [50, 88]
/** Daqui para as bordas o lugar é dos lados, e a aposta dele fica ao lado; os outros são de cima, e ela fica embaixo. */
const DO_LADO = 15

export interface PostoNaMesa {
  lugar: number
  x: number
  y: number
  /** Onde ficam as fichas que ele pôs nesta rua. */
  aposta: { x: number; y: number }
}

/** Quem está em volta e onde. Quem joga nesta tela fica embaixo e não entra na lista. */
export function postosNaMesa(lugares: number, meuLugar: number | null): PostoNaMesa[] {
  const outros = Array.from({ length: lugares - 1 }, (_, i) => ((meuLugar ?? 0) + i + 1) % lugares)
  const postos = outros.map((lugar, i): PostoNaMesa => {
    const [x, y] = EM_VOLTA[outros.length]?.[i] ?? EMBAIXO
    const lado = x < DO_LADO || x > 100 - DO_LADO
    return { lugar, x, y, aposta: lado ? { x: x < 50 ? 23 : 77, y: y + (44 - y) * 0.2 } : { x: x + (50 - x) * 0.2, y: 27.5 } }
  })
  if (meuLugar === null) postos.push({ lugar: 0, x: EMBAIXO[0], y: EMBAIXO[1], aposta: { x: 50, y: 68 } })
  return postos
}

export const emPosto = (x: number, y: number): CSSProperties => ({ left: `${x}%`, top: `${y}%` })

function IconeDeRobo() {
  return (
    <svg className="pq-robo" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5v2.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path fill="currentColor" fillRule="evenodd" d="M4.2 4.6h7.6A1.7 1.7 0 0 1 13.5 6.3v5.4a1.7 1.7 0 0 1-1.7 1.7H4.2a1.7 1.7 0 0 1-1.7-1.7V6.3a1.7 1.7 0 0 1 1.7-1.7zM5.8 7.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm4.4 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z" />
    </svg>
  )
}

/** A marca de quem dá as cartas nesta mão: ela anda um lugar a cada mão. */
export function MarcaDoBotao() {
  return (
    <span className="pq-botao" title="Dá as cartas e fala por último nesta mão">
      <span aria-hidden="true">D</span>
      <span className="jm-so-leitor">Dá as cartas nesta mão</span>
    </span>
  )
}

export interface PropsDoLugarDoPoquer {
  visao: VisaoPoquer
  posto: PostoNaMesa
  nome: string
  robo: boolean
  caiu: boolean
  /** As duas cartas, se já dá para ver. */
  cartas: readonly string[] | null
  /** Esta tela já as via antes de a mão abrir: não há o que virar. */
  jaVistas: boolean
  /** As cartas da mão que ganhou; `null` = nada a destacar. */
  valem: ReadonlySet<string> | null
  tempo: TempoDaVez | undefined
  parada: boolean
  guardar: GuardarPeca
}

export function LugarDoPoquer({ visao, posto, nome, robo, caiu, cartas, jaVistas, valem, tempo, parada, guardar }: PropsDoLugarDoPoquer) {
  const { lugar, x, y } = posto
  const j = visao.jogadores[lugar]
  if (j === undefined) return null
  const daVez = visao.fase === 'apostando' && visao.fim === null && visao.vezDe === lugar
  const ganhou = visao.pagos.some((p) => p.vencedores.includes(lugar))
  const situacao = situacaoDoLugar(visao, lugar, robo, caiu)
  const abertas = cartas === null || cartas.length === 0 ? '' : `, cartas: ${cartas.map(nomeDaCartaFrancesa).join(' e ')}`
  return (
    <li className={classes('pq-lugar', j.colocacao !== null && 'pq-lugar--fora')} style={{ ...emPosto(x, y), left: `clamp(var(--pq-placa) / 2, ${x}%, 100% - var(--pq-placa) / 2)` }} aria-label={`${nome}${robo ? ', robô' : ''}: ${emNumero(j.fichas)} fichas${situacao === '' ? '' : `, ${situacao}`}${abertas}`}>
      {/* Largou, as cartas somem; quem largou e quis mostrar as põe de volta na mesa. */}
      <div className={classes('pq-cartas', j.situacao === 'largou' && j.cartas === null && 'pq-cartas--largou')} aria-hidden="true">
        {j.temCartas &&
          [0, 1].map((i) => {
            const carta = cartas?.[i]
            return (
              <span key={i} className={classes('pq-carta', carta !== undefined && valem !== null && (valem.has(carta) ? 'pq-carta--vale' : 'pq-carta--apagada'))} ref={(el) => guardar(pecaDaCarta(lugar, i), el)}>
                {carta === undefined ? <CostasDaCarta /> : <CartaFrancesa carta={carta} />}
                {carta !== undefined && !jaVistas && (
                  <span className="pq-verso">
                    <CostasDaCarta />
                  </span>
                )}
              </span>
            )
          })}
      </div>
      <div className={classes('un-placa pq-placa', (daVez || ganhou) && 'un-placa--vez', daVez && robo && !parada && 'pq-placa--pensa')} ref={(el) => guardar(pecaDaPlaca(lugar), el)}>
        <span className="pq-placa-topo">
          {robo && <IconeDeRobo />}
          <span className="un-placa-nome" title={robo ? `${nome}, robô` : nome}>
            {nome}
          </span>
          <span className="pq-placa-fichas">{emNumero(j.fichas)}</span>
        </span>
        <span className="un-placa-situacao">{situacao}</span>
        {visao.botao === lugar && <MarcaDoBotao />}
        {daVez && !robo && <AnelDoTempo tempo={tempo} totalMs={tempoDePensar(visao.opcoes)} parada={parada} />}
      </div>
    </li>
  )
}
