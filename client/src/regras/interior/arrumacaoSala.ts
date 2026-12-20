import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo } from './arranjo'
import { novoEstado, pecaNoMundo, puxaoAteAFace, type AjusteNaParede, type Colocada, type PecaPosta } from './colocacao'
import { ALVO_DA_SALA, DENSIDADE_DA_SALA, LADO_DO_MEIO_GRANDE, LUGARES_DA_SALA, MEIO_ANDA_ATE, MEIO_LIVRE, PASSAGEM_ATRAS, type FaixaDaSala, type OpcoesDaSalaDeEstar } from './ganchosDaSala'
import { LADOS, OPOSTO, type GradeDaSala, type Lado } from './gradeDaSala'
import type { ArrumacaoDaSala, VarianteDoInterior } from './modelos'
import { conferirNoMundo, empurrarAFila } from './naFace'
import { chegaNoMundo } from './salaNoMundo'
import { casaLocal, emGrupo, pegadaLocal, por, temEncosto, type PontoLocal, type Salao } from './salao'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA SALA DE ESTAR (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). Na sala retangular, a
 * sala de estar sai por uma das 4 arrumações típicas de `docs/design/referencias-casas/sala-de-estar.md` §2, a da
 * época e da riqueza, com as regras com número da §4 (S1 a S13) e a densidade da §6:
 *   - A `fogoPobre` (medieval pobre): a lareira no meio de uma parede com a boca livre, a lenha ao lado, o banco e as
 *     banquetas virados para o fogo, a mesa pequena encostada com uma cadeira, a arca, os potes e o cesto nas paredes;
 *   - B `solar` (medieval médio e rico): a lareira no meio da parede, 2 assentos sobre o tapete virados para ela, o
 *     banco de encosto numa parede lateral, a mesa junto da parede (no rico, a comprida paralela a ela com o dono de
 *     costas para a parede e a frente livre), o aparador e a arca encostados, e o meio do piso livre;
 *   - C `modernaPobre`: o sofá encostado na parede comprida, a poltrona no canto, a mesa encostada com uma cadeira,
 *     armário e estante nas paredes;
 *   - D `conversa` (moderna média e rica): a lareira no meio da parede, o sofá de frente para ela e as poltronas dos
 *     lados em U (no rico, o par espelhado), o tapete embaixo, estante, aparador e piano de costas nas paredes, a planta
 *     no canto e a cadeira que sobra encostada.
 * Tudo no quadro LOCAL de `salao.ts` (o norte é a parede do foco) e em posição de verdade: cada peça confere a sua
 * pegada contra a face das paredes, a boca do fogo, o meio livre, a passagem atrás do sofá e as outras peças; o bloco
 * de casas é o que a pegada toca, então a conta de ligação do `tentar` é a mesma que a pessoa do jogo anda. O que a
 * referência pede e o catálogo não tem fica em `ganchosDaSala.ts`. Sem lugar em nenhuma parede, `null`: o arranjo
 * peça a peça de sempre.
 */

/** A sala em que a arrumação vale: lado menor, área máxima (acima, é a Casa inteira) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 96
const SALA_NA_CAIXA = 0.85
/** S3: o centro do assento do grupo a esta distância do meio da boca (a regra diz 1,5-2,5; a margem é da face). */
const DO_FOCO: readonly [number, number] = [1.6, 2.4]
/** A boca livre na frente do foco (regra 7 de `objetos-e-paredes.md`; S7 pede 1 casa até o tapete). */
const BOCA = 1
/** A peça de até isto de pegada (casas²) é pequena: chega-se a ela também pelos lados (regra 12 de `objetos-e-paredes.md`). */
const AREA_PEQUENA = 0.6
/** S7: o tapete a esta distância das paredes e da boca. */
const TAPETE_DA_PAREDE = 0.55
const TAPETE_DA_BOCA = 1.05
/** Regra 8 da taverna: a cadeira a esta folga da beira da mesa. */
const FOLGA_DA_CADEIRA = 0.12
/** S12: a mesa comprida do rico com as costas a esta distância da parede (as cadeiras do dono entre as duas). */
const MESA_DO_DONO = 0.7
/** Da peça de canto à parede do lado, para não entrar no corpo dela. */
const FOLGA_DO_CANTO = 0.03
/** Menos que isto de sobreposição não conta (a peça encostada na outra). */
const TOCA = 1e-3
/** S4: o centro do assento do braço do U a até isto (mais a meia largura dele) do eixo do foco. */
const MEIO_DO_U = 1.15
/** S3: o assento a até isto do meio da boca e virado para ela (o cosseno, `OLHAR`) é do grupo do foco. */
const OLHA_O_FOCO = 3.6
const OLHAR = 0.5
/** Quantas voltas na lista do apoio até o piso de peças. */
const VOLTAS_DO_APOIO = 5
/** Uma peça a mais que o piso: a conferência no mundo e a passagem ainda podem tirar uma. */
const FOLGA_DO_PISO = 1
/** C: quantos lugares do sofá a arrumação tenta em cada fundo, até fechar a régua da §6. */
const VEZES_DO_SOFA = 4
/** B rico: a lareira de coifa (3 casas de boca) só na sala de 9 de parede e 6 de fundo; menor, a lareira de 2 (S4). */
const COIFA_A_PARTIR: readonly [number, number] = [9, 6]
/**
 * O bloco são as casas que a pegada toca além disto (o `tocaACaixa` de `paredeTorta.ts` não conta até 0,02): a
 * poltrona a 0,005 da casa vizinha não a ocupa, nem para o `tentar` nem para a pessoa do jogo.
 */
const TOCA_DO_BLOCO = 0.015
/** S3: o assento de frente a até isto fora do eixo do foco (para caber numa linha de casas). */
const FORA_DO_EIXO = 0.5
/** O meio livre (S11) conferido com esta folga em volta. */
const FOLGA_DO_MEIO = 0.01
/** A ponta a até isto do assento de frente (regra 12: o pequeno a até 0,5 do maior, do centro). */
const FOLGA_DA_PONTA = 0.2
/** S1: as costas a até isto da face contam como encostadas (a regra diz 0-0,25). */
const QUASE_ENCOSTADO = 0.2
/** Do braço do U à beira do foco (fica fora da largura da boca, sem tocar a casa de fora). */
const FOLGA_DO_BRACO = 0.005

/** A arrumação da época e da riqueza (sala-de-estar.md §2). */
export function arrumacaoDaCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDaSala {
  if (epoca === 'medieval') return padrao === 'pobre' ? 'fogoPobre' : 'solar'
  return padrao === 'pobre' ? 'modernaPobre' : 'conversa'
}

/** Um retângulo no quadro local, em casas. */
interface Ret {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

const sobrepoe = (a: Ret, b: Ret): boolean => a.x1 < b.x2 - TOCA && b.x1 < a.x2 - TOCA && a.y1 < b.y2 - TOCA && b.y1 < a.y2 - TOCA

/** Os nomes das peças na variante (a principal, o tapete `sob` e o jogo dele: os testes do arranjo leem por eles). */
interface Nomes {
  readonly foco: string
  readonly assento: string
  readonly poltrona: (lado: 'oeste' | 'leste') => string
  /** O tapete `sob` da variante e o tipo dele na época e na riqueza; sem ele, a arrumação não põe tapete. */
  readonly tapete: { readonly peca: string; readonly tipo: TipoMobilia } | null
}

function nomesDa(variante: VarianteDoInterior, epoca: Epoca, padrao: PadraoDaZona): Nomes {
  const ids = new Set(variante.pecas.map((p) => p.id))
  const sob = variante.pecas.find((p) => p.onde.em === 'sob')
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca) && (c.padroes === undefined || c.padroes.includes(padrao))
  const candidato = sob !== undefined && serve(sob) ? sob.candidatos.find(serve) : undefined
  return {
    foco: variante.pecas.find((p) => p.papel === 'fogo')?.id ?? 'lareira',
    assento: ids.has('sofa') ? 'sofa' : 'assento',
    poltrona: (lado) => (ids.has('poltronaEsquerda') ? (lado === 'oeste' ? 'poltronaEsquerda' : 'poltronaDireita') : 'poltronas'),
    tapete: sob !== undefined && candidato !== undefined ? { peca: sob.id, tipo: candidato.tipo } : null,
  }
}

interface Foco {
  /** O eixo (x local do meio) e a largura dele; a frente (y da face da frente). */
  readonly x: number
  readonly largura: number
  readonly frente: number
}

interface Sala {
  readonly s: Salao
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly nomes: Nomes
  /** As faces das paredes no quadro local: nenhuma pegada passa delas. */
  readonly limite: Ret
  /** O que nenhum móvel pisa: a boca do fogo, o meio livre, a passagem atrás do sofá, a frente da mesa do dono. */
  readonly livres: Ret[]
  /** A pegada de cada peça posta, no quadro local. */
  readonly pegadas: Map<Colocada, Ret>
  /** As peças do grupo do foco (o tapete pode ficar embaixo delas). */
  readonly grupo: Set<Colocada>
  /** As que não saem na conferência final (o foco e o grupo). */
  readonly firmes: Set<Colocada>
  foco: Foco | null
  readonly passagem: number
  readonly meio: number
  /** Peças: o alvo, o piso e o teto; lugares: o piso e o teto. */
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly lugares: readonly [number, number]
  /** A vez da escolha no mesmo fundo (o lugar do sofá da C). */
  readonly vez: number
}

/** Algum móvel posto (não o de chão) pisa o retângulo. */
function ocupado(a: Sala, r: Ret): boolean {
  for (const c of a.s.e.colocadas) {
    const p = a.pegadas.get(c)
    if (p !== undefined && !c.chao && sobrepoe(r, p)) return true
  }
  return false
}

const lugaresDe = (tipo: TipoMobilia): number => {
  const uso = usoDoObjeto(tipo)
  if (uso === undefined) return 0
  return uso.papel === 'assento' ? (uso.lugares ?? 1) : (uso.lugares ?? 0)
}
const pecasPostas = (a: Sala): number => a.s.e.colocadas.length
const lugaresPostos = (a: Sala): number => a.s.e.colocadas.reduce((t, c) => t + lugaresDe(c.tipo), 0)
const cabeMais = (a: Sala, alvo: number): boolean => pecasPostas(a) < Math.min(alvo, a.teto)

/** O bloco de casas que a pegada toca (a conta de ligação e a do teste andam pelas mesmas casas). */
function blocoTocado(r: Ret): { u: number; v: number; w: number; h: number } {
  const u = Math.floor(r.x1 + TOCA_DO_BLOCO)
  const v = Math.floor(r.y1 + TOCA_DO_BLOCO)
  return { u, v, w: Math.ceil(r.x2 - TOCA_DO_BLOCO) - u, h: Math.ceil(r.y2 - TOCA_DO_BLOCO) - v }
}

interface OpcoesDoExato {
  readonly encosta?: boolean
  readonly chegada?: readonly Lado[]
  readonly sob?: (c: Colocada) => boolean
}

/**
 * Põe a peça com o centro no ponto local e as costas para `costas`: a pegada fica dentro das faces das paredes, fora
 * dos retângulos livres e de toda outra pegada (o tapete só embaixo do grupo), e o bloco é o das casas que ela toca.
 */
function porExato(a: Sala, peca: string, tipo: TipoMobilia, centro: PontoLocal, costas: Lado, o: OpcoesDoExato = {}): Colocada | null {
  const s = a.s
  const { w, h } = pegadaLocal(s, tipo, costas)
  const r: Ret = { x1: centro.x - w / 2, y1: centro.y - h / 2, x2: centro.x + w / 2, y2: centro.y + h / 2 }
  const L = a.limite
  if (r.x1 < L.x1 - 1e-6 || r.y1 < L.y1 - 1e-6 || r.x2 > L.x2 + 1e-6 || r.y2 > L.y2 + 1e-6) return null
  if (o.sob === undefined && (a.livres.some((z) => sobrepoe(r, z)) || ocupado(a, r))) return null
  const col = por(s, peca, tipo, centro, costas, {
    bloco: blocoTocado(r),
    chegada: o.chegada ?? [],
    ...(o.encosta === true ? { encosta: true } : {}),
    ...(o.sob === undefined ? {} : { sob: o.sob }),
  })
  if (col !== null) a.pegadas.set(col, r)
  return col
}

/** A posição na parede `lado`: `ao` corre ao longo dela, `fundo` sai da face para dentro. */
function naFaceDa(a: Sala, lado: Lado, ao: number, fundo: number): PontoLocal {
  const L = a.limite
  if (lado === 'norte') return { x: ao, y: L.y1 + fundo }
  if (lado === 'sul') return { x: ao, y: L.y2 - fundo }
  if (lado === 'oeste') return { x: L.x1 + fundo, y: ao }
  return { x: L.x2 - fundo, y: ao }
}

const aoLongoNorteSul = (lado: Lado): boolean => lado === 'norte' || lado === 'sul'
/** O lado para onde `ao` diminui, na parede `lado`. */
const ladoDoMenos = (lado: Lado): Lado => (aoLongoNorteSul(lado) ? 'oeste' : 'norte')

/** O comprimento (ao longo) e o fundo (para dentro) da peça de costas na parede `lado`. */
function medidaNaParede(a: Sala, tipo: TipoMobilia, lado: Lado): { comprido: number; fundo: number } {
  const { w, h } = pegadaLocal(a.s, tipo, lado)
  return aoLongoNorteSul(lado) ? { comprido: w, fundo: h } : { comprido: h, fundo: w }
}

/** As casas da parede `lado` (de uma ponta à outra) e a coordenada fixa delas. */
function casasDaParede(a: Sala, lado: Lado): { primeira: number; ultima: number } {
  const s = a.s
  return aoLongoNorteSul(lado) ? { primeira: s.u1, ultima: s.u2 } : { primeira: s.v1, ultima: s.v2 }
}

/** A parede `lado` tem encosto (parede lisa) em toda casa de `de` a `ate` (contínuo, ao longo). */
function temParede(a: Sala, lado: Lado, de: number, ate: number): boolean {
  const s = a.s
  for (let k = Math.floor(de + TOCA); k < Math.ceil(ate - TOCA); k += 1) {
    const [u, v] = aoLongoNorteSul(lado) ? [k, lado === 'norte' ? s.v1 : s.v2] : [lado === 'oeste' ? s.u1 : s.u2, k]
    if (!temEncosto(s, u, v, lado)) return false
  }
  return true
}

interface NaParede {
  /** As paredes tentadas; ausente = as 4. */
  readonly lados?: readonly Lado[]
  /** Só nos cantos (a planta, o cesto, o relógio). */
  readonly canto?: boolean
  /** A nota de cada lugar (maior primeiro), mais a sorte. */
  readonly nota?: (lado: Lado, ao: number) => number
  /** Sem chegada própria (a mesa: chega-se pelas cadeiras). */
  readonly semChegada?: boolean
  /** Afastada da face (a mesa do dono, S12). */
  readonly fundo?: number
  /** O assento que, ali, olharia o fogo de perto não entra (`olhaOFoco`). */
  readonly naoOlha?: boolean
  /** Pula os primeiros lugares da lista (a vez de `arrumarSalaDeEstar`). */
  readonly pular?: number
}

/** Os lugares de costas numa parede para a peça, já na ordem da nota. */
function lugaresNaParede(a: Sala, tipo: TipoMobilia, o: NaParede): { lado: Lado; ao: number }[] {
  const out: { lado: Lado; ao: number; nota: number }[] = []
  for (const lado of o.lados ?? LADOS) {
    const { comprido } = medidaNaParede(a, tipo, lado)
    const { primeira, ultima } = casasDaParede(a, lado)
    const face = aoLongoNorteSul(lado) ? [a.limite.x1, a.limite.x2] : [a.limite.y1, a.limite.y2]
    const aos: number[] = []
    if (o.canto === true) aos.push(face[0] + FOLGA_DO_CANTO + comprido / 2, face[1] - FOLGA_DO_CANTO - comprido / 2)
    else {
      const casas = Math.ceil(comprido - TOCA)
      for (let t = primeira + 1; t + casas <= ultima; t += 1) aos.push(t + casas / 2)
    }
    for (const ao of aos) if (temParede(a, lado, ao - comprido / 2, ao + comprido / 2)) out.push({ lado, ao, nota: (o.nota?.(lado, ao) ?? 0) + 2 * a.s.sorte() })
  }
  return out.sort((p, q) => q.nota - p.nota)
}

/** Põe a peça de costas numa parede (S8: o móvel de parede encosta na face). */
function naParede(a: Sala, peca: string, tipo: TipoMobilia, o: NaParede = {}): Colocada | null {
  for (const { lado, ao } of lugaresNaParede(a, tipo, o).slice(o.pular ?? 0)) {
    const { fundo } = medidaNaParede(a, tipo, lado)
    const centro = naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo / 2)
    if (o.naoOlha === true && olhaOFoco(a, tipo, centro, lado)) continue
    // A chegada pela frente; a peça pequena e o assento também pelos lados (a cadeira encostada entre dois móveis).
    const pequena = medidaNaParede(a, tipo, lado).comprido * fundo <= AREA_PEQUENA || usoDoObjeto(tipo)?.papel === 'assento'
    const chegada = o.semChegada === true ? [] : o.canto === true || pequena ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
    const col = porExato(a, peca, tipo, centro, lado, { encosta: o.fundo === undefined, chegada })
    if (col !== null) return col
  }
  return null
}

/** O foco (a lareira) de costas no fundo, no meio da parede (S3: ±0,5), com a boca livre. */
function porFoco(a: Sala, tipo: TipoMobilia): Colocada | null {
  const s = a.s
  const { w, h } = pegadaLocal(s, tipo, 'norte')
  const meio = (s.u1 + s.u2 + 1) / 2
  // A pegada começa numa casa inteira (a lareira de 2 no inteiro, a de coifa de 3 no meio): a de 3 e a de 2 cabem a 0,5 do meio.
  const xs = [meio, meio - 0.5, meio + 0.5].filter((x) => Math.abs(x - w / 2 - Math.round(x - w / 2)) < 1e-6)
  for (const x of s.sorte() < 0.5 ? xs : [...xs].reverse()) {
    if (!temParede(a, 'norte', x - w / 2, x + w / 2)) continue
    const boca: Ret = { x1: x - w / 2, y1: a.limite.y1 + h, x2: x + w / 2, y2: a.limite.y1 + h + BOCA }
    if (ocupado(a, boca)) continue
    const col = porExato(a, a.nomes.foco, tipo, { x, y: a.limite.y1 + h / 2 }, 'norte', { encosta: true, chegada: ['sul', 'oeste', 'leste'] })
    if (col === null) continue
    a.livres.push(boca)
    a.foco = { x, largura: w, frente: a.limite.y1 + h }
    a.firmes.add(col)
    return col
  }
  return null
}

/** O centro do assento a 1,6-2,4 casas do meio da boca (S3). */
function pertoDoFoco(f: Foco, c: PontoLocal): boolean {
  const d = Math.hypot(c.x - f.x, c.y - f.frente)
  return d >= DO_FOCO[0] - 1e-9 && d <= DO_FOCO[1] + 1e-9
}

const ENCOSTA_OU_MURO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['sofa', 'bancoDeEncosto'])

/**
 * O assento de frente para o foco, no eixo (S3): encostado na parede de lá, se a distância serve; senão solto, com a
 * passagem livre atrás quando é sofá (S1). Tenta primeiro a fileira de casas inteira (o bloco menor).
 */
function deFrente(a: Sala, f: Foco, peca: string, tipo: TipoMobilia, ponta?: TipoMobilia): Colocada | null {
  // Com a ponta, só onde ela também fica a 1,6-2,4 da boca.
  const { w, h } = pegadaLocal(a.s, tipo, 'sul')
  const largoDaPonta = ponta === undefined ? 0 : w / 2 + pegadaLocal(a.s, ponta, 'sul').w / 2 + 0.03
  const serve = (x: number, y: number): boolean =>
    pertoDoFoco(f, { x, y }) && (ponta === undefined || pertoDoFoco(f, { x: x + largoDaPonta, y }) || pertoDoFoco(f, { x: x - largoDaPonta, y }))
  // No eixo do foco e, até `FORA_DO_EIXO`, com a beira numa linha de casas (o bloco menor deixa lugar à ponta).
  const xs = [f.x]
  for (const k of [Math.floor(f.x - w / 2), Math.ceil(f.x - w / 2), Math.floor(f.x + w / 2) - w, Math.ceil(f.x + w / 2) - w]) {
    const x = k + w / 2
    if (Math.abs(x - f.x) <= FORA_DO_EIXO + 1e-9 && !xs.some((o) => Math.abs(o - x) < 1e-6)) xs.push(x)
  }
  xs.sort((p, q) => Math.abs(p - f.x) - Math.abs(q - f.x))
  const encostado = a.limite.y2 - h / 2
  for (const x of xs) {
    if (!serve(x, encostado)) continue
    const col = porExato(a, peca, tipo, { x, y: encostado }, 'sul', { encosta: true, chegada: ['norte', 'oeste', 'leste'] })
    if (col !== null) return col
  }
  const ys: number[] = []
  for (let k = Math.ceil(f.frente + BOCA); k + h <= a.limite.y2 + 1e-6; k += 1) ys.push(k + h / 2)
  // Quase encostado (S1: as costas a até 0,25 da parede) quando a parede de lá fica longe demais do fogo.
  ys.push(f.frente + DO_FOCO[0], f.frente + (DO_FOCO[0] + DO_FOCO[1]) / 2, a.limite.y2 - h / 2 - QUASE_ENCOSTADO)
  for (const y of ys)
    for (const x of xs) {
      if (!serve(x, y) || y - h / 2 < f.frente + BOCA - 1e-6) continue
      // A cadeira (pequena) de frente só encostada: solta no meio, flutua (regra 12).
      if (w * h <= AREA_PEQUENA && a.limite.y2 - (y + h / 2) > QUASE_ENCOSTADO + 1e-6) continue
      const atras: Ret = { x1: x - w / 2, y1: y + h / 2, x2: x + w / 2, y2: y + h / 2 + a.passagem }
      const precisa = ENCOSTA_OU_MURO.has(tipo) && a.limite.y2 - atras.y1 > QUASE_ENCOSTADO + 1e-6
      if (precisa && (atras.y2 > a.limite.y2 + 1e-6 || ocupado(a, atras))) continue
      const col = porExato(a, peca, tipo, { x, y }, 'sul', { chegada: ['norte', 'oeste', 'leste'] })
      if (col === null) continue
      if (precisa) a.livres.push(atras)
      return col
    }
  return null
}

/**
 * O assento do lado do foco, virado para o eixo (o braço do U), a 1,6-2,4 do meio da boca. Fica logo fora da largura
 * do foco, mas nunca a mais de `MEIO_DO_U` do eixo (S4: os dois braços a até 2,5 casas um do outro; a lareira de coifa
 * é larga demais para isso), e então desce até sair da frente da boca.
 */
function doLado(a: Sala, f: Foco, peca: string, tipo: TipoMobilia, lado: 'oeste' | 'leste', y?: number): Colocada | null {
  // As costas para fora do U: o da esquerda olha para o leste.
  const { w, h } = pegadaLocal(a.s, tipo, lado)
  const dx = Math.min(f.largura / 2 + w / 2 + FOLGA_DO_BRACO, MEIO_DO_U + w / 2)
  const x = lado === 'oeste' ? f.x - dx : f.x + dx
  const naBoca = dx - w / 2 < f.largura / 2 - TOCA
  const ys: number[] = []
  if (y !== undefined) ys.push(y)
  else {
    // Primeiro a fileira de casas inteira (o bloco menor), depois as distâncias da regra.
    for (let k = Math.ceil(f.frente - TOCA_DO_BLOCO); k + h <= a.limite.y2 + 1e-6; k += 1) ys.push(k + h / 2)
    for (const d of [2, 1.8, 2.2, 1.7, 2.35]) if (d > dx) ys.push(f.frente + Math.sqrt(d * d - dx * dx))
    // Na frente da boca, só abaixo dela.
    if (naBoca) ys.push(f.frente + BOCA + h / 2 + 0.02)
  }
  for (const yy of ys) {
    if (!pertoDoFoco(f, { x, y: yy }) || yy - h / 2 < a.limite.y1 + 0.02) continue
    const col = porExato(a, peca, tipo, { x, y: yy }, lado, { chegada: LADOS.filter((l) => l !== lado) })
    if (col !== null) return col
  }
  return null
}

/** O banquinho na ponta do assento de frente (regra 12: o pequeno nunca solto), virado para o foco como ele. */
function naPonta(a: Sala, f: Foco, frente: Colocada, peca: string, tipo: TipoMobilia): Colocada | null {
  const r = a.pegadas.get(frente)
  if (r === undefined) return null
  const { w } = pegadaLocal(a.s, tipo, 'sul')
  const y = (r.y1 + r.y2) / 2
  // Colada (0,03) ou na casa seguinte (o bloco não divide casa com o assento de frente), a até `FOLGA_DA_PONTA`.
  const xs = [r.x1 - w / 2 - 0.03, r.x2 + w / 2 + 0.03, Math.floor(r.x1 + TOCA_DO_BLOCO) - w / 2, Math.ceil(r.x2 - TOCA_DO_BLOCO) + w / 2]
  for (const x of a.s.sorte() < 0.5 ? xs : [...xs].reverse()) {
    const folga = x > (r.x1 + r.x2) / 2 ? x - w / 2 - r.x2 : r.x1 - x - w / 2
    if (folga > FOLGA_DA_PONTA || !pertoDoFoco(f, { x, y })) continue
    const col = porExato(a, peca, tipo, { x, y }, 'sul', { chegada: [...LADOS] })
    if (col !== null) return col
  }
  return null
}

/** Os lados locais para onde o assento olha (a `frente` do `usoDoObjeto`, girada pelas costas). */
function frentesDoAssento(tipo: TipoMobilia, costas: Lado): PontoLocal[] {
  const uso = usoDoObjeto(tipo)
  if (uso?.papel !== 'assento') return []
  const passo = LADOS.indexOf(costas)
  return uso.frente.map((l) => VETOR[LADOS[(LADOS.indexOf(l) + passo) % 4]])
}
const VETOR: Readonly<Record<Lado, PontoLocal>> = { norte: { x: 0, y: -1 }, leste: { x: 1, y: 0 }, sul: { x: 0, y: 1 }, oeste: { x: -1, y: 0 } }

/**
 * O assento de fora do grupo que, ali, olharia o fogo de perto (até `OLHA_O_FOCO` casas, virado para a boca): seria do
 * grupo, mas longe ou perto demais (S3). O banco da parede e a cadeira que sobra não ficam assim.
 */
function olhaOFoco(a: Sala, tipo: TipoMobilia, centro: PontoLocal, costas: Lado): boolean {
  const f = a.foco
  if (f === null) return false
  const d = Math.hypot(f.x - centro.x, f.frente - centro.y)
  if (d > OLHA_O_FOCO) return false
  const para = { x: (f.x - centro.x) / (d || 1), y: (f.frente - centro.y) / (d || 1) }
  return frentesDoAssento(tipo, costas).some((v) => v.x * para.x + v.y * para.y >= OLHAR - 0.05)
}

/** Um assento do grupo: entra em `grupo` e em `firmes`. */
function doGrupo(a: Sala, col: Colocada | null): boolean {
  if (col === null) return false
  a.grupo.add(col)
  a.firmes.add(col)
  return true
}

/** Um jeito de sentar em volta do foco: o assento de frente (ou nenhum) e os dos lados. */
interface JeitoDoGrupo {
  readonly frente?: TipoMobilia
  readonly oeste?: TipoMobilia
  readonly leste?: TipoMobilia
  /** O banquinho na ponta do assento de frente. */
  readonly ponta?: TipoMobilia
  /** Os dois lados na mesma altura (S10, o par do rico). */
  readonly par?: boolean
}

/** O último jeito: o foco sem grupo (a sala pequena com a passagem de porta a porta na frente dele); os lugares vão às paredes. */
const SEM_GRUPO: JeitoDoGrupo = {}

/** O grupo do foco num dos jeitos, na ordem: tudo ou nada. */
function porGrupo(a: Sala, jeitos: readonly JeitoDoGrupo[]): boolean {
  const f = a.foco
  if (f === null) return false
  for (const j of jeitos) {
    const livres = a.livres.length
    const entrou = emGrupo(a.s, () => {
      let principal = true
      const nome = (lado?: 'oeste' | 'leste'): string => {
        const n = principal ? a.nomes.assento : lado === undefined ? a.nomes.assento : a.nomes.poltrona(lado)
        principal = false
        return n
      }
      const daFrente = j.frente === undefined ? null : deFrente(a, f, nome(), j.frente, j.ponta)
      if (j.frente !== undefined && !doGrupo(a, daFrente)) return false
      if (j.ponta !== undefined && (daFrente === null || !doGrupo(a, naPonta(a, f, daFrente, nome('leste'), j.ponta)))) return false
      const primeiro = j.oeste !== undefined ? doLado(a, f, nome('oeste'), j.oeste, 'oeste') : null
      if (j.oeste !== undefined && !doGrupo(a, primeiro)) return false
      if (j.leste !== undefined) {
        const y = j.par === true && primeiro !== null ? centroDe(a, primeiro).y : undefined
        if (!doGrupo(a, doLado(a, f, nome('leste'), j.leste, 'leste', y))) return false
      }
      // S11: o grupo que tapa o meio da sala medieval não serve; o jeito seguinte.
      return meioLivre(a)
    })
    if (entrou) return true
    a.livres.length = livres
    for (const c of [...a.grupo]) {
      if (a.s.e.colocadas.includes(c)) continue
      a.grupo.delete(c)
      a.firmes.delete(c)
    }
  }
  return false
}

function centroDe(a: Sala, c: Colocada): PontoLocal {
  const r = a.pegadas.get(c)
  return r === undefined ? { x: 0, y: 0 } : { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
}

/** S7: o tapete embaixo do grupo, a 1 casa da boca e a 0,5 das paredes, nas duas direções. */
function tapeteSobOGrupo(a: Sala): void {
  const f = a.foco
  const tapete = a.nomes.tapete
  if (f === null || tapete === null || a.grupo.size === 0) return
  const grupo = [...a.grupo].map((c) => a.pegadas.get(c)).filter((r): r is Ret => r !== undefined)
  for (const costas of ['norte', 'leste'] as const) {
    const { w, h } = pegadaLocal(a.s, tapete.tipo, costas)
    for (let y1 = f.frente + TAPETE_DA_BOCA; y1 + h <= a.limite.y2 - TAPETE_DA_PAREDE + 1e-6; y1 += 0.25) {
      const r: Ret = { x1: f.x - w / 2, y1, x2: f.x + w / 2, y2: y1 + h }
      if (r.x1 < a.limite.x1 + TAPETE_DA_PAREDE || r.x2 > a.limite.x2 - TAPETE_DA_PAREDE || !grupo.some((g) => sobrepoe(r, g))) continue
      // Só embaixo do grupo: nenhuma outra pegada.
      if (a.s.e.colocadas.some((c) => !c.chao && !a.grupo.has(c) && a.pegadas.has(c) && sobrepoe(r, a.pegadas.get(c) ?? r))) continue
      if (porExato(a, tapete.peca, tapete.tipo, { x: f.x, y: y1 + h / 2 }, costas, { sob: (c) => a.grupo.has(c) }) !== null) return
    }
  }
}

/** S11: o quadrado livre no centro da sala medieval, a até 1 casa do meio; sem lugar, a sala não serve neste fundo. */
function meioLivre(a: Sala): boolean {
  if (a.epoca !== 'medieval' || a.meio <= 0) return true
  const s = a.s
  const n = Math.min(s.u2 - s.u1 + 1, s.v2 - s.v1 + 1) >= LADO_DO_MEIO_GRANDE ? a.meio : Math.min(1, a.meio)
  const [cx, cy] = [(s.u1 + s.u2 + 1) / 2, (s.v1 + s.v2 + 1) / 2]
  const passos: { dx: number; dy: number }[] = []
  for (let dx = -MEIO_ANDA_ATE; dx <= MEIO_ANDA_ATE + 1e-9; dx += 0.25) for (let dy = -MEIO_ANDA_ATE; dy <= MEIO_ANDA_ATE + 1e-9; dy += 0.25) if (Math.hypot(dx, dy) <= MEIO_ANDA_ATE + 1e-9) passos.push({ dx, dy })
  passos.sort((p, q) => Math.hypot(p.dx, p.dy) - Math.hypot(q.dx, q.dy))
  for (const { dx, dy } of passos) {
    const r: Ret = { x1: cx + dx - n / 2, y1: cy + dy - n / 2, x2: cx + dx + n / 2, y2: cy + dy + n / 2 }
    // Com a folga do teste (o `separa` conta 0,001 de sobra como sobreposto).
    if (ocupado(a, { x1: r.x1 - FOLGA_DO_MEIO, y1: r.y1 - FOLGA_DO_MEIO, x2: r.x2 + FOLGA_DO_MEIO, y2: r.y2 + FOLGA_DO_MEIO })) continue
    a.livres.push(r)
    return true
  }
  return false
}

/** A mesa encostada (S11) e as cadeiras dos lados dela ou da frente, viradas para ela (S13: na mesa). */
function mesaNaParede(a: Sala, mesa: TipoMobilia, cadeiras: readonly TipoMobilia[], o: NaParede = {}): boolean {
  for (const { lado, ao } of lugaresNaParede(a, mesa, o).slice(0, 12)) {
    const entrou = emGrupo(a.s, () => {
      const { comprido, fundo } = medidaNaParede(a, mesa, lado)
      const centro = naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo / 2)
      const m = porExato(a, 'mesa', mesa, centro, lado, { encosta: o.fundo === undefined, chegada: [] })
      if (m === null) return false
      let postas = 0
      for (const [k, tipo] of cadeiras.entries()) {
        const menos = ladoDoMenos(lado)
        // As pontas da mesa (ao longo da parede) e, por último, a frente dela.
        const jeitos: { costas: Lado; ponto: (cw: number) => PontoLocal }[] = [
          { costas: menos, ponto: (cw) => naFaceDa(a, lado, ao - comprido / 2 - FOLGA_DA_CADEIRA - cw / 2, (o.fundo ?? 0) + fundo / 2) },
          { costas: OPOSTO[menos], ponto: (cw) => naFaceDa(a, lado, ao + comprido / 2 + FOLGA_DA_CADEIRA + cw / 2, (o.fundo ?? 0) + fundo / 2) },
          { costas: OPOSTO[lado], ponto: (cw) => naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo + FOLGA_DA_CADEIRA + cw / 2) },
        ]
        for (const j of k === 0 ? jeitos : [...jeitos].reverse()) {
          const cw = pegadaLocal(a.s, tipo, j.costas).w
          if (porExato(a, 'cadeiras', tipo, j.ponto(cw), j.costas, { chegada: LADOS.filter((l) => l !== OPOSTO[j.costas]) }) !== null) {
            postas += 1
            break
          }
        }
      }
      return postas > 0
    })
    if (entrou) return true
  }
  return false
}

/**
 * S12, o rico medieval: a mesa comprida paralela à parede, a `MESA_DO_DONO` dela, as cadeiras (a de espaldar alto, a
 * do dono) entre a mesa e a parede, de costas para ela, e 1 casa livre na frente para servir.
 */
function mesaDoDono(a: Sala): boolean {
  for (const { lado, ao } of lugaresNaParede(a, 'mesa', { nota: (l) => (l === 'norte' ? -5 : 0) }).slice(0, 12)) {
    const livres = a.livres.length
    const entrou = emGrupo(a.s, () => {
      const { comprido, fundo } = medidaNaParede(a, 'mesa', lado)
      const m = porExato(a, 'mesa', 'mesa', naFaceDa(a, lado, ao, MESA_DO_DONO + fundo / 2), lado, { chegada: [] })
      if (m === null) return false
      const frente = naFaceDa(a, lado, ao, MESA_DO_DONO + fundo + 0.5)
      const meia = aoLongoNorteSul(lado) ? { x: comprido / 2, y: 0.5 } : { x: 0.5, y: comprido / 2 }
      a.livres.push({ x1: frente.x - meia.x, y1: frente.y - meia.y, x2: frente.x + meia.x, y2: frente.y + meia.y })
      const tipos: TipoMobilia[] = ['cadeiraDeEspaldarAlto', 'cadeira']
      let postas = 0
      for (const [k, dx] of [-0.5, 0.5].entries()) {
        const cw = pegadaLocal(a.s, tipos[k], lado).h
        const ponto = naFaceDa(a, lado, ao + dx, MESA_DO_DONO - FOLGA_DA_CADEIRA - cw / 2)
        if (porExato(a, 'cadeiras', tipos[k], ponto, lado, { chegada: LADOS.filter((l) => l !== lado && l !== OPOSTO[lado]) }) !== null) postas += 1
      }
      return postas > 0
    })
    if (entrou) return true
    a.livres.length = livres
  }
  return false
}

/** A peça pequena (a luz) colada ao lado de fora de um assento do grupo (S6: luz a 0-0,5 do assento). */
function aoLadoDoGrupo(a: Sala, peca: string, tipo: TipoMobilia): Colocada | null {
  for (const c of a.grupo) {
    const r = a.pegadas.get(c)
    if (r === undefined || a.foco === null) continue
    const { w, h } = pegadaLocal(a.s, tipo, 'norte')
    const fora = (r.x1 + r.x2) / 2 < a.foco.x ? r.x1 - w / 2 - 0.05 : r.x2 + w / 2 + 0.05
    for (const y of [(r.y1 + r.y2) / 2, r.y2 - h / 2, r.y1 + h / 2]) {
      const col = porExato(a, peca, tipo, { x: fora, y }, 'norte', { chegada: [...LADOS] })
      if (col !== null) return col
    }
  }
  return null
}

/** Um enfeite de parede ou de canto, da lista, até o alvo. */
type Extra = readonly [peca: string, tipo: TipoMobilia, onde: 'parede' | 'canto' | 'aoLadoDoFoco' | 'luz' | 'lateral']

/** A nota da parede longe do foco (a do fundo é a dele; as laterais ficam com o resto). */
const longeDoFoco = (lado: Lado): number => (lado === 'norte' ? -3 : 0)

function porExtra(a: Sala, [peca, tipo, onde]: Extra): Colocada | null {
  if (onde === 'canto') return naParede(a, peca, tipo, { canto: true })
  if (onde === 'luz') return aoLadoDoGrupo(a, peca, tipo)
  // O banco da parede não olha o fogo de perto (seria do grupo, na distância errada).
  if (onde === 'lateral') return naParede(a, peca, tipo, { lados: ['oeste', 'leste'], naoOlha: true })
  if (usoDoObjeto(tipo)?.papel === 'assento') return naParede(a, peca, tipo, { nota: longeDoFoco, naoOlha: true })
  if (onde === 'aoLadoDoFoco') {
    const f = a.foco
    if (f === null) return null
    return naParede(a, peca, tipo, { lados: ['norte'], nota: (_l, ao) => -2 * Math.abs(ao - f.x) })
  }
  return naParede(a, peca, tipo, { nota: longeDoFoco })
}

/** A cadeira que sobra encostada (S13), ao lado de um móvel de parede, até o piso de lugares. */
function cadeiraQueSobra(a: Sala): Colocada | null {
  const tipo: TipoMobilia = a.epoca === 'medieval' && a.padrao === 'pobre' ? 'cadeiraRemendada' : 'cadeira'
  const perto = (lado: Lado, ao: number): number => {
    let melhor = 0
    for (const c of a.s.e.colocadas) {
      if (c.costas === undefined || usoDoObjeto(c.tipo)?.papel === 'assento') continue
      const r = a.pegadas.get(c)
      if (r === undefined) continue
      const p = naFaceDa(a, lado, ao, 0.25)
      if (Math.hypot(p.x - Math.max(r.x1, Math.min(r.x2, p.x)), p.y - Math.max(r.y1, Math.min(r.y2, p.y))) < 0.4) melhor = 3
    }
    return melhor + longeDoFoco(lado)
  }
  return naParede(a, 'cadeiras', tipo, { nota: perto }) ?? naParede(a, 'cadeiras', tipo, { canto: true })
}

const OS_EXTRAS: Readonly<Record<ArrumacaoDaSala, (p: PadraoDaZona) => readonly Extra[]>> = {
  fogoPobre: () => [
    ['lenha', 'troncos', 'aoLadoDoFoco'],
    ['bau', 'bau', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['potes', 'panelasEBacias', 'parede'],
    ['barril', 'barril', 'canto'],
    ['banco', 'bancoCorrido', 'parede'],
    ['sacos', 'sacosDeGrao', 'canto'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
  solar: (p) => [
    ['banco', 'bancoDeEncosto', 'lateral'],
    ['aparador', 'aparador', 'parede'],
    ['luz', 'candelabroDeChao', 'luz'],
    ['lenha', 'troncos', 'aoLadoDoFoco'],
    ['bau', 'bau', 'parede'],
    ...(p === 'rico' ? ([['luz', 'candelabroDeChao', 'luz'], ['armario', 'armario', 'parede']] as const) : []),
    ['vaso', 'vaso', 'canto'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
  modernaPobre: () => [
    ['armario', 'armario', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ['bau', 'bau', 'parede'],
    ['armario', 'armario', 'parede'],
    ['vaso', 'vaso', 'canto'],
  ],
  conversa: (p) => [
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ...(p === 'rico' ? ([['piano', 'piano', 'parede'], ['relogio', 'relogioDePe', 'canto'], ['jogo', 'mesaDeJogo', 'parede']] as const) : ([['aparador', 'aparador', 'parede']] as const)),
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ['aparador', 'aparador', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
}

/** O que completa até o piso de peças: encostado, nunca no meio. */
const APOIO: Readonly<Record<Epoca, readonly Extra[]>> = {
  medieval: [
    ['cesto', 'cestoDeVime', 'canto'],
    ['bau', 'bau', 'parede'],
    ['barril', 'barril', 'canto'],
    ['potes', 'panelasEBacias', 'parede'],
  ],
  moderno: [
    ['vaso', 'vaso', 'canto'],
    ['armario', 'armario', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['bau', 'bau', 'parede'],
    ['vaso', 'vaso', 'parede'],
  ],
}

/** O grupo do foco de cada arrumação, os jeitos na ordem de preferência. */
function jeitosDo(a: Sala, arrumacao: ArrumacaoDaSala): readonly JeitoDoGrupo[] {
  const lado = a.s.sorte() < 0.5
  const par = a.padrao === 'rico' ? { par: true } : {}
  // A: o banco virado para o fogo e a banqueta na ponta dele (nunca solta: regra 12).
  if (arrumacao === 'fogoPobre')
    return [
      { frente: lado ? 'bancoDeTronco' : 'bancoCorrido', ponta: 'banqueta' },
      { frente: 'bancoCorrido', ponta: 'banqueta' },
      { frente: 'bancoDeTronco', ponta: 'banqueta' },
      { frente: 'bancoCorrido' },
      { frente: 'bancoDeTronco' },
      { frente: 'cadeiraRemendada', ponta: 'banqueta' },
      SEM_GRUPO,
    ]
  // B: as 2 poltronas viradas para a lareira (no rico, o par espelhado) com o banco de encosto de frente, fechando o U;
  // na sala estreita, o banco com a cadeira na ponta.
  if (arrumacao === 'solar')
    return [
      { frente: 'bancoDeEncosto', oeste: 'poltrona', leste: 'poltrona', ...par },
      { oeste: 'poltrona', leste: 'poltrona', ...par },
      { frente: 'bancoDeEncosto', ponta: 'cadeiraDeEspaldarAlto' },
      { frente: 'bancoDeEncosto' },
      { frente: 'cadeira', ponta: 'cadeira' },
      SEM_GRUPO,
    ]
  // D: o sofá de frente para a lareira e as poltronas dos lados (o U); sem os lados, a poltrona ou a cadeira na ponta.
  const umLado: JeitoDoGrupo[] = lado ? [{ frente: 'sofa', oeste: 'poltrona' }, { frente: 'sofa', leste: 'poltrona' }] : [{ frente: 'sofa', leste: 'poltrona' }, { frente: 'sofa', oeste: 'poltrona' }]
  return [
    ...(a.padrao === 'rico' ? [{ frente: 'sofa', oeste: 'poltrona', leste: 'poltrona', par: true } as const] : []),
    ...umLado,
    { frente: 'sofa', ponta: 'poltrona' },
    { frente: 'sofa', ponta: 'cadeira' },
    { frente: 'sofa' },
    { oeste: 'poltrona', leste: 'poltrona', ...par },
    // A sala pequena com a passagem de porta a porta no meio: só cabem as cadeiras na parede de lá.
    { frente: 'cadeira', ponta: 'cadeira' },
    { frente: 'cadeira' },
    SEM_GRUPO,
  ]
}

/** Monta a arrumação neste fundo; `false` = não serve aqui. */
function montar(a: Sala, arrumacao: ArrumacaoDaSala): boolean {
  if (arrumacao === 'modernaPobre') {
    // C: o sofá na parede comprida (a de frente para a porta não; a sorte escolhe), a poltrona no canto, a mesa encostada.
    const comprida = (lado: Lado): number => (medidaDaParede(a, lado) >= Math.max(medidaDaParede(a, 'norte'), medidaDaParede(a, 'oeste')) ? 2 : 0)
    const sofa = naParede(a, a.nomes.assento, 'sofa', { nota: comprida, pular: a.vez })
    if (sofa === null) return false
    a.firmes.add(sofa)
    if (naParede(a, a.nomes.poltrona('oeste'), 'poltrona', { canto: true }) === null) naParede(a, a.nomes.poltrona('oeste'), 'poltrona', { nota: comprida })
    mesaNaParede(a, 'mesaQuadrada', ['cadeira', 'cadeira'])
    return true
  }
  const fogo: TipoMobilia = arrumacao === 'solar' && a.padrao === 'rico' && medidaDaParede(a, 'norte') >= COIFA_A_PARTIR[0] && medidaDaParede(a, 'oeste') >= COIFA_A_PARTIR[1] ? 'lareiraDeCoifa' : 'lareira'
  if (porFoco(a, fogo) === null && (fogo === 'lareira' || porFoco(a, 'lareira') === null)) return false
  if (!porGrupo(a, jeitosDo(a, arrumacao))) return false
  tapeteSobOGrupo(a)
  if (arrumacao === 'solar' && a.padrao === 'rico' && !mesaDoDono(a)) mesaNaParede(a, 'mesaQuadrada', ['cadeiraDeEspaldarAlto', 'cadeira'], { nota: longeDoFoco })
  else if (arrumacao === 'solar') mesaNaParede(a, a.s.sorte() < 0.5 ? 'mesaRedonda' : 'mesaQuadrada', ['cadeiraDeEspaldarAlto', 'cadeira'], { nota: longeDoFoco })
  else if (arrumacao === 'fogoPobre') mesaNaParede(a, 'mesaDeCaixote', ['cadeiraRemendada'], { nota: longeDoFoco })
  return true
}

/** O comprimento da parede local `lado`, em casas. */
function medidaDaParede(a: Sala, lado: Lado): number {
  return aoLongoNorteSul(lado) ? a.s.u2 - a.s.u1 + 1 : a.s.v2 - a.s.v1 + 1
}

/** A cadeira que sobra até o piso de lugares, os extras até o alvo e o apoio até o piso de peças. */
function completar(a: Sala, arrumacao: ArrumacaoDaSala): void {
  // Os lugares antes dos enfeites: a cadeira encostada precisa de parede livre (S13).
  for (let k = 0; k < 8 && lugaresPostos(a) < a.lugares[0] * dezenasDeCasas(a) && cabeMais(a, a.teto); k += 1) if (cadeiraQueSobra(a) === null) break
  for (const extra of OS_EXTRAS[arrumacao](a.padrao)) {
    if (!cabeMais(a, a.alvo)) break
    if (lugaresDe(extra[1]) > 0 && lugaresPostos(a) + lugaresDe(extra[1]) > a.lugares[1] * dezenasDeCasas(a)) continue
    porExtra(a, extra)
  }
  const apoio = APOIO[a.epoca]
  for (let k = 0; k < VOLTAS_DO_APOIO * apoio.length && pecasPostas(a) < Math.min(a.teto, a.piso + FOLGA_DO_PISO) && cabeMais(a, a.teto); k += 1) porExtra(a, apoio[k % apoio.length])
}

/** O lugar é medido por 10 casas. */
const dezenasDeCasas = (a: Sala): number => ((a.s.u2 - a.s.u1 + 1) * (a.s.v2 - a.s.v1 + 1)) / 10

/** As peças no mundo (a encostada até a face, que aqui já é quase zero), conferidas (`conferirNoMundo`). */
function noMundo(s: Salao): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cols = s.e.colocadas
  const ajustes: AjusteNaParede[] = cols.map((c) => (c.costas !== undefined ? { ...puxaoAteAFace(s.g, c), graus: 0 } : { dx: 0, dy: 0, graus: 0 }))
  const pecas = empurrarAFila(cols, ajustes, cols.map(() => false)).map((aj, k) => pecaNoMundo(s.g, cols[k], aj))
  return conferirNoMundo(s.g, pecas, cols.map((c) => c.chao))
}

/** O quadro do salão com o fundo (o foco) no lado `fundo` da grade. */
function salaoDoFundo(grade: GradeDaSala, fundo: Lado, reservada: Uint8Array, sorte: () => number): Salao {
  const k = LADOS.indexOf(fundo)
  let [u1, u2, v1, v2] = [Number.POSITIVE_INFINITY, -1, Number.POSITIVE_INFINITY, -1]
  for (let i = 0; i < grade.dentro.length; i += 1) {
    if (grade.dentro[i] !== 1) continue
    const { u, v } = casaLocal({ g: grade, k }, i)
    u1 = Math.min(u1, u)
    u2 = Math.max(u2, u)
    v1 = Math.min(v1, v)
    v2 = Math.max(v2, v)
  }
  const face = Math.max(0, ...(grade.paredes ?? []).filter((w) => !w.porta).map((w) => w.meia / grade.lado))
  // O teto do `salao.ts` não conta assento; quem segura a densidade aqui é o alvo de cada sala.
  return { g: grade, e: novoEstado(grade, reservada.slice()), sorte, k, u1, u2, v1, v2, face, teto: Number.MAX_SAFE_INTEGER, giros: new Map() }
}

const naFaixa = (f: FaixaDaSala, v: number | undefined): number => Math.min(f.max, Math.max(f.min, v ?? f.padrao))

export interface OpcoesDaArrumacaoDaSala {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a sala nunca passa dele. */
  readonly teto: number
  readonly sala?: OpcoesDaSalaDeEstar
}

/**
 * A sala de estar na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDaSala`). `null` = não vale aqui (desligada, a zona da Casa inteira, a sala pequena,
 * grande ou em L, nenhum fundo serve): o `arranjar` faz como sempre.
 */
export function arrumarSalaDeEstar(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaSala, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const arrumacao = arrumacaoDaCena(o.epoca, o.padrao)
  if (o.sala?.ligado === false || !(variante.arrumacaoDaSala ?? []).includes(arrumacao) || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  // O foco nunca na parede da porta; a oposta a ela primeiro, na maioria das vezes.
  const fundos = LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + sorte() }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
  const d = DENSIDADE_DA_SALA[o.padrao]
  const alvoPedido = o.sala?.alvo === undefined || o.sala.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_SALA, o.sala.alvo)
  const casas = t.largura * t.altura
  // O teto escolhido pelo mestre manda sobre a régua (o piso desce junto, se preciso).
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = Math.max(piso, Math.min(teto, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100)))
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  // C escolhe também entre os lugares do sofá (`VEZES_DO_SOFA`): a sala pequena de 2 portas tem poucos que deixam a régua.
  for (const fundo of fundos) for (let vez = 0; vez < (arrumacao === 'modernaPobre' ? VEZES_DO_SOFA : 1); vez += 1) {
    const s = salaoDoFundo(grade, fundo, reservada, sorte)
    const a: Sala = {
      s,
      epoca: o.epoca,
      padrao: o.padrao,
      nomes: nomesDa(variante, o.epoca, o.padrao),
      limite: { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face },
      livres: [],
      pegadas: new Map(),
      grupo: new Set(),
      firmes: new Set(),
      foco: null,
      passagem: naFaixa(PASSAGEM_ATRAS, o.sala?.passagemAtras),
      meio: naFaixa(MEIO_LIVRE, o.sala?.meioLivre),
      alvo,
      piso,
      teto,
      lugares: LUGARES_DA_SALA[o.padrao],
      vez,
    }
    if (!montar(a, arrumacao)) continue
    completar(a, arrumacao)
    const final = noMundo(s)
    // O foco e o grupo não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, o próximo fundo.
    const chaves = new Set([...a.firmes].map((c) => `${c.peca}|${c.tipo}`))
    const firme = (p: PecaPosta): boolean => chaves.has(`${p.peca}|${p.tipo}`)
    if (final.recusadas.some(firme)) continue
    const pecas = chegaNoMundo(grade, final.pecas, firme)
    if (pecas === null) continue
    // A régua da §6: o primeiro fundo que fecha o piso de peças e o de lugares; senão, o que chega mais perto.
    const lugares = pecas.reduce((t, p) => t + lugaresDe(p.tipo), 0)
    const nota = (pecas.length >= piso ? 2 : 0) + (lugares >= a.lugares[0] * (casas / 10) - 1e-9 ? 2 : 0) + pecas.length / 100
    if (nota >= 4) return { pecas, faltou: [], variante: variante.id, arrumacao }
    if (melhor === null || nota > melhor.nota) melhor = { nota, arranjo: { pecas, faltou: [], variante: variante.id, arrumacao } }
  }
  return melhor?.arranjo ?? null
}
