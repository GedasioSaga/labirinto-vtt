import { Container, Graphics } from 'pixi.js'
import type { FloorPiece, PinceladaDeTextura, TexturaImportada } from '../types/map'
import { mapFloorClip } from '../lib/floorContour'
import { movimentoReduzido } from '../lib/movimento'
import type { Caixa } from '../lib/texturas'
import { MATERIAIS_DO_CHAO, temMaterial } from '../lib/terrenoDoChao'
import { pedirTerreno } from '../lib/terrenoNoWorker'
import { pintarLisa, temBuracoDepois } from './chaoLiso'
import { createTexturasRenderer, type EntradaDasTexturas, type OpcoesDasTexturas, type OpcoesPorPartes, type PinturaPorPartes } from './drawTexturas'
import { salasNoTerreno, type MapaComSalasNoTerreno } from './entradasDaPintura'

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
 * A PEÇA QUE ACABOU DE NASCER, e o chão inteiro da cena que abre (P31, P45), não esperam
 * por nada: aparecem no tom liso do material até a pintura chegar, e a pintura entra por
 * baixo dele, que esmaece. Numa cidade grande ela leva segundos, e sem isto a rua nova
 * era um rasgo escuro e o mapa abria preto.
 */

export const ESPERA_DO_TERRENO_MS = 150

/** Quanto o tom liso leva para dar lugar à pintura pronta. */
const SAIDA_DO_LISO_MS = 250

/** O tom liso de um chão deste material; `undefined` = um que o painel não oferece. */
export function tintaDoCaminho(material: string): number | string | undefined {
  return MATERIAIS_DO_CHAO.find((m) => m.textura === material)?.amostra
}

export interface EntradaDoTerreno {
  /** Id da cena (com o piso): cena nova solta a pintura da anterior na hora. */
  cena: string
  /** O tamanho, e as salas que esta tela tem: a que abre o terreno sai dele (`salasNoTerreno`). */
  mapa: EntradaDasTexturas['mapa'] & MapaComSalasNoTerreno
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
  const salas = salasNoTerreno(entrada.mapa)
  // Sem desenhos nem outras salas: o balde do terreno é a área da forma, sem recorte.
  return { cena: entrada.cena, mapa: entrada.mapa, passos: [...passos, ...salas.passos], importadas: entrada.importadas, regioes: salas.regioes, desenhos: [] }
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
      soltarLisos()
    },
  })
  /** As peças que ainda não têm pintura, lisas, por cima dela: a rua nova cruza as que já estavam lá. */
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
  /** O quadro da saída do tom liso; `null` = ele está parado. */
  let saindo: number | null = null

  const mostrar = () => {
    const agora = pintado || comLisos
    if (agora === visivel) return
    visivel = agora
    opcoes.aoMudarVisibilidade?.(agora)
  }

  const pararDeSair = () => {
    if (saindo !== null) cancelAnimationFrame(saindo)
    saindo = null
    lisos.alpha = 1
  }

  const desenharLisos = () => {
    pararDeSair()
    if (comLisos) lisos.clear()
    comLisos = false
    floorDeAgora.forEach((peca, i) => {
      const tinta = peca.material === undefined ? undefined : tintaDoCaminho(peca.material)
      if (tinta === undefined || peca.op !== 'add' || peca.hidden === true || prontos.has(peca.id)) return
      if (peca.shape.kind !== 'corridor' && temBuracoDepois(floorDeAgora, i)) return
      pintarLisa(lisos, peca, tinta)
      comLisos = true
    })
    mostrar()
  }

  /** A pintura chegou embaixo: o tom liso das que já a têm esmaece. */
  const soltarLisos = () => {
    if (!comLisos || movimentoReduzido() || floorDeAgora.some((p) => temMaterial(p) && !prontos.has(p.id))) {
      desenharLisos()
      return
    }
    if (saindo !== null) return
    const comeco = performance.now()
    const passo = () => {
      const t = (performance.now() - comeco) / SAIDA_DO_LISO_MS
      if (t >= 1) {
        desenharLisos()
        return
      }
      lisos.alpha = 1 - t
      saindo = requestAnimationFrame(passo)
    }
    saindo = requestAnimationFrame(passo)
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
      pararDeSair()
      pintor.destruir()
      lisos.destroy()
      camada.destroy()
    },
  }
}
