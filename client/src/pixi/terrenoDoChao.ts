import { Container, Graphics } from 'pixi.js'
import type { FloorPiece, MapData, PinceladaDeTextura, TexturaImportada } from '../types/map'
import { mapFloorClip } from '../lib/floorContour'
import { movimentoReduzido } from '../lib/movimento'
import type { Caixa } from '../lib/texturas'
import { MATERIAIS_DO_CHAO, ehChaoDeFundo, temMaterial } from '../lib/terrenoDoChao'
import { pedirTerreno } from '../lib/terrenoNoWorker'
import { criarPlataformasNoAr, temGradeVazada } from './ceu/plataformasNoAr'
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
 *
 * EMBAIXO DE TUDO (P35): a peça com `noFundo` vai para uma segunda faixa, igual a esta, que
 * quem monta o palco põe embaixo do Liso (`fundo`). Ela só nasce no mapa que tem uma.
 *
 * AS PLATAFORMAS NO AR (30/12/2026, `ceu/plataformasNoAr.ts`) encaixam aqui: a sombra e a lateral antes de tudo, na faixa de baixo, e a
 * grade vazada e a beira por cima do topo pintado. Quem mostra o terreno mostra as duas, e o mapa sem nenhuma não paga nada.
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
  mapa: EntradaDasTexturas['mapa'] & MapaComSalasNoTerreno & Partial<Pick<MapData, 'props' | 'regions' | 'drawings' | 'texturas'>>
  /** As peças de Chão que ESTA tela desenha (no jogador, as do recorte dele). */
  floor: FloorPiece[]
  importadas: readonly TexturaImportada[] | undefined
}

/** Onde a peça é pintada: acima das Texturas, ou embaixo de tudo (`noFundo`). */
export type FaixaDoTerreno = 'cima' | 'fundo'

export interface TerrenoDoChao {
  readonly camada: Container
  /** As peças de "embaixo de tudo": vai no palco antes do Chão Liso. Vazio enquanto o mapa não tem nenhuma. */
  readonly fundo: Container
  atualizar: (entrada: EntradaDoTerreno | null) => void
  /** O pedaço do mundo à vista (`vistaDaCamera`), como o das Texturas. */
  ajustarAVista: (vista: Caixa | null) => void
  /** A pintura desta entrada num contêiner NOVO (a imagem exportada); `null` = nada a pintar nesta faixa. */
  pintarAParte: (entrada: EntradaDoTerreno, faixa: FaixaDoTerreno) => Promise<Container | null>
  /** A mesma, para desenhar aos pedaços do mundo (o andar de baixo do editor, `andarDeBaixo/`). */
  pintarPorPartes: (entrada: EntradaDoTerreno, faixa: FaixaDoTerreno, opcoes: OpcoesPorPartes) => Promise<PinturaPorPartes | null>
  destruir: () => void
}

export interface OpcoesDoTerreno extends OpcoesDasTexturas {
  /** O mesmo aviso de `aoMudarVisibilidade`, da faixa de baixo. */
  aoMudarVisibilidadeDoFundo?: (visivel: boolean) => void
}

const semGradePorLista = new WeakMap<FloorPiece[], FloorPiece[]>()

/** O chão do pintor comum: a peça no ar com o piso de grade vazada fica de fora, porque o topo dela é pintado com a nuvem aparecendo. */
function semAGradeVazada(floor: FloorPiece[]): FloorPiece[] {
  if (!floor.some(temGradeVazada)) return floor
  let sem = semGradePorLista.get(floor)
  if (sem === undefined) {
    sem = floor.filter((p) => !temGradeVazada(p))
    semGradePorLista.set(floor, sem)
  }
  return sem
}

const faixasDoChao = new WeakMap<FloorPiece[], Readonly<Record<FaixaDoTerreno, FloorPiece[]>>>()
const SEM_PECAS: FloorPiece[] = []

/** O chão de cada faixa; o buraco vale nas duas. Sem peça nenhuma embaixo, a de cima é a própria lista. */
function chaoDaFaixa(floor: FloorPiece[], faixa: FaixaDoTerreno): FloorPiece[] {
  let partes = faixasDoChao.get(floor)
  if (partes === undefined) {
    partes = floor.some(ehChaoDeFundo) ? { cima: floor.filter((p) => !ehChaoDeFundo(p)), fundo: floor.filter((p) => ehChaoDeFundo(p) || p.op === 'subtract') } : { cima: floor, fundo: SEM_PECAS }
    faixasDoChao.set(floor, partes)
  }
  return partes[faixa]
}

/** Os passos desta entrada: na hora, ou a promessa do worker; `null` = nenhuma peça com material. */
function passosDaEntrada(entrada: EntradaDoTerreno): PinceladaDeTextura[] | Promise<PinceladaDeTextura[]> | null {
  if (!entrada.floor.some(temMaterial)) return null
  return pedirTerreno(entrada.floor, entrada.mapa.grid, mapFloorClip(entrada.mapa))
}

function entradaDasTexturas(entrada: EntradaDoTerreno, passos: PinceladaDeTextura[], faixa: FaixaDoTerreno): EntradaDasTexturas | null {
  if (passos.length === 0) return null
  // Embaixo de tudo não há sala para abrir: ela é pintada por cima.
  const salas = faixa === 'fundo' ? { passos: [], regioes: [] } : salasNoTerreno(entrada.mapa)
  // Sem desenhos nem outras salas: o balde do terreno é a área da forma, sem recorte.
  return { cena: entrada.cena, mapa: entrada.mapa, passos: [...passos, ...salas.passos], importadas: entrada.importadas, regioes: salas.regioes, desenhos: [] }
}

interface FaixaNoPalco {
  readonly camada: Container
  readonly atualizar: (entrada: EntradaDoTerreno | null) => void
  readonly ajustarAVista: (vista: Caixa | null) => void
  readonly pintarAParte: (entrada: EntradaDoTerreno) => Promise<Container | null>
  readonly pintarPorPartes: (entrada: EntradaDoTerreno, opcoes: OpcoesPorPartes) => Promise<PinturaPorPartes | null>
  readonly destruir: () => void
}

export function criarTerrenoDoChao(opcoes: OpcoesDoTerreno = {}): TerrenoDoChao {
  const { aoMudarVisibilidadeDoFundo, ...daDeCima } = opcoes
  // Cada faixa aparece com a pintura dela ou com as plataformas no ar, o que houver.
  const aVista = { cima: false, fundo: false, noAr: false }
  const avisar = (faixa: FaixaDoTerreno, mudar: () => void): void => {
    const antes = aVista[faixa] || aVista.noAr
    mudar()
    const agora = aVista[faixa] || aVista.noAr
    if (agora !== antes) (faixa === 'cima' ? opcoes.aoMudarVisibilidade : aoMudarVisibilidadeDoFundo)?.(agora)
  }
  const aoMudarA = (faixa: FaixaDoTerreno) => (visivel: boolean): void => avisar(faixa, () => { aVista[faixa] = visivel })
  const cima = criarFaixa('cima', { ...daDeCima, aoMudarVisibilidade: aoMudarA('cima') })
  const noAr = criarPlataformasNoAr({
    ticker: opcoes.palco?.ticker,
    aoMudarVisibilidade: (visivel) => {
      avisar('cima', () => {
        avisar('fundo', () => { aVista.noAr = visivel })
      })
      // A beira só fica no palco com o que mostrar: sem plataforma, por cima do terreno fica o tom liso da peça que acabou de nascer.
      if (visivel) cima.camada.addChild(noAr.cima)
      else noAr.cima.removeFromParent()
    },
  })
  const fundo = new Container()
  fundo.label = 'terrenoDoFundo'
  fundo.eventMode = 'none'
  fundo.addChild(noAr.baixo)
  let deBaixo: FaixaNoPalco | null = null
  let vista: Caixa | null = null
  const abrirADeBaixo = (): FaixaNoPalco => {
    if (deBaixo !== null) return deBaixo
    deBaixo = criarFaixa('fundo', { ...daDeCima, aoGerar: undefined, aoMudarVisibilidade: aoMudarA('fundo') })
    if (vista !== null) deBaixo.ajustarAVista(vista)
    // Logo acima das plataformas, e não no topo: esta faixa nasce tarde, e o que outro pôs aqui antes (as dunas da cidade) fica por cima dela.
    fundo.addChildAt(deBaixo.camada, fundo.getChildIndex(noAr.baixo) + 1)
    return deBaixo
  }
  const naFaixa = (entrada: EntradaDoTerreno, faixa: FaixaDoTerreno): EntradaDoTerreno => ({ ...entrada, floor: chaoDaFaixa(semAGradeVazada(entrada.floor), faixa) })
  const pintora = (faixa: FaixaDoTerreno, { floor }: EntradaDoTerreno): FaixaNoPalco | null => (faixa === 'cima' ? cima : floor.length === 0 ? null : abrirADeBaixo())
  return {
    camada: cima.camada,
    fundo,
    atualizar: (entrada) => {
      noAr.atualizar(entrada)
      cima.atualizar(entrada === null ? null : naFaixa(entrada, 'cima'))
      const embaixo = entrada === null ? null : naFaixa(entrada, 'fundo')
      if (embaixo !== null && embaixo.floor.length > 0) abrirADeBaixo().atualizar(embaixo)
      else deBaixo?.atualizar(null)
    },
    ajustarAVista: (agora) => {
      vista = agora
      noAr.ajustarAVista(agora)
      cima.ajustarAVista(agora)
      deBaixo?.ajustarAVista(agora)
    },
    pintarAParte: async (entrada, faixa) => {
      const dela = naFaixa(entrada, faixa)
      const pintada = (await pintora(faixa, dela)?.pintarAParte(dela)) ?? null
      const partes = noAr.pintarAParte(entrada)
      if (partes === null) return pintada
      // Na imagem, na mesma ordem do palco: embaixo a plataforma vem antes do chão, e em cima a beira vem depois.
      const [desta, daOutra] = faixa === 'cima' ? [partes.cima, partes.baixo] : [partes.baixo, partes.cima]
      daOutra.destroy({ children: true })
      const juntas = new Container()
      for (const no of faixa === 'cima' ? [pintada, desta] : [desta, pintada]) if (no !== null) juntas.addChild(no)
      return juntas
    },
    pintarPorPartes: async (entrada, faixa, opcoesDaPintura) => {
      const dela = naFaixa(entrada, faixa)
      return (await pintora(faixa, dela)?.pintarPorPartes(dela, opcoesDaPintura)) ?? null
    },
    destruir: () => {
      noAr.destruir()
      cima.destruir()
      deBaixo?.destruir()
      fundo.destroy()
    },
  }
}

function criarFaixa(faixa: FaixaDoTerreno, opcoes: OpcoesDasTexturas): FaixaNoPalco {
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
  camada.label = faixa === 'cima' ? 'terrenoDoChao' : 'terrenoDoFundo'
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
    pintor.atualizar(entradaDasTexturas(entrada, passos, faixa))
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
    const daEntrada = passos === null ? null : entradaDasTexturas(entrada, await passos, faixa)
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
