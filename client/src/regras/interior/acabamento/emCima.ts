import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { RegionPoint } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { posicaoValida, type RetanguloGirado } from '../../posicaoValida'
import type { QuantidadeDoInterior } from '../arranjo'
import type { PecaPosta } from '../colocacao'
import { COISAS_EM_CIMA } from '../limites'
import { ACENDEM, miudezaDaEpoca, MIUDEZAS, temaDoModelo, UMA_POR_SALA, type NomeDaMiudeza, type PecaDaMiudeza, type TemaDaSala } from './miudos'
import { pende, pousaNoTampo } from './penduradas'
import { dentroDoTampo, doMundoAoTampo, doTampoAoMundo, ehMovelDeApoio, naPegada, tampoInteiro, tampoNoMundo, type TampoNoMundo } from './superficies'

/*
 * COISAS EM CIMA DOS MÓVEIS (22/12/2026, item 15). A sala é arrumada como alguém a deixou, não por sorteio: o prato na
 * frente da cadeira e virado para ela, a vela e o pão no meio da mesa; na estante e no balcão, em fila com folgas
 * desiguais, o freguês com lugar para apoiar. Cada coisa fica INTEIRA no tampo e não encosta em outra.
 *
 * A RÉGUA É UMA FORÇA (23/12/2026): cada móvel é sempre arrumado até o teto dela, na ordem em que as coisas entrariam, e o
 * "até quantas" só diz onde parar. Assim o número maior acrescenta e nunca troca nem tira o que o menor mostrava.
 */

/** Folga entre duas coisas do mesmo tampo e da beira até a coisa, em casas. */
const FOLGA_CASAS = 0.03
/** Quanto a coisa encolhe para caber, do tamanho dela para baixo. */
const ESCALAS = [1, 0.9, 0.8, 0.7, 0.62] as const
/** O menor lado de uma coisa, em casas: menor que isto vira um borrão no mapa. */
const LADO_MINIMO_CASAS = 0.25
/** Os passos da procura em volta do lugar querido, em casas, e as direções dela. */
const PASSOS_DA_PROCURA = [0.07, 0.14, 0.22, 0.32] as const
const DIRECOES_DA_PROCURA = 8
/** Uma coisa a cada tanto do tampo comprido, em casas: mais que isto, a fila vira prateleira de loja. */
const COMPRIMENTO_POR_COISA = 0.42
/** Tampo com menos fundo que isto, em casas, arruma em fila mesmo com cadeira na frente. */
const FUNDO_DE_MESA = 0.55
/** A mesa de até este lado, em casas, só tem lugar para os pratos se o meio estiver livre. */
const LADO_DA_MESINHA = 1.2
/** Até onde, da beira do tampo, uma cadeira conta como a da mesa, em casas. */
const CADEIRA_ATE = 0.75
/** O giro solto de cada coisa, em graus para cada lado. */
const GIRO_DO_LUGAR = 5
const GIRO_DO_MEIO = 24
const GIRO_DA_FILA = 7
/** No máximo tantos pratos numa mesa: o resto da régua é a travessa, o pão e a vela do meio. */
const PRATOS_POR_MESA = 4
/** A chance de a caixa e o barril levarem uma coisa. */
const CHANCE_NO_BAIXO: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 0.3, cheia: 0.5 }

/** No máximo tantas velas e lampiões por sala: cada um é uma luz de verdade no mapa. */
const LUZES_POR_SALA = 4

/**
 * Onde ficam as coisas de uma fila, de -1 (a ponta esquerda) a 1: juntas de duas em duas, com um vão desigual. Na ordem de
 * ENTRAR, para a fila cortada em qualquer ponto não ficar amontoada numa ponta.
 */
const FILAS: Readonly<Record<number, readonly (readonly number[])[]>> = {
  1: [[-0.6], [0.55], [-0.2], [0.7]],
  2: [[-0.8, 0.5], [0.8, -0.55], [-0.85, -0.2], [0.85, 0.2]],
  3: [[0.7, -0.9, -0.35], [-0.75, 0.88, 0.3], [0.62, -0.88, 0.1]],
  4: [[-0.45, 0.86, -0.92, 0.3], [0.35, -0.85, 0.92, -0.25]],
  5: [[-0.52, 0.46, 0.92, -0.94, -0.05]],
  6: [[-0.6, 0.58, 0.95, -0.95, -0.2, 0.18]],
}

export interface PedidoDeCima {
  readonly modeloId: string
  readonly epoca: Epoca
  readonly quantidade: QuantidadeDoInterior
  /** Até quantas por móvel. */
  readonly quantos: number
  readonly sorte: () => number
  /** Os objetos que já estavam na sala: nada cai em cima deles. */
  readonly fixos: readonly RetanguloGirado[]
}

/** Um móvel com o tampo e o que já está nele. */
interface Apoio {
  readonly movel: PecaPosta
  readonly tampo: TampoNoMundo
  readonly emCima: RetanguloGirado[]
  /** Quantas a arrumação já tinha deixado: contam primeiro. */
  readonly arrumadas: number
  /** O que já estava ali e não conta na soma: o que o desenho do móvel traz, o que pende sobre ele e os objetos do mestre. */
  readonly estorvam: readonly RetanguloGirado[]
  readonly nomes: Set<NomeDaMiudeza>
}

/** A memória da sala: o que já saiu, para não repetir, e quantas luzes ainda cabem. */
interface Memoria {
  readonly usos: Map<NomeDaMiudeza, number>
  luzes: number
}

/** O que ainda vai para um móvel: as coisas já postas, na ordem de entrar, e os passos que faltam. */
interface Arrumacao {
  /** Quantas o móvel mostra: a régua, a quantidade e a sorte dele. */
  readonly mostra: number
  readonly postas: PecaPosta[]
  /** Cada passo põe uma coisa, ou nenhuma se não coube. */
  readonly passos: readonly (() => PecaPosta | null)[]
  /** Tantos passos seguidos sem caber e o móvel está cheio. */
  readonly desiste: number
  /** Come-se em volta da travessa: a primeira do meio entra antes dos pratos. */
  readonly oMeioPrimeiro: boolean
}

/** Um lugar na mesa: para que lado ele olha, no quadro do tampo (unitário), e onde está quem senta, em px. */
interface LugarNaMesa {
  readonly para: RegionPoint
  readonly em: RegionPoint
}

const limitar = (v: number, de: number, ate: number): number => Math.min(ate, Math.max(de, v))
const solto = (sorte: () => number, graus: number): number => (sorte() * 2 - 1) * graus
const giroLimpo = (graus: number): number => ((graus % 360) + 360) % 360

/** Tira o que a arrumação pôs sobre os móveis: o liga e desliga vale para tudo o que fica em cima deles. */
export function semCoisasEmCima(pecas: readonly PecaPosta[]): PecaPosta[] {
  const apoios = pecas.filter((q) => ehMovelDeApoio(q.tipo))
  return pecas.filter((q) => !pousaNoTampo(q) || !apoios.some((m) => naPegada(m, q)))
}

/** O que a arrumação já pôs num móvel e passa do "até quantas" sai, da última para a primeira. */
export function apararOExcesso(pecas: readonly PecaPosta[], quantos: number): PecaPosta[] {
  const saem = new Set<PecaPosta>()
  for (const m of pecas) {
    if (!ehMovelDeApoio(m.tipo)) continue
    for (const q of pecas.filter((x) => pousaNoTampo(x) && naPegada(m, x)).slice(quantos)) saem.add(q)
  }
  return pecas.filter((q) => !saem.has(q))
}

/**
 * Na mesinha de duas ou mais cadeiras, o prato (ou o jarro) que a arrumação deixou sozinho no meio não dá lugar a mais
 * nada: ele sai, e a mesa é posta de novo, com um lugar na frente de quem senta.
 */
export function semNadaNoMeioDaMesinha(pecas: readonly PecaPosta[], lado: number): PecaPosta[] {
  const saem = new Set<PecaPosta>()
  for (const movel of pecas) {
    const tampo = tampoNoMundo(movel)
    if (tampo === null || tampo.jeito !== 'mesa' || Math.max(tampo.meioLargura, tampo.meiaAltura) * 2 > LADO_DA_MESINHA * lado) continue
    const nele = pecas.filter((q) => pousaNoTampo(q) && naPegada(movel, q))
    if (nele.length === 1 && lugaresDaMesa({ movel, tampo }, pecas, lado).length >= 2) saem.add(nele[0])
  }
  return pecas.filter((q) => !saem.has(q))
}

/** As miudezas que a arrumação já deixou no móvel, para não repetir: a vela dela conta como a luz da mesa. */
function jaNoMovel(deCima: readonly PecaPosta[]): Set<NomeDaMiudeza> {
  const nomes = new Set<NomeDaMiudeza>()
  for (const q of deCima) {
    if (q.tipo === 'velaNoPires') for (const luz of ACENDEM) nomes.add(luz)
    if (q.tipo === 'canecasEJarro') nomes.add('canecas')
    if (q.tipo === 'pratoDeCarne' || q.tipo === 'centroDeMesa') nomes.add('assado').add('centro')
  }
  return nomes
}

/** Quantas cabem lado a lado num tampo em fila. */
const cabemNaFila = (tampo: TampoNoMundo, lado: number): number => limitar(Math.floor((tampo.meioLargura * 2) / (COMPRIMENTO_POR_COISA * lado)), 1, COISAS_EM_CIMA.maximo)

/** Quantas coisas o móvel mostra: a Pouca fica na metade de baixo do "até quantas", a Muita vai ao teto. Nunca cai quando o "até quantas" sobe. */
function quantasNoMovel(o: PedidoDeCima, tampo: TampoNoMundo, lado: number): number {
  const metade = Math.ceil(o.quantos / 2)
  const [de, ate] = o.quantidade === 'pouca' ? [1, metade] : o.quantidade === 'media' ? [metade, o.quantos] : [o.quantos, o.quantos]
  const querido = de + Math.floor(o.sorte() * (ate - de + 1))
  if (tampo.jeito === 'mesa' && tampo.meiaAltura * 2 >= FUNDO_DE_MESA * lado) return querido
  return limitar(querido, 1, cabemNaFila(tampo, lado))
}

/** Os lugares da mesa: um por cadeira encostada nela, mais os assentos que já vêm no desenho. */
function lugaresDaMesa(a: Pick<Apoio, 'movel' | 'tampo'>, pecas: readonly PecaPosta[], lado: number): LugarNaMesa[] {
  const { tampo, movel } = a
  const out: LugarNaMesa[] = []
  for (const q of pecas) {
    if (usoDoObjeto(q.tipo)?.papel !== 'assento') continue
    const em = doMundoAoTampo(tampo, q)
    const foraX = Math.abs(em.x) - tampo.meioLargura
    const foraY = Math.abs(em.y) - tampo.meiaAltura
    if (Math.max(foraX, foraY) > CADEIRA_ATE * lado || Math.max(foraX, foraY) < 0) continue
    // De quina não senta à mesa: a cadeira do canto da sala fica de fora.
    if (foraX > 0 && foraY > 0 && !tampo.redondo) continue
    const longe = Math.hypot(em.x, em.y)
    if (tampo.redondo) out.push({ para: { x: em.x / longe, y: em.y / longe }, em })
    else if (foraX > foraY) out.push({ para: { x: Math.sign(em.x), y: 0 }, em })
    else out.push({ para: { x: 0, y: Math.sign(em.y) }, em })
  }
  const desenhados = tampo.redondo ? (usoDoObjeto(movel.tipo)?.lugares ?? 0) : 0
  for (let k = 0; k < desenhados; k += 1) {
    const ang = (k / desenhados) * 2 * Math.PI
    const para = { x: Math.sin(ang), y: Math.cos(ang) }
    out.push({ para, em: { x: para.x * tampo.meioLargura * 2, y: para.y * tampo.meiaAltura * 2 } })
  }
  return out
}

/** A coisa cabe ali: inteira no tampo (ou no móvel, a que vai até a beira dele) e sem encostar em nada. */
function cabeNoTampo(a: Apoio, r: RetanguloGirado, lado: number, noMovelInteiro: boolean): boolean {
  if (!dentroDoTampo(noMovelInteiro ? (tampoInteiro(a.movel) ?? a.tampo) : a.tampo, r)) return false
  const folga = 2 * FOLGA_CASAS * lado
  const comFolga = { ...r, largura: r.largura + folga, altura: r.altura + folga }
  // A mesa cheia tenta centenas de lugares: os círculos de dentro e de fora decidem quase todos sem a conta dos cantos.
  const perto: RetanguloGirado[] = []
  const dentro = Math.min(comFolga.largura, comFolga.altura) / 2
  const fora = Math.hypot(comFolga.largura, comFolga.altura) / 2
  for (const lista of [a.emCima, a.estorvam])
    for (const q of lista) {
      const longe = Math.hypot(q.x - r.x, q.y - r.y)
      if (longe < dentro + Math.min(q.largura, q.altura) / 2) return false
      if (longe < fora + Math.hypot(q.largura, q.altura) / 2) perto.push(q)
    }
  return perto.length === 0 || posicaoValida(comFolga, { paredes: [], portas: [], lado, outras: perto }).ok
}

/** Os tamanhos em que a coisa pode ir para o tampo, em casas, do maior ao menor. */
export function tamanhosDaMiudeza(m: PecaDaMiudeza): { readonly largura: number; readonly altura: number }[] {
  return ESCALAS.filter((escala) => escala >= (m.menorEscala ?? 0) && Math.min(m.largura, m.altura) * escala >= LADO_MINIMO_CASAS).map((escala) => ({ largura: m.largura * escala, altura: m.altura * escala }))
}

/** Põe a coisa no lugar querido do tampo (px, no quadro dele), ou perto, encolhendo se precisar. */
function porPerto(a: Apoio, m: PecaDaMiudeza, alvo: RegionPoint, giro: number, lado: number): RetanguloGirado | null {
  for (const tamanho of tamanhosDaMiudeza(m)) {
    const largura = tamanho.largura * lado
    const altura = tamanho.altura * lado
    const tentar = (dx: number, dy: number): RetanguloGirado | null => {
      const r = { ...doTampoAoMundo(a.tampo, { x: alvo.x + dx, y: alvo.y + dy }), largura, altura, giro: giroLimpo(giro + a.tampo.giro) }
      return cabeNoTampo(a, r, lado, m.noMovelInteiro === true) ? r : null
    }
    const noLugar = tentar(0, 0)
    if (noLugar !== null) return noLugar
    for (const passo of PASSOS_DA_PROCURA)
      for (let k = 0; k < DIRECOES_DA_PROCURA; k += 1) {
        const ang = (k / DIRECOES_DA_PROCURA) * 2 * Math.PI
        const perto = tentar(Math.cos(ang) * passo * lado, Math.sin(ang) * passo * lado)
        if (perto !== null) return perto
      }
  }
  return null
}

/** As miudezas da lista na ordem de tentar: a menos usada na sala primeiro, a mais provável antes, e um pouco de sorte. */
function naOrdem(lista: readonly NomeDaMiudeza[], a: Apoio, memoria: Memoria, o: PedidoDeCima): NomeDaMiudeza[] {
  return lista
    .filter((nome) => !a.nomes.has(nome) && (memoria.luzes > 0 || !ACENDEM.has(nome)) && !(UMA_POR_SALA.has(nome) && memoria.usos.has(nome)))
    .map((nome, k) => ({ nome, nota: (memoria.usos.get(nome) ?? 0) + k * 0.14 + o.sorte() * 0.6 }))
    .sort((x, y) => x.nota - y.nota)
    .map((x) => x.nome)
}

const sorteada = <T>(lista: readonly T[] | undefined, usos: number, sorte: () => number): T | undefined =>
  lista === undefined || lista.length === 0 ? undefined : lista[(usos + Math.floor(sorte() * lista.length)) % lista.length]

/** Põe a primeira miudeza da lista que cabe. `alvo` recebe o tamanho dela, porque a da beira recua pela metade do fundo. */
function porUma(a: Apoio, lista: readonly NomeDaMiudeza[], alvo: (m: PecaDaMiudeza) => RegionPoint, giro: number, memoria: Memoria, o: PedidoDeCima, lado: number): PecaPosta | null {
  for (const nome of lista) {
    const m = miudezaDaEpoca(nome, o.epoca)
    if (m === null) continue
    const r = porPerto(a, m, alvo(m), giro, lado)
    if (r === null) continue
    const usos = memoria.usos.get(nome) ?? 0
    memoria.usos.set(nome, usos + 1)
    if (ACENDEM.has(nome)) memoria.luzes -= 1
    a.emCima.push(r)
    a.nomes.add(nome)
    // Uma luz por mesa: a vela ao lado do lampião parece sobra.
    if (ACENDEM.has(nome)) for (const luz of ACENDEM) a.nomes.add(luz)
    const forma = sorteada(m.formas, 0, o.sorte)
    const versao = sorteada(m.versoes, usos, o.sorte)
    return { peca: `${a.movel.peca}:emCima`, tipo: m.id, ...r, emCima: true, ...(forma === undefined ? {} : { forma }), ...(versao === undefined || versao === '' ? {} : { versao }) }
  }
  return null
}

/** A mesa com cadeiras: um lugar na frente de quem senta, já posto, e o resto no meio, nos passos. */
function naMesa(a: Apoio, lugares: readonly LugarNaMesa[], mostra: number, tema: TemaDaSala, memoria: Memoria, o: PedidoDeCima, lado: number): Arrumacao {
  const postas: PecaPosta[] = []
  const { meioLargura, meiaAltura, redondo } = a.tampo
  const cabem = Math.max(0, COISAS_EM_CIMA.maximo - a.arrumadas)
  const paraLugares = Math.min(lugares.length, cabem, tema.come === true ? PRATOS_POR_MESA : 1)
  // Quem está mais longe do que já tem na mesa ganha o prato primeiro: um de cada lado, e não dois juntos.
  const livres = [...lugares]
  for (let k = 0; k < paraLugares && livres.length > 0; k += 1) {
    const jaPostos = a.emCima.map((r) => doMundoAoTampo(a.tampo, r))
    const nota = (l: LugarNaMesa): number => Math.min(...jaPostos.map((q) => Math.hypot(q.x - l.em.x, q.y - l.em.y)), 9 * lado)
    livres.sort((x, y) => nota(y) - nota(x))
    const lugar = jaPostos.length === 0 ? livres.splice(Math.floor(o.sorte() * livres.length), 1)[0] : livres.splice(0, 1)[0]
    const giro = (Math.atan2(-lugar.para.x, lugar.para.y) * 180) / Math.PI + solto(o.sorte, GIRO_DO_LUGAR)
    // O prato pode se repetir na mesa; o resto não.
    const paraQuemCome = tema.lugar.filter((nome) => nome === 'prato' || !a.nomes.has(nome))
    const lista = tema.come === true ? paraQuemCome.slice(0, o.sorte() < 0.75 ? 1 : undefined) : naOrdem(tema.lugar, a, memoria, o)
    const posta = porUma(
      a,
      lista,
      (m) => {
        const recuo = (m.altura / 2 + FOLGA_CASAS * 1.5) * lado
        if (redondo) return { x: lugar.para.x * (meioLargura - recuo * 1.25), y: lugar.para.y * (meiaAltura - recuo * 1.25) }
        const meia = (m.largura / 2 + FOLGA_CASAS) * lado
        return lugar.para.x === 0
          ? { x: limitar(lugar.em.x, -meioLargura + meia, meioLargura - meia), y: lugar.para.y * (meiaAltura - recuo) }
          : { x: lugar.para.x * (meioLargura - recuo), y: limitar(lugar.em.y, -meiaAltura + meia, meiaAltura - meia) }
      },
      giro,
      memoria,
      o,
      lado,
    )
    if (posta !== null) postas.push(posta)
  }
  // O meio nunca é o meio exato: um pouco para um lado.
  const noMeio = (): PecaPosta | null => {
    const alvo = { x: solto(o.sorte, 1) * meioLargura * 0.45, y: solto(o.sorte, 1) * meiaAltura * 0.3 }
    return porUma(a, naOrdem(tema.meio, a, memoria, o), () => alvo, solto(o.sorte, GIRO_DO_MEIO), memoria, o, lado)
  }
  // Na mesinha não há travessa no meio: com uma coisa só, é um lugar posto.
  const mesinha = Math.max(meioLargura, meiaAltura) * 2 <= LADO_DA_MESINHA * lado
  return { mostra, postas, passos: Array.from({ length: cabem - postas.length }, () => noMeio), desiste: 2, oMeioPrimeiro: tema.come === true && !mesinha && a.arrumadas === 0 }
}

/** Em fila: o balcão, a bancada, a estante, o aparador e a mesa sem cadeira. */
function emFila(a: Apoio, lista: readonly NomeDaMiudeza[], mostra: number, memoria: Memoria, o: PedidoDeCima, lado: number): Arrumacao {
  const { meioLargura, meiaAltura } = a.tampo
  const faltam = cabemNaFila(a.tampo, lado) - a.arrumadas
  const jeitos = faltam <= 0 ? [[]] : FILAS[faltam]
  const passos = jeitos[Math.floor(o.sorte() * jeitos.length)].map((t) => (): PecaPosta | null => {
    const fundo = o.sorte()
    return porUma(
      a,
      naOrdem(lista, a, memoria, o),
      (m) => {
        const sobraX = Math.max(0, meioLargura - (m.largura / 2 + FOLGA_CASAS) * lado)
        const sobraY = Math.max(0, meiaAltura - (m.altura / 2 + FOLGA_CASAS) * lado)
        // Mais para o fundo que para a beira: é onde se deixa o que não se está usando.
        return { x: t * sobraX + solto(o.sorte, 1) * 0.05 * lado, y: (fundo * 1.3 - 1) * sobraY }
      },
      solto(o.sorte, a.tampo.jeito === 'estante' ? GIRO_DA_FILA / 2 : GIRO_DA_FILA),
      memoria,
      o,
      lado,
    )
  })
  return { mostra, postas: [], passos, desiste: COISAS_EM_CIMA.maximo, oMeioPrimeiro: false }
}

/** As coisas novas de um móvel, na ordem de entrar. Os passos andam em rodadas (a 1ª de cada móvel, depois a 2ª): o que há de mais raro na sala fica à vista mesmo com a régua baixa. */
function porEmRodadas(arrumacoes: readonly Arrumacao[]): readonly (readonly PecaPosta[])[] {
  const doMeio = arrumacoes.map((): PecaPosta[] => [])
  const semCaber = arrumacoes.map(() => 0)
  for (let volta = 0; volta < COISAS_EM_CIMA.maximo; volta += 1)
    arrumacoes.forEach((m, i) => {
      if (volta >= m.passos.length || semCaber[i] >= m.desiste) return
      const posta = m.passos[volta]()
      semCaber[i] = posta === null ? semCaber[i] + 1 : 0
      if (posta !== null) doMeio[i].push(posta)
    })
  return arrumacoes.map((m, i) => (m.oMeioPrimeiro ? [...doMeio[i].slice(0, 1), ...m.postas, ...doMeio[i].slice(1)] : [...m.postas, ...doMeio[i]]))
}

/**
 * O que é um por sala e a arrumação já pôs (a balança no balcão da loja) conta como usado: sem isto a loja saía com duas
 * (28/12/2026). Só na época moderna: na medieval a conta trocaria as coisas de toda sala que já era assim.
 */
function jaNaSala(pecas: readonly PecaPosta[]): Map<NomeDaMiudeza, number> {
  const postos = new Set(pecas.map((q) => q.tipo))
  return new Map([...UMA_POR_SALA].filter((nome) => MIUDEZAS[nome].some(({ id }) => postos.has(id))).map((nome) => [nome, 1]))
}

/** As coisas de cima dos móveis já postos: só as novas, na ordem dos móveis. */
export function coisasEmCima(pecas: readonly PecaPosta[], o: PedidoDeCima, lado: number): PecaPosta[] {
  const tema = temaDoModelo(o.modeloId, o.epoca)
  const deCima = pecas.filter(pousaNoTampo)
  const penduradas = pecas.filter(pende)
  const apoios: Apoio[] = []
  for (const movel of pecas) {
    const tampo = tampoNoMundo(movel)
    if (tampo === null) continue
    const nele = deCima.filter((q) => naPegada(movel, q))
    apoios.push({ movel, tampo, emCima: [...nele], arrumadas: nele.length, estorvam: [...tampo.jaTem, ...penduradas, ...o.fixos], nomes: jaNoMovel(nele) })
  }
  const altos = apoios.filter((a) => a.tampo.jeito !== 'baixo')
  const acesas = deCima.filter((q) => q.tipo === 'velaNoPires').length
  const memoria: Memoria = { usos: o.epoca === 'moderno' ? jaNaSala(pecas) : new Map(), luzes: limitar(Math.ceil(altos.length / 2), 1, LUZES_POR_SALA) - acesas }
  const arrumacoes = altos.map((a) => {
    const mostra = quantasNoMovel(o, a.tampo, lado)
    const lugares = a.tampo.jeito === 'mesa' && a.tampo.meiaAltura * 2 >= FUNDO_DE_MESA * lado ? lugaresDaMesa(a, pecas, lado) : []
    if (lugares.length > 0) return naMesa(a, lugares, mostra, tema, memoria, o, lado)
    return emFila(a, a.tampo.jeito === 'estante' || a.tampo.jeito === 'aparador' ? tema.alto : tema.fila, mostra, memoria, o, lado)
  })
  const out = porEmRodadas(arrumacoes).flatMap((novas, i) => novas.slice(0, Math.max(0, arrumacoes[i].mostra - altos[i].arrumadas)))
  // A sala cheia demais para uma mesa (o paiol pequeno): uma caixa ou um barril serve de apoio.
  let semApoio = !pecas.some((q) => ehMovelDeApoio(q.tipo))
  for (const a of apoios) {
    if (a.tampo.jeito !== 'baixo' || a.emCima.length > 0 || (o.sorte() >= CHANCE_NO_BAIXO[o.quantidade] && !semApoio)) continue
    const posta = porUma(a, naOrdem(tema.baixo, a, memoria, o), () => ({ x: solto(o.sorte, 0.06) * lado, y: solto(o.sorte, 0.06) * lado }), solto(o.sorte, GIRO_DO_MEIO), memoria, o, lado)
    if (posta === null) continue
    out.push(posta)
    semApoio = false
  }
  return out
}
