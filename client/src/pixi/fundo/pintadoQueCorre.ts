/**
 * O PINTADO QUE CORRE (27/12/2026): o campo, a cidade e os trilhos são desenhos do mapa inteiro, feitos aos pedaços; correr
 * com eles seria pintar pedaço novo a cada quadro. Então, quando o veículo parte, o LADRILHO do mesmo fundo entra por cima em
 * meio segundo e é ele que corre: só muda de lugar, nada é pintado. Quando para, o desenho grande volta como estava.
 */
import { Container } from 'pixi.js'
import type { DesenhoNoPalco, MovimentoDoFundo, PedidoDoDesenho } from './desenhoNoPalco'
import { criarFundoPintado, type OpcoesDoPintado } from './fundoPintado'
import { criarLadrilhoNoPalco } from './ladrilhoNoPalco'

/** Quanto o ladrilho leva para entrar ou sair, em segundos. */
const TROCA_S = 0.5

interface Opcoes extends OpcoesDoPintado {
  /** O veículo já vinha andando quando este desenho foi pedido: o ladrilho entra junto, sem mostrar o parado antes. */
  readonly viajando: () => boolean
}

export async function criarPintadoQueCorre(pedido: PedidoDoDesenho, { viajando, ...opcoes }: Opcoes): Promise<DesenhoNoPalco | null> {
  const doMapaInteiro = await criarFundoPintado(pedido, opcoes)
  if (doMapaInteiro === null) return null
  const pintado: DesenhoNoPalco = doMapaInteiro
  const nos = [new Container(), new Container()] as const
  for (const i of [0, 1] as const) nos[i].addChild(pintado.nos[i])
  const tintas: [readonly [number, number, number], readonly [number, number, number]] = [[1, 1, 1], [1, 1, 1]]
  let ladrilho: DesenhoNoPalco | null = null
  let pedindo = false
  let destruido = false
  /** De 0 (só o desenho grande) a 1 (só o ladrilho). */
  let troca = 0
  let ultimo: MovimentoDoFundo | null = null

  async function trazerOLadrilho(): Promise<void> {
    if (pedindo || ladrilho !== null) return
    pedindo = true
    const novo = await criarLadrilhoNoPalco(pedido, () => !destruido)
    if (novo === null) return
    if (destruido) return novo.destruir()
    ladrilho = novo
    // Na cópia que pinta por trás do mapa, o que fica na frente entra antes.
    nos[0].addChild(novo.nos[0])
    nos[1].addChildAt(novo.nos[1], 0)
    for (const i of [0, 1] as const) novo.tingir(i, tintas[i])
    if (ultimo !== null) novo.mover?.(ultimo)
    mostrar(false)
  }

  function mostrar(dePassagem: boolean): void {
    // A imagem exportada é a do fundo parado.
    const quanto = dePassagem || ladrilho === null ? 0 : troca
    for (const i of [0, 1] as const) {
      pintado.nos[i].visible = quanto < 1
      if (ladrilho === null) continue
      ladrilho.nos[i].visible = quanto > 0
      ladrilho.nos[i].alpha = quanto
    }
  }

  if (viajando()) {
    await trazerOLadrilho()
    troca = 1
  }

  return {
    nos,
    escuroDeFabrica: pintado.escuroDeFabrica,
    aceitar: (novo) => pintado.aceitar(novo),
    tingir(copia, tinta) {
      tintas[copia] = tinta
      pintado.tingir(copia, tinta)
      ladrilho?.tingir(copia, tinta)
    },
    mover(m) {
      ultimo = m
      const quer = m.viajando
      if (quer && ladrilho === null) {
        trazerOLadrilho().catch((erro: unknown) => {
          // Fica o desenho grande, parado: o mapa não pode cair por causa do fundo.
          console.error('[fundo] o ladrilho da viagem falhou', erro)
        })
      }
      if (ladrilho !== null) troca = Math.min(1, Math.max(0, troca + (quer ? m.dt : -m.dt) / TROCA_S))
      ladrilho?.mover?.(m)
      mostrar(false)
      return ladrilho !== null && (quer ? troca < 1 : troca > 0)
    },
    sincronizar(quadro) {
      mostrar(quadro.dePassagem)
      // Escondido atrás do ladrilho, o desenho grande não confere a tela nem pinta pedaço nenhum.
      if (quadro.dePassagem || troca < 1 || ladrilho === null) pintado.sincronizar(quadro)
      if (!quadro.dePassagem) ladrilho?.sincronizar(quadro)
    },
    prepararImagem: (quadro) => pintado.prepararImagem?.(quadro) ?? Promise.resolve(() => undefined),
    destruir() {
      destruido = true
      pintado.destruir()
      ladrilho?.destruir()
      for (const no of nos) no.destroy({ children: true })
    },
  }
}
