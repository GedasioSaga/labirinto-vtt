import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { epocaDoObjeto } from '../../lib/mobilia/epocaDoObjeto'
import { pegadaGirada } from './colocacao'
import { type Lado, LADOS } from './gradeDaSala'

/*
 * OS GRUPOS DO MEIO (24/12/2026, item 17): o que se põe no pedaço vazio da loja, da cozinha, da taverna e da sala de
 * estar, sempre um conjunto que se lê sozinho e nunca uma peça solta. Vêm de `docs/design/referencias-casas/`: a ilha de
 * estantes de costas e a mesa de mostra (`loja.md` §2, B e D), a mesa solta com os lugares (`cozinha.md` §2, C e D), a
 * mesa a mais em xadrez irregular (`taverna.md` §1) e a segunda zona da sala (`sala-de-estar.md` §2, D). Aqui só mora O
 * QUE entra; ONDE entra é `lugarDoGrupo.ts`. Só peças do catálogo de hoje.
 */

/** Uma peça do grupo, em casas a partir do meio dele; `costas` é o lado para onde ficam as costas dela. */
export interface PecaDoGrupo {
  readonly tipo: TipoMobilia
  readonly x: number
  readonly y: number
  readonly costas: Lado
  /** Pode sair um pouco torta, como quem levantou agora. */
  readonly solta?: true
}

export interface GrupoDoMeio {
  readonly id: string
  readonly pecas: readonly PecaDoGrupo[]
  /** De costas para uma parede (o norte do grupo encosta nela); ausente = solto no meio. */
  readonly naParede?: true
}

/** O que a receita precisa saber da sala. */
export interface CenaDoMeio {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
  /** Quantas de cada tipo a sala já tem. */
  readonly quantas: (tipo: TipoMobilia) => number
  readonly enfeites: boolean
  readonly sorte: () => number
}

export interface ReceitaDoMeio {
  readonly epoca?: Epoca
  readonly padroes?: readonly PadraoDaZona[]
  readonly variantes?: readonly string[]
  /** Quantas vezes o grupo entra na mesma sala. */
  readonly vezes: number
  readonly monta: (c: CenaDoMeio) => GrupoDoMeio | null
}

/** Do assento à beira da mesa, em casas (`objetos-e-paredes.md`, regra 8: 0 a 0,25). */
const DA_MESA = 0.1
/** Da coisa pequena ao móvel dela. */
const COLADA = 0.06

const medida = (tipo: TipoMobilia, costas: Lado): { w: number; h: number } => {
  const deitada = costas === 'leste' || costas === 'oeste'
  const p = pegadaGirada(tipo, deitada ? 90 : 0)
  return { w: p.largura, h: p.altura }
}

/** Um assento encostado no lado `lado` da mesa, virado para ela; `ao` anda ao longo do lado, a partir do meio. */
function assento(mesa: TipoMobilia, tipo: TipoMobilia, lado: Lado, ao = 0): PecaDoGrupo {
  const m = medida(mesa, 'norte')
  const a = medida(tipo, lado)
  const torto = a.w <= 0.7 && a.h <= 0.7 ? { solta: true as const } : {} // o literal `true` é o tipo do campo
  if (lado === 'norte' || lado === 'sul') return { tipo, x: ao, y: (lado === 'norte' ? -1 : 1) * (m.h / 2 + DA_MESA + a.h / 2), costas: lado, ...torto }
  return { tipo, x: (lado === 'oeste' ? -1 : 1) * (m.w / 2 + DA_MESA + a.w / 2), y: ao, costas: lado, ...torto }
}

/** A mesa com os assentos em volta: `lados` diz quantos em cada lado. */
export function mesaCom(id: string, mesa: TipoMobilia, cadeira: TipoMobilia, lados: Readonly<Partial<Record<Lado, number>>>): GrupoDoMeio {
  const m = medida(mesa, 'norte')
  const pecas: PecaDoGrupo[] = [{ tipo: mesa, x: 0, y: 0, costas: 'norte' }]
  for (const lado of LADOS) {
    const n = lados[lado] ?? 0
    const comprido = lado === 'norte' || lado === 'sul' ? m.w : m.h
    for (let k = 0; k < n; k += 1) pecas.push(assento(mesa, cadeira, lado, ((k + 0.5) / n - 0.5) * comprido))
  }
  return { id, pecas }
}

/** A ilha: duas fileiras de `n` peças de costas uma na outra, com a `ponta` (ou nada) fechando cada lado curto. */
function ilha(id: string, tipos: readonly TipoMobilia[], n: number, ponta?: TipoMobilia): GrupoDoMeio {
  const p = medida(tipos[0], 'norte')
  const pecas: PecaDoGrupo[] = []
  for (let k = 0; k < n; k += 1) {
    const x = (k - (n - 1) / 2) * p.w
    pecas.push({ tipo: tipos[k % tipos.length], x, y: p.h / 2, costas: 'norte' }, { tipo: tipos[(k + 1) % tipos.length], x, y: -p.h / 2, costas: 'sul' })
  }
  if (ponta !== undefined) {
    const q = medida(ponta, 'leste')
    for (const lado of [-1, 1] as const) pecas.push({ tipo: ponta, x: lado * ((n * p.w) / 2 + COLADA + q.w / 2), y: 0, costas: lado < 0 ? 'leste' : 'oeste' })
  }
  return { id, pecas }
}

/** A gôndola do mercado: `n` módulos de duas faces em linha, com a ponta em cada lado curto. */
function gondolas(n: number): GrupoDoMeio {
  const tipos: readonly TipoMobilia[] = ['gondola', 'gondolaB']
  const p = medida('gondola', 'norte')
  const q = medida('pontaDeGondola', 'leste')
  const pecas: PecaDoGrupo[] = Array.from({ length: n }, (_, k) => ({ tipo: tipos[k % 2], x: (k - (n - 1) / 2) * p.w, y: 0, costas: 'norte' as const })) // o literal é o `Lado`
  pecas.push({ tipo: 'pontaDeGondola', x: -((n * p.w) / 2 + q.w / 2), y: 0, costas: 'leste' }, { tipo: 'pontaDeGondola', x: (n * p.w) / 2 + q.w / 2, y: 0, costas: 'oeste' })
  return { id: 'gondolas', pecas }
}

/** A mesa de mostra da loja: a mercadoria em cima (o acabamento põe) e a que não cabe nela colada nas pontas. */
function mostra(mesa: TipoMobilia, pontas: readonly TipoMobilia[]): GrupoDoMeio {
  const m = medida(mesa, 'norte')
  const pecas: PecaDoGrupo[] = [{ tipo: mesa, x: 0, y: 0, costas: 'norte' }]
  pontas.forEach((tipo, k) => {
    const a = medida(tipo, 'norte')
    const lado = k % 2 === 0 ? -1 : 1
    pecas.push({ tipo, x: lado * (m.w / 2 + COLADA + a.w / 2), y: k < 2 ? 0 : a.h * 0.9, costas: 'norte' })
  })
  return { id: 'mostra', pecas }
}

/** A conversa: a mesa baixa no meio do tapete e uma poltrona em cada ponta, uma de frente para a outra. */
function conversa(c: CenaDoMeio): GrupoDoMeio {
  const base = mesaCom('conversa', 'mesaDeCentro', 'poltrona', { leste: 1, oeste: 1 })
  return { id: base.id, pecas: c.enfeites && c.quantas('tapete') === 0 ? [{ tipo: 'tapete', x: 0, y: 0, costas: 'norte' }, ...base.pecas] : base.pecas }
}

/** O monte de uma mercadoria só (`deposito.md`, DE-5), solto no meio: `colunas` x `linhas` peças juntas. */
function monte(tipo: TipoMobilia, colunas: number, linhas: number): GrupoDoMeio {
  const p = medida(tipo, 'norte')
  const pecas = Array.from({ length: colunas * linhas }, (_, n): PecaDoGrupo => ({
    tipo, x: ((n % colunas) - (colunas - 1) / 2) * (p.w + COLADA), y: (Math.floor(n / colunas) - (linhas - 1) / 2) * (p.h + COLADA), costas: 'norte',
  }))
  return { id: `monte:${tipo}`, pecas }
}

/** A pilha grande com duas coisas miúdas iguais coladas em cada lado: é ela que segura o monte no meio da sala. */
function pilhaCom(pilha: TipoMobilia, dosLados: readonly [TipoMobilia, TipoMobilia]): GrupoDoMeio {
  const m = medida(pilha, 'norte')
  const pecas = dosLados.flatMap((tipo, k): PecaDoGrupo[] => {
    const a = medida(tipo, 'norte')
    const x = (k === 0 ? -1 : 1) * (m.w / 2 + COLADA + a.w / 2)
    return [-1, 1].map((lado) => ({ tipo, x, y: (lado * (a.h + COLADA)) / 2, costas: 'norte' }))
  })
  return { id: `pilha:${dosLados.join()}`, pecas: [{ tipo: pilha, x: 0, y: 0, costas: 'norte' }, ...pecas] }
}

/** O corredor entre duas fileiras do mesmo depósito, em casas: passa quem carrega um saco (`deposito.md`, DE-2). */
const ENTRE_FILEIRAS = 1.1
/** Duas fileiras paralelas com o corredor entre elas. */
function duasFileiras(a: GrupoDoMeio, b: GrupoDoMeio): GrupoDoMeio {
  const fundo = (g: GrupoDoMeio, lado: -1 | 1): number => Math.max(...g.pecas.map((p) => lado * p.y + medida(p.tipo, p.costas).h / 2))
  const [sobe, desce] = [fundo(a, 1) + ENTRE_FILEIRAS / 2, fundo(b, -1) + ENTRE_FILEIRAS / 2]
  return { id: `${a.id}+${b.id}`, pecas: [...a.pecas.map((p) => ({ ...p, y: p.y - sobe })), ...b.pecas.map((p) => ({ ...p, y: p.y + desce }))] }
}

/** Uma peça só, de costas na parede. */
export const daParede = (tipo: TipoMobilia): GrupoDoMeio => ({ id: `parede:${tipo}`, pecas: [{ tipo, x: 0, y: 0, costas: 'norte' }], naParede: true })

/** A mesa encostada, com um assento em cada ponta: o que cabe na sala pequena, em que a mesa solta fecha a passagem. */
export const mesaNaParede = (mesa: TipoMobilia, cadeira: TipoMobilia, lados: Readonly<Partial<Record<Lado, number>>> = { leste: 1, oeste: 1 }): GrupoDoMeio => ({ ...mesaCom(`parede:${mesa}`, mesa, cadeira, lados), naParede: true })

/** O assento que a sala já usa, para a mesa nova não destoar; sem nenhum, o primeiro da lista. */
function daSala(c: CenaDoMeio, lista: readonly TipoMobilia[]): TipoMobilia {
  const daEpoca = lista.filter((t) => epocaDoObjeto(t) === 'ambas' || epocaDoObjeto(t) === c.epoca)
  return daEpoca.find((t) => c.quantas(t) > 0) ?? daEpoca[Math.floor(c.sorte() * Math.min(2, daEpoca.length))] ?? 'banqueta'
}

const CADEIRAS: readonly TipoMobilia[] = ['cadeira', 'cadeiraDeEspaldarAlto', 'banqueta']
const CADEIRAS_POBRES: readonly TipoMobilia[] = ['cadeiraRemendada', 'banqueta', 'cadeira']
export const cadeiraDaCena = (c: CenaDoMeio): TipoMobilia => daSala(c, c.padrao === 'pobre' ? CADEIRAS_POBRES : CADEIRAS)
const MEDIEVAL = { epoca: 'medieval' } as const // o literal é a `Epoca`
const MODERNO = { epoca: 'moderno' } as const // idem

/** As estantes que cada loja usa na ilha: a da loja de livros é de livros. */
const ESTANTE_DA_LOJA: Readonly<Record<string, readonly TipoMobilia[]>> = {
  boticario: ['gaveteiroDeBoticario'], livraria: ['estanteDeLivros'], armasEArmaduras: ['suporteDeArmas'],
}
const LOJAS_DE_ESTANTE = ['base', 'penhores', 'boticario', 'livraria', 'armasEArmaduras']
const LOJAS_DE_MOSTRA = ['base', 'penhores', 'boticario', 'armasEArmaduras']
/** O que fica nas pontas da mesa de mostra de cada loja; fora daqui, a feira de sempre. */
const PONTAS_DA_MOSTRA: Readonly<Record<string, readonly TipoMobilia[]>> = { penhores: ['bau', 'vaso'], armasEArmaduras: ['barril', 'caixa'] }
/** As pontas da loja da cena: a de penhores de hoje guarda em caixa, não em baú. */
const pontasDaMostra = (c: CenaDoMeio): readonly TipoMobilia[] | undefined =>
  PONTAS_DA_MOSTRA[c.variante]?.map((tipo) => (c.epoca === 'moderno' && tipo === 'bau' ? 'caixa' : tipo))

/** Com as paredes já cheias de livro, o meio da livraria é a mesa de ler, e não mais uma estante. */
const ESTANTES_NAS_PAREDES = 5
const jaTemEstantes = (c: CenaDoMeio): boolean => c.variante === 'livraria' && c.quantas('estanteDeLivros') > ESTANTES_NAS_PAREDES

const LOJA: readonly ReceitaDoMeio[] = [
  { ...MODERNO, variantes: ['base', 'conveniencia'], vezes: 2, monta: () => gondolas(2) },
  { ...MODERNO, variantes: ['base', 'conveniencia'], vezes: 2, monta: () => gondolas(1) },
  { variantes: LOJAS_DE_ESTANTE, vezes: 1, monta: (c) => ((c.epoca === 'moderno' && c.variante === 'base') || jaTemEstantes(c) ? null : ilha('estantes', ESTANTE_DA_LOJA[c.variante] ?? ['prateleiraDeDeposito'], 2)) },
  { variantes: LOJAS_DE_ESTANTE, vezes: 2, monta: (c) => ((c.epoca === 'moderno' && c.variante === 'base') || jaTemEstantes(c) ? null : ilha('estantes', ESTANTE_DA_LOJA[c.variante] ?? ['prateleiraDeDeposito'], 1)) },
  { ...MEDIEVAL, variantes: ['base'], vezes: 1, monta: () => mostra('bancaDeFrutas', ['cestoDeVime', 'sacosDeGrao']) },
  // O alfaiate corta o pano numa mesa lisa (`loja.md`), nunca na tábua de cozinha: o rolo e o baú (hoje, o manequim) ficam na ponta dela.
  { variantes: ['alfaiate'], vezes: 1, monta: () => mostra('mesa', ['rolosDeTecido']) },
  { variantes: ['alfaiate'], vezes: 1, monta: (c) => mostra('mesa', [c.epoca === 'moderno' ? 'manequimDeLoja' : 'bau']) },
  // Na livraria a mesa do meio é de ler: tem cadeira, e nenhum cesto de feira.
  { variantes: ['livraria'], vezes: 1, monta: (c) => mesaCom('leitura', 'mesa', cadeiraDaCena(c), { norte: 1, sul: 2 }) },
  { variantes: ['livraria'], vezes: 2, monta: (c) => mesaCom('leitura', 'mesaQuadrada', cadeiraDaCena(c), { leste: 1, oeste: 1 }) },
  { ...MEDIEVAL, variantes: LOJAS_DE_MOSTRA, vezes: 2, monta: (c) => mostra('mesa', pontasDaMostra(c) ?? ['barril', 'cestoDeVime']) },
  { ...MODERNO, variantes: LOJAS_DE_MOSTRA, vezes: 2, monta: (c) => mostra('mesa', pontasDaMostra(c) ?? ['expositorGiratorio', 'caixa']) },
  { variantes: LOJAS_DE_MOSTRA, vezes: 1, monta: (c) => mostra('mesa', (pontasDaMostra(c) ?? [c.epoca === 'moderno' ? 'expositorGiratorio' : 'cestoDeVime']).slice(0, 1)) },
  { variantes: LOJAS_DE_MOSTRA, vezes: 1, monta: (c) => mostra('mesaQuadrada', (pontasDaMostra(c) ?? [c.epoca === 'moderno' ? 'expositorGiratorio' : 'cestoDeVime']).slice(-1)) },
]
const LOJA_NA_PAREDE: readonly TipoMobilia[] = ['prateleiraDeDeposito', 'aparador', 'sacosDeGrao', 'barril', 'caixa', 'cestoDeVime', 'vaso', 'engradados']
/** O que a loja e a lanchonete de hoje não guardam na parede (28/12/2026): são de taverna medieval. */
const DE_TAVERNA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['sacosDeGrao', 'barril', 'barrisDeitados', 'cestoDeVime'])

const temMesa = (c: CenaDoMeio): boolean => (['mesa', 'mesaQuadrada', 'mesaDeCaixote', 'mesaRedonda', 'mesaDeCorte'] as const).some((t) => c.quantas(t) > 0) // o literal é o `TipoMobilia`

const COZINHA: readonly ReceitaDoMeio[] = [
  { padroes: ['pobre'], vezes: 1, monta: () => mesaCom('comprida', 'mesa', 'bancoCorrido', { norte: 1, sul: 1 }) },
  { padroes: ['pobre'], vezes: 1, monta: (c) => mesaCom('caixote', 'mesaDeCaixote', daSala(c, CADEIRAS_POBRES), { norte: 1, sul: 1 }) },
  { padroes: ['medio', 'rico'], vezes: 1, monta: (c) => mesaCom('comprida', 'mesa', cadeiraDaCena(c), { norte: 2, sul: 2 }) },
  { padroes: ['medio', 'rico'], vezes: 1, monta: (c) => mesaCom('redonda', 'mesaRedonda', cadeiraDaCena(c), { norte: 1, sul: 1, leste: 1, oeste: 1 }) },
  { vezes: 1, monta: (c) => mesaCom('quadrada', 'mesaQuadrada', cadeiraDaCena(c), { norte: 1, sul: 1 }) },
  // Na cozinha pequena, uma mesa só, de lado na parede: com dois lugares, com um na ponta, com um na frente.
  ...([{ leste: 1, oeste: 1 }, { leste: 1 }, { oeste: 1 }, { sul: 1 }] as const).map((lados): ReceitaDoMeio => ({ // o literal é o `Lado` de cada lugar
    vezes: 1, monta: (c) => (temMesa(c) ? null : mesaNaParede(c.padrao === 'pobre' ? 'mesaDeCaixote' : 'mesaQuadrada', cadeiraDaCena(c), lados)),
  })),
]
const COZINHA_NA_PAREDE: readonly TipoMobilia[] = ['armario', 'aparador', 'prateleiraDePotes', 'sacosDeGrao', 'barril', 'cestoDeVime', 'vaso']

const TAVERNA: readonly ReceitaDoMeio[] = [
  { ...MEDIEVAL, vezes: 2, monta: () => mesaCom('comprida', 'mesa', 'bancoCorrido', { norte: 1, sul: 1 }) },
  { ...MEDIEVAL, vezes: 1, monta: () => ({ id: 'deSeis', pecas: [{ tipo: 'mesaRedondaDeSeis', x: 0, y: 0, costas: 'norte' }] }) },
  { ...MEDIEVAL, vezes: 2, monta: () => mesaCom('barril', 'barrilMesa', 'banqueta', { norte: 1, sul: 1, oeste: 1 }) },
  { vezes: 3, monta: (c) => mesaCom('redonda', 'mesaRedonda', cadeiraDaCena(c), { norte: 1, sul: 1, leste: 1, oeste: 1 }) },
  { vezes: 3, monta: (c) => mesaCom('quadrada', c.padrao === 'pobre' ? 'mesaDeCaixote' : 'mesaQuadrada', cadeiraDaCena(c), { leste: 1, oeste: 1, sul: 1 }) },
  { ...MODERNO, vezes: 2, monta: (c) => mesaCom('comprida', 'mesa', cadeiraDaCena(c), { norte: 2, sul: 2 }) },
  { ...MODERNO, variantes: ['base', 'barDeBeco', 'casaDeJogo'], vezes: 1, monta: (c) => (c.quantas('mesaDeSinuca') > 0 ? null : { id: 'sinuca', pecas: [{ tipo: 'mesaDeSinuca', x: 0, y: 0, costas: 'norte' }] }) },
]
const TAVERNA_NA_PAREDE: readonly TipoMobilia[] = ['barril', 'aparador', 'barrisDeitados', 'vaso', 'caixa']

const SALA_DE_ESTAR: readonly ReceitaDoMeio[] = [
  { ...MODERNO, vezes: 1, monta: (c) => (c.quantas('mesaDeCentro') > 0 ? null : conversa(c)) },
  { ...MEDIEVAL, padroes: ['pobre'], vezes: 1, monta: () => mesaCom('comprida', 'mesa', 'bancoCorrido', { norte: 1, sul: 1 }) },
  { padroes: ['pobre'], vezes: 1, monta: (c) => mesaCom('caixote', 'mesaDeCaixote', daSala(c, CADEIRAS_POBRES), { leste: 1, oeste: 1 }) },
  { padroes: ['medio', 'rico'], vezes: 1, monta: (c) => mesaCom('redonda', 'mesaRedonda', cadeiraDaCena(c), { norte: 1, sul: 1, leste: 1, oeste: 1 }) },
  { vezes: 1, monta: (c) => mesaCom('quadrada', 'mesaQuadrada', cadeiraDaCena(c), { leste: 1, oeste: 1 }) },
  { padroes: ['medio', 'rico'], vezes: 1, monta: (c) => (c.quantas('escrivaninha') > 0 ? null : { ...mesaCom('parede:escrivaninha', 'escrivaninha', cadeiraDaCena(c), { sul: 1 }), naParede: true }) },
]
const SALA_NA_PAREDE: readonly TipoMobilia[] = ['estanteDeLivros', 'aparador', 'bau', 'prateleiraDePotes', 'cestoDeVime', 'vaso']
/** A casa pobre guarda o mantimento na sala (`sala-de-estar.md` §2, A). */
const SALA_POBRE_NA_PAREDE: readonly TipoMobilia[] = ['sacosDeGrao', 'barril', 'bancoCorrido', 'caixa']

const DESPENSAS = ['despensa', 'poraoDeRaizes']
const ARMAZENS = ['base', 'armazemDoMercador']
/** O que cada depósito grande amontoa no meio, em blocos do mesmo tipo com o corredor em volta (`deposito.md`, DE-4, DE-5 e DE-12). */
const DEPOSITO: readonly ReceitaDoMeio[] = [
  { variantes: ARMAZENS, vezes: 1, monta: () => ilha('estantes', ['prateleiraDeDeposito'], 2) },
  { variantes: ARMAZENS, vezes: 1, monta: () => ilha('estantes', ['prateleiraDeDeposito'], 1) },
  { ...MODERNO, variantes: ARMAZENS, vezes: 2, monta: () => monte('paletesDeMadeira', 3, 2) },
  { ...MODERNO, variantes: ARMAZENS, vezes: 2, monta: () => monte('paletesDeMadeira', 2, 2) },
  { variantes: ARMAZENS, vezes: 1, monta: () => pilhaCom('pilhaDeCaixas', ['barril', 'caixa']) },
  { variantes: ARMAZENS, vezes: 1, monta: () => monte('pilhaDeCaixas', 2, 1) },
  // A despensa e o porão grandes: a estante de duas faces no meio e o mantimento em montes.
  { variantes: DESPENSAS, vezes: 1, monta: () => duasFileiras(ilha('potes', ['prateleiraDePotes'], 2), pilhaCom('pilhaDeCaixas', ['barril', 'sacosDeGrao'])) },
  { variantes: DESPENSAS, vezes: 1, monta: () => duasFileiras(ilha('estantes', ['prateleiraDeDeposito'], 1), pilhaCom('pilhaDeCaixas', ['barril', 'caixa'])) },
  { variantes: DESPENSAS, vezes: 1, monta: () => ilha('potes', ['prateleiraDePotes'], 2) },
  { variantes: DESPENSAS, vezes: 1, monta: () => ilha('estantes', ['prateleiraDeDeposito'], 1) },
  { variantes: DESPENSAS, vezes: 1, monta: () => pilhaCom('pilhaDeCaixas', ['barril', 'sacosDeGrao']) },
  { variantes: DESPENSAS, vezes: 1, monta: () => monte('sacosEmPilha', 2, 1) },
  // A adega: a fileira dupla de barris deitados, com as cabeças para os dois corredores, e a mesa de provar (`adega.md` §2, B e C).
  { variantes: ['adega'], vezes: 1, monta: () => ilha('barris', ['barrisDeitados'], 2) },
  { variantes: ['adega'], vezes: 1, monta: () => ilha('barris', ['barrisDeitados'], 1) },
  { variantes: ['adega'], vezes: 1, monta: (c) => (c.quantas('mesaRedonda') > 0 ? null : mesaCom('prova', 'mesaRedonda', 'banqueta', { norte: 1, sul: 1 })) },
  { variantes: ['adega'], vezes: 1, monta: () => pilhaCom('pilhaDeCaixas', ['barril', 'barril']) },
]

/**
 * A oficina de casa (24/12/2026): no cômodo de 4x5 da planta a bancada na parede é quase tudo, e o resto ficava nu. Só ela;
 * a forja, o ferrador e o carro têm o meio livre de propósito (`oficina.md`, O-13).
 */
const OFICINA_DE_CASA = ['oficinaDeBanca']
const OFICINA: readonly ReceitaDoMeio[] = [
  { variantes: OFICINA_DE_CASA, vezes: 1, monta: () => mesaCom('trabalho', 'mesa', 'banqueta', { sul: 1 }) },
  { variantes: OFICINA_DE_CASA, vezes: 1, monta: (c) => (c.quantas('mesa') > 0 ? null : mesaCom('trabalho', 'mesaQuadrada', 'banqueta', { sul: 1 })) },
  ...(['prateleiraDeDeposito', 'armarioDeFerro', 'engradados', 'caixa'] as const).map((t): ReceitaDoMeio => ({ variantes: OFICINA_DE_CASA, vezes: 1, monta: () => daParede(t) })), // o literal é o `TipoMobilia`
]

/** As receitas de cada modelo: os grupos soltos e, depois, o que fecha a parede. Modelo fora daqui fica como o arranjo o deixou. */
export const RECEITAS_DO_MEIO: Readonly<Partial<Record<string, readonly ReceitaDoMeio[]>>> = {
  loja: [...LOJA, ...LOJA_NA_PAREDE.map((t): ReceitaDoMeio => ({ ...(DE_TAVERNA.has(t) ? MEDIEVAL : {}), vezes: t === 'prateleiraDeDeposito' ? 2 : 1, monta: () => daParede(t) }))],
  cozinha: [...COZINHA, ...COZINHA_NA_PAREDE.map((t) => ({ vezes: t === 'armario' ? 2 : 1, monta: () => daParede(t) }))],
  taverna: [...TAVERNA, ...TAVERNA_NA_PAREDE.map((t): ReceitaDoMeio => ({ vezes: t === 'barril' ? 2 : 1, monta: (c) => (c.variante === 'lanchonete' && DE_TAVERNA.has(t) ? null : daParede(t)) }))],
  deposito: DEPOSITO,
  ferraria: OFICINA,
  salaDeEstar: [...SALA_DE_ESTAR, ...SALA_NA_PAREDE.map((t) => ({ vezes: 1, monta: () => daParede(t) })), ...SALA_POBRE_NA_PAREDE.map((t): ReceitaDoMeio => ({ ...MEDIEVAL, padroes: ['pobre'], vezes: 1, monta: () => daParede(t) }))],
}

/** A receita vale nesta cena: a época, a riqueza, a variante e a época de cada peça. */
export function grupoNaCena(r: ReceitaDoMeio, c: CenaDoMeio): GrupoDoMeio | null {
  if ((r.epoca !== undefined && r.epoca !== c.epoca) || r.padroes?.includes(c.padrao) === false || r.variantes?.includes(c.variante) === false) return null
  const g = r.monta(c)
  return g === null || g.pecas.some((p) => epocaDoObjeto(p.tipo) !== 'ambas' && epocaDoObjeto(p.tipo) !== c.epoca) ? null : g
}
