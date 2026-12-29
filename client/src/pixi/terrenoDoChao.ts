import { Container, Graphics } from 'pixi.js'
import type { FloorPiece, PinceladaDeTextura, TexturaImportada } from '../types/map'
import { mapFloorClip } from '../lib/floorContour'
import { pontosDoCorredor } from '../lib/floorSdf'
import type { Caixa } from '../lib/texturas'
import { MATERIAIS_DO_CHAO, temMaterial } from '../lib/terrenoDoChao'
import { pedirTerreno } from '../lib/terrenoNoWorker'
import { createTexturasRenderer, type EntradaDasTexturas, type OpcoesDasTexturas, type OpcoesPorPartes, type PinturaPorPartes } from './drawTexturas'

/**
 * TERRENO DO CHÃO no palco (`lib/terrenoDoChao.ts`): as peças de Chão com
 * material, numa faixa própria acima das Texturas e abaixo da luz do relevo
 * (`lib/camadas/ordem.ts`, `terrenoDoChao` no editor e `terrenoContainer` no
 * jogador). Pinta com o MESMO motor das Texturas (`drawTexturas.ts`): o
 * ladrilho da biblioteca (e os pedaços do Meio-Termo), visto por uma máscara
 * que aqui é a forma do material, com a beira nítida. Nada é desenhado por
 * quadro: a máscara nasce quando as peças mudam e fica parada.
 *
 * A forma sai de uma conta de contorno (`pedirTerreno`), feita num worker
 * (`lib/terrenoNoWorker.ts`, FX-CAMINHO2-062): enquanto a mão mexe numa peça,
 * ela espera `ESPERA_DO_TERRENO_MS` sem pedido novo antes de pedir; enquanto o
 * worker conta, a pintura de antes fica na tela (nada, na primeira vez), e a
 * nova entra quando ele volta. Resposta de pedido que já foi trocado por outro
 * não pinta. Troca de cena solta a pintura da anterior e pede na hora.
 *
 * O CAMINHO QUE ACABOU DE NASCER (P31) não espera por nada: aparece no tom liso do
 * material dele até a pintura chegar. Numa cidade grande ela leva segundos, e sem
 * isto a rua nova ficava um rasgo escuro no meio das casas.
 */

export const ESPERA_DO_TERRENO_MS = 150

/** O tom dos chãos de rua da cidade, visto de longe; os outros usam a amostra do painel. */
const TINTA_DA_RUA: Readonly<Record<string, number>> = { paralelepipedo: 0xa39d92, cascalho: 0xb9a888, 'terra-batida': 0xc2a06d, lajotas: 0xcfc8b8 }

/** O tom liso de um caminho deste material; `undefined` = um que o programa não conhece. */
export function tintaDoCaminho(material: string): number | string | undefined {
  return TINTA_DA_RUA[material] ?? MATERIAIS_DO_CHAO.find((m) => m.textura === material)?.amostra
}

export interface EntradaDoTerreno {
  /** Id da cena (com o piso): cena nova solta a pintura da anterior na hora. */
  cena: string
  mapa: EntradaDasTexturas['mapa']
  /** As peças de Chão que ESTA tela desenha (no jogador, as do recorte dele). */
  floor: FloorPiece[]
  importadas: readonly TexturaImportada[] | undefined
}

export interface TerrenoDoChao {
  readonly camada: Container
  atualizar: (entrada: EntradaDoTerreno | null) => void
  /** O pedaço do mundo à vista (`vistaDaCamera`), como o das Texturas. */
  ajustarAVista: (vista: Caixa | null) => void
  /** A pintura desta entrada num contêiner NOVO (a imagem exportada); `null` = nada a pintar. */
  pintarAParte: (entrada: EntradaDoTerreno) => Promise<Container | null>
  /** A mesma, para desenhar aos pedaços do mundo (o andar de baixo do editor, `andarDeBaixo/`). */
  pintarPorPartes: (entrada: EntradaDoTerreno, opcoes: OpcoesPorPartes) => Promise<PinturaPorPartes | null>
  destruir: () => void
}

/** Os passos desta entrada: na hora, ou a promessa do worker; `null` = nenhuma peça com material. */
function passosDaEntrada(entrada: EntradaDoTerreno): PinceladaDeTextura[] | Promise<PinceladaDeTextura[]> | null {
  if (!entrada.floor.some(temMaterial)) return null
  return pedirTerreno(entrada.floor, entrada.mapa.grid, mapFloorClip(entrada.mapa))
}

function entradaDasTexturas(entrada: EntradaDoTerreno, passos: PinceladaDeTextura[]): EntradaDasTexturas | null {
  if (passos.length === 0) return null
  // Sem salas nem desenhos: o balde do terreno é a área da forma, sem recorte.
  return { cena: entrada.cena, mapa: entrada.mapa, passos, importadas: entrada.importadas, regioes: [], desenhos: [] }
}

export function criarTerrenoDoChao(opcoes: OpcoesDasTexturas = {}): TerrenoDoChao {
  // A espera é daqui (antes da conta do contorno), não do pintor.
  const pintor = createTexturasRenderer({
    ...opcoes,
    esperaMs: 0,
    aoMudarVisibilidade: (agora) => {
      pintado = agora
      mostrar()
    },
    aoAssentar: () => {
      if (entregue === null) return
      prontos = new Set(entregue.map((p) => p.id))
      desenharLisos()
    },
  })
  /** Os caminhos que ainda não têm pintura, lisos, por cima dela: a rua nova cruza as que já estavam lá. */
  const lisos = new Graphics()
  const camada = new Container()
  camada.label = 'terrenoDoChao'
  camada.eventMode = 'none'
  camada.addChild(pintor.camada, lisos)
  let pintado = false
  let comLisos = false
  let visivel = false
  let floorDeAgora: readonly FloorPiece[] = []
  /** O chão da última conta que o pintor recebeu; `null` = ele ainda não recebeu nenhuma desta cena. */
  let entregue: readonly FloorPiece[] | null = null
  /** As peças que já têm pintura. A que só mudou de forma ou de material segue com a de antes até a nova chegar. */
  let prontos: ReadonlySet<string> = new Set()
  let pendente: ReturnType<typeof setTimeout> | null = null
  let cenaPedida: string | null = null
  let destruido = false
  /** Sobe a cada pedido: a resposta do worker de um pedido trocado por outro não pinta. */
  let versao = 0

  const mostrar = () => {
    const agora = pintado || comLisos
    if (agora === visivel) return
    visivel = agora
    opcoes.aoMudarVisibilidade?.(agora)
  }

  const desenharLisos = () => {
    if (comLisos) lisos.clear()
    comLisos = false
    for (const { id, op, shape, material } of floorDeAgora) {
      const tinta = material === undefined ? undefined : tintaDoCaminho(material)
      if (tinta === undefined || op !== 'add' || shape.kind !== 'corridor' || prontos.has(id)) continue
      const linha = pontosDoCorredor(shape)
      lisos.poly(linha.map(({ x, y }) => ({ x, y })), false)
      lisos.stroke({ width: Math.max(...linha.map((p) => p.width)), color: tinta, join: 'round', cap: 'round' })
      comLisos = true
    }
    mostrar()
  }

  const entregar = (entrada: EntradaDoTerreno, passos: PinceladaDeTextura[]) => {
    entregue = entrada.floor
    pintor.atualizar(entradaDasTexturas(entrada, passos))
  }

  const cancelar = () => {
    if (pendente !== null) clearTimeout(pendente)
    pendente = null
  }

  const atualizar = (entrada: EntradaDoTerreno | null) => {
    if (destruido) return
    cancelar()
    versao += 1
    const minha = versao
    const cenaNova = (entrada?.cena ?? null) !== cenaPedida
    cenaPedida = entrada?.cena ?? null
    if (cenaNova) {
      entregue = null
      prontos = new Set()
    }
    floorDeAgora = entrada?.floor ?? []
    desenharLisos()
    if (entrada === null || !entrada.floor.some(temMaterial)) {
      entregue = []
      pintor.atualizar(null)
      return
    }
    const pintar = () => {
      pendente = null
      if (destruido || minha !== versao) return
      const passos = passosDaEntrada(entrada)
      if (passos === null) return
      if (Array.isArray(passos)) {
        entregar(entrada, passos)
        return
      }
      // Cena nova contando no worker: a pintura da anterior não fica por cima do mapa novo.
      if (cenaNova) pintor.atualizar(null)
      passos.then(
        (contados) => {
          if (!destruido && minha === versao) entregar(entrada, contados)
        },
        (erro: unknown) => console.warn('[terreno] a conta do contorno falhou', erro),
      )
    }
    if (cenaNova) pintar()
    else pendente = setTimeout(pintar, ESPERA_DO_TERRENO_MS)
  }

  const entradaContada = async (entrada: EntradaDoTerreno): Promise<EntradaDasTexturas | null> => {
    const passos = passosDaEntrada(entrada)
    const daEntrada = passos === null ? null : entradaDasTexturas(entrada, await passos)
    return destruido ? null : daEntrada
  }

  return {
    camada,
    atualizar,
    ajustarAVista: (vista) => pintor.ajustarAVista(vista),
    pintarAParte: async (entrada) => {
      const daEntrada = await entradaContada(entrada)
      return daEntrada === null ? null : pintor.pintarAParte(daEntrada)
    },
    pintarPorPartes: async (entrada, opcoesDaPintura) => {
      const daEntrada = await entradaContada(entrada)
      return daEntrada === null ? null : pintor.pintarPorPartes(daEntrada, opcoesDaPintura)
    },
    destruir: () => {
      destruido = true
      cancelar()
      pintor.destruir()
      lisos.destroy()
      camada.destroy()
    },
  }
}
