import { Container, Graphics, GraphicsContext } from 'pixi.js'
import type { FloorPiece, MapData, PinceladaDeTextura, TexturaImportada } from '../types/map'
import { mapFloorClip } from '../lib/floorContour'
import { pieceBounds } from '../lib/floorSdf'
import { movimentoReduzido } from '../lib/movimento'
import type { Caixa } from '../lib/texturas'
import { MATERIAIS_DO_CHAO, ehChaoDeFundo, temMaterial } from '../lib/terrenoDoChao'
import { pedirTerreno } from '../lib/terrenoNoWorker'
import { criarPlataformasNoAr, temGradeVazada } from './ceu/plataformasNoAr'
import { NADA_LEVADO, chaoLevado, juntar, seTocam, type ChaoLevado } from './chaoLevado'
import { pintarLisa, temBuracoDepois } from './chaoLiso'
import { LOGO_DEPOIS_MS, createTexturasRenderer, type EntradaDasTexturas, type OpcoesDasTexturas, type OpcoesPorPartes, type PinturaPorPartes } from './drawTexturas'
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
 * O CHÃO LEVADO (01/01/2027, `chaoLevado.ts`, só no editor, `naHora`): o que andou, girou ou saiu do mapa deixa o canto velho
 * no mesmo quadro das peças, por um furo na pintura que está na tela, e aparece liso no canto novo. Quem ficou e estava embaixo ou
 * em cima dele aparece liso no lugar, e a pintura nova toma o lugar de tudo.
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

/** Quanto a beira pintada passa da forma limpa, em casas: a ondulação e as pedras soltas (`lib/terrenoDoChao.ts`). */
const SOBRA_DA_BEIRA_EM_CASAS = 0.6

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

const tomDaPeca = (peca: FloorPiece): number | string | undefined => (peca.material === undefined ? undefined : tintaDoCaminho(peca.material))

interface CantoVelho {
  readonly mostrar: (levado: ChaoLevado, floor: readonly FloorPiece[], grade: number) => void
  readonly destruir: () => void
}

/** O furo que o chão levado deixa na `pintura`, e o que ficou dentro dele. */
function criarCantoVelho(camada: Container, pintura: Container): CantoVelho {
  const forma = new GraphicsContext()
  // Duas máscaras com a mesma forma: uma tira da pintura, a outra segura o que ficou dentro do furo.
  const [furo, janela] = [new Graphics(forma), new Graphics(forma)]
  const ficou = new Graphics()
  camada.addChildAt(ficou, camada.getChildIndex(pintura) + 1)
  let aberto = false
  const fechar = (): void => {
    if (!aberto) return
    aberto = false
    pintura.mask = null
    ficou.mask = null
    furo.removeFromParent()
    janela.removeFromParent()
    ficou.clear()
  }
  return {
    mostrar: ({ ids, deOnde }, floor, grade) => {
      if (deOnde.length === 0) {
        fechar()
        return
      }
      forma.clear()
      let area: ReturnType<typeof pieceBounds> | null = null
      for (const era of deOnde) {
        pintarLisa(furo, era, 0xffffff, SOBRA_DA_BEIRA_EM_CASAS * grade)
        area = juntar(area, pieceBounds(era))
      }
      ficou.clear()
      floor.forEach((peca, i) => {
        const tinta = tomDaPeca(peca)
        if (tinta === undefined || peca.op !== 'add' || peca.hidden === true || ids.has(peca.id) || !seTocam(area, pieceBounds(peca)) || temBuracoDepois(floor, i)) return
        pintarLisa(ficou, peca, tinta)
      })
      if (aberto) return
      aberto = true
      camada.addChild(furo, janela)
      pintura.setMask({ mask: furo, inverse: true })
      ficou.mask = janela
    },
    destruir: () => {
      fechar()
      furo.destroy()
      janela.destroy()
      ficou.destroy()
      forma.destroy()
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
    aoAssentar: (faltam) => {
      if (entregue === null) return
      naPintura = new Map(entregue.filter((p) => p.material === undefined || !faltam.has(p.material)).map((p) => [p.id, p]))
      acharOLevado()
      soltarLisos()
    },
  })
  /** As peças que ainda não têm pintura, lisas, por cima dela: a rua nova cruza as que já estavam lá. */
  const lisos = new Graphics()
  const camada = new Container()
  camada.label = faixa === 'cima' ? 'terrenoDoChao' : 'terrenoDoFundo'
  camada.eventMode = 'none'
  camada.addChild(pintor.camada, lisos)
  /** O canto velho do chão levado: um furo na pintura, e dentro dele, lisas, as peças que ficaram. Só no editor. */
  const canto = opcoes.naHora === true ? criarCantoVelho(camada, pintor.camada) : null
  let pintado = false
  let comLisos = false
  let visivel = false
  let floorDeAgora: readonly FloorPiece[] = []
  /** O chão da última conta que o pintor recebeu; `null` = ele ainda não recebeu nenhuma desta cena. */
  let entregue: readonly FloorPiece[] | null = null
  /** As peças como estão na pintura da tela. A que só mudou de forma ou de material segue com a de antes até a nova chegar. */
  let naPintura: ReadonlyMap<string, FloorPiece> = new Map()
  let levado: ChaoLevado = NADA_LEVADO
  let grade = 0
  let ultimoPedido = -Infinity
  /** A lista que está sendo contada agora: o mesmo chão pedido de novo (mudou outra coisa do mapa) não recomeça a conta. */
  let contando: { readonly floor: readonly FloorPiece[]; entrada: EntradaDoTerreno } | null = null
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

  const acharOLevado = () => {
    if (canto === null) return
    levado = chaoLevado(naPintura, floorDeAgora, (p) => p.op === 'add' && tomDaPeca(p) !== undefined)
    canto.mostrar(levado, floorDeAgora, grade)
  }

  const desenharLisos = () => {
    pararDeSair()
    if (comLisos) lisos.clear()
    comLisos = false
    // A que está por cima de uma levada também sai lisa: a grama que chega não cobre a rua que já passava ali.
    let chegada: ReturnType<typeof pieceBounds> | null = null
    floorDeAgora.forEach((peca, i) => {
      const tinta = tomDaPeca(peca)
      if (tinta === undefined || peca.op !== 'add' || peca.hidden === true) return
      const daLevada = levado.ids.has(peca.id)
      if (daLevada) chegada = juntar(chegada, pieceBounds(peca))
      else if (naPintura.has(peca.id) && !seTocam(chegada, pieceBounds(peca))) return
      if (peca.shape.kind !== 'corridor' && temBuracoDepois(floorDeAgora, i)) return
      pintarLisa(lisos, peca, tinta)
      comLisos = true
    })
    mostrar()
  }

  /** A pintura chegou embaixo: o tom liso das que já a têm esmaece. */
  const soltarLisos = () => {
    if (!comLisos || movimentoReduzido() || levado.ids.size > 0 || floorDeAgora.some((p) => temMaterial(p) && !naPintura.has(p.id))) {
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
    const cenaNova = (entrada?.cena ?? null) !== cenaPedida
    if (!cenaNova && entrada !== null && contando !== null && contando.floor === entrada.floor) {
      contando.entrada = entrada
      return
    }
    cancelar()
    contando = null
    versao += 1
    const minha = versao
    cenaPedida = entrada?.cena ?? null
    if (cenaNova) {
      entregue = null
      naPintura = new Map()
    }
    floorDeAgora = entrada?.floor ?? []
    grade = entrada?.mapa.grid ?? 0
    acharOLevado()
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
      const esta = { floor: entrada.floor, entrada }
      contando = esta
      passos.then(
        (contados) => {
          if (destruido || minha !== versao) return
          contando = null
          entregar(esta.entrada, contados)
        },
        (erro: unknown) => {
          if (contando === esta) contando = null
          console.warn('[terreno] a conta do contorno falhou', erro)
        },
      )
    }
    const maoParada = opcoes.naHora === true && performance.now() - ultimoPedido > ESPERA_DO_TERRENO_MS
    ultimoPedido = performance.now()
    if (cenaNova) pintar()
    else pendente = setTimeout(pintar, maoParada ? LOGO_DEPOIS_MS : ESPERA_DO_TERRENO_MS)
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
      canto?.destruir()
      pintor.destruir()
      lisos.destroy()
      camada.destroy()
    },
  }
}
