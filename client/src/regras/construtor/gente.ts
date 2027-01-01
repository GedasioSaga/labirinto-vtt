/**
 * A GENTE: quem mora em cada casa sai da semente dela e da ficha do bairro, sempre igual. Só o que o mestre mudou fica gravado (na
 * casa). Também conta a cidade: moradores, ofícios e o que falta. Nada daqui pode ir para a jogadora: quem recorta é `lib/nevoa`.
 */
import { comprimento, numeroDoTexto, sorte } from '../cidade/contas'
import { NOMES_DELA, NOMES_DELE, SOBRENOMES } from '../populacao/nomesDoCenso'
import { LOJAS, OFICIOS, PRECISA, ZONAS } from './catalogo'
import type { Cidade } from './cidade'
import type { DadosDaCidade } from './dados'
import { fazer } from './fazer'
import { Recusa } from './mesa'
import { MAIS_LUGARES_NA_CASA, type Area, type Casa, type Feito, type FichaDaGente, type Npc, type Pessoa, type PessoasDaCasa, type Registros, type Tabela, type TipoDeZona, type Zona } from './tipos'
import { lojaDaCasa, sementeDaGente, tituloDaCasa } from './vestir'
import type { Mancha } from './zonas'

const JEITOS: readonly string[] = [
  'fala alto demais', 'manca da perna esquerda', 'deve dinheiro na taverna', 'coleciona botões', 'tem medo de cachorro', 'ri de tudo', 'não dorme direito', 'guarda um segredo da vizinha',
  'canta enquanto trabalha', 'conhece todos os atalhos', 'nunca viu o mar de perto', 'reza antes de sair', 'joga dados às escondidas', 'cria pombos', 'escuta atrás da porta', 'promete e esquece',
]
/** Casa deste tamanho (em quadrados de chão) tem a gente que a zona diz; a menor tem menos, a maior mais. */
const CASA_COMUM = 34
const NOITE_NA_TAVERNA = 0.4
/** Até quantos moram numa casa. */
export const CASA_CHEIA = 40
/** Nestes lugares o tamanho da casa não muda quantos moram. */
const SEM_MEDIDA: ReadonlySet<TipoDeZona> = new Set<TipoDeZona>(['nobre', 'porto', 'templo'])
export const CRIANCA = 'crianca'
/** Cidade menor que isto não sente falta de ofício. */
const PEQUENA_DEMAIS = 40

export interface Morador extends Pessoa {
  /** O lugar dele na casa: 0 é o dono. */
  readonly k: number
  readonly casa: number
  readonly idade: number
  readonly sai: number
  readonly volta: number
  readonly taverna: boolean
  /** Ele mudou alguma coisa nesta pessoa. */
  readonly mudou: boolean
  /** Como a casa a chama quando não é pelo lugar: quem veio de outra (`41.3`) e quem é do censo (`z12`). */
  readonly chave?: string
  /** O que ele anotou. */
  readonly nota?: string
}
export const chaveDoMorador = ({ k, chave }: Pick<Morador, 'k' | 'chave'>): string => chave ?? String(k)

/** A cidade na mesa (`Cidade`) ou arrumada para a tela (`Olhar`): para ler a gente, tanto faz. */
export interface CidadeLida {
  pega<T extends Tabela>(tabela: T, id: number): Registros[T] | null
  readonly versao?: number
  readonly mesa?: { readonly t: { readonly [T in TabelaLida]: ReadonlyMap<number, Registros[T]> } }
  readonly dados?: DadosDaCidade
}
type TabelaLida = 'casas' | 'areas' | 'npcs'
/** As listas, e não a tabela pelo nome: assim cada uma sai com o tipo dela. */
export const casasLidas = ({ mesa, dados }: CidadeLida): Iterable<Casa> => mesa?.t.casas.values() ?? dados?.tabelas.casas ?? []
const areasLidas = ({ mesa, dados }: CidadeLida): Iterable<Area> => mesa?.t.areas.values() ?? dados?.tabelas.areas ?? []
const npcsLidos = ({ mesa, dados }: CidadeLida): Iterable<Npc> => mesa?.t.npcs.values() ?? dados?.tabelas.npcs ?? []

/** A gente do bairro: a do tipo dele, com o que ele mudou por cima. */
export const fichaDaGente = (zona: Pick<Zona, 'tipo' | 'gente'>): FichaDaGente => ({ ...ZONAS[zona.tipo].gente, ...zona.gente })

const guardadas = new WeakMap<Casa, { readonly zona: Zona; readonly gente: readonly Morador[] }>()
export function moradores(c: CidadeLida, casa: Casa): readonly Morador[] {
  const zona = c.pega('zonas', casa.zona)
  if (zona === null) return []
  const pronta = guardadas.get(casa)
  if (pronta !== undefined && pronta.zona === zona) return pronta.gente
  const gente = contarGente(casa, zona)
  guardadas.set(casa, { zona, gente })
  return gente
}

const fichaDaCasa = (casa: Casa, zona: Zona): FichaDaGente => (casa.uso === zona.tipo ? fichaDaGente(zona) : ZONAS[casa.uso].gente)
/** Quantos a conta dá a esta casa, com os que ele tirou dentro. */
export function quantosAContaDa(casa: Casa, zona: Zona): number {
  if (casa.pessoas?.quantos !== undefined) return casa.pessoas.quantos
  const [menos, mais] = fichaDaCasa(casa, zona).porCasa
  const cabe = Math.max(0.6, Math.min(1.8, ((casa.w * casa.d) / CASA_COMUM) * (0.6 + casa.andares * 0.25)))
  return Math.max(mais > 0 ? 1 : 0, Math.round((menos + sorte(sementeDaGente(casa), 71, 1) * (mais - menos)) * (SEM_MEDIDA.has(casa.uso) ? 1 : cabe)))
}

function contarGente(casa: Casa, zona: Zona): Morador[] {
  const ficha = fichaDaCasa(casa, zona)
  const q = (...k: readonly number[]): number => sorte(sementeDaGente(casa), 71, ...k)
  const loja = LOJAS[lojaDaCasa(casa) ?? '']
  const sobrenome = (k: number): string => daLista(SOBRENOMES.medieval, q(k))
  const [familia, outra] = [sobrenome(2), sobrenome(3)]
  const fora = new Set(casa.pessoas?.fora)
  const daqui = Array.from({ length: quantosAContaDa(casa, zona) }, (_, k) => k).filter((k) => !fora.has(String(k))).map((k): Morador => {
    const h = (n: number): number => q(10 + k, n)
    const ela = h(1) < 0.5
    const novo = casa.pessoas?.mudou?.[k]
    const idade = novo?.idade ?? (k < 2 ? 22 + Math.floor(h(2) * 40) : h(3) < 0.5 ? 3 + Math.floor(h(2) * 12) : 15 + Math.floor(h(2) * 60))
    // O primeiro da casa é o dono do que funciona nela.
    const sorteado = idade < 14 ? CRIANCA : k === 0 && loja !== undefined ? loja.dono : oficioSorteado(ficha.oficios, h(4))
    const oficio = novo?.oficio === undefined || novo.oficio === '' ? sorteado : novo.oficio
    const o = OFICIOS[oficio]
    const treme = Math.round((h(5) - 0.5) * 2)
    return {
      k, ela, idade, casa: casa.id, nome: `${daLista(ela ? NOMES_DELA.medieval : NOMES_DELE.medieval, h(6))} ${k > 3 && casa.uso === 'densas' ? outra : familia}`,
      sai: o === undefined ? 8 : o.sai + treme + ficha.sai, volta: o === undefined ? 17 : o.volta + treme + ficha.volta, taverna: idade > 17 && h(7) < NOITE_NA_TAVERNA,
      jeito: daLista(JEITOS, h(8)), ...novo, oficio, mudou: novo !== undefined,
    }
  })
  const vieram = Object.entries(casa.pessoas?.vieram ?? {}).map(([chave, p]): Morador => ({ ...p, chave, k: Number(chave.split('.')[1]) || 0, casa: casa.id, taverna: gostaDaTaverna(p.idade, numeroDoTexto(chave)), mudou: true }))
  return [...daqui, ...vieram]
}
export const gostaDaTaverna = (idade: number, semente: number): boolean => idade > 17 && sorte(semente, 7) < NOITE_NA_TAVERNA
const daLista = (lista: readonly string[], h: number): string => lista[Math.floor(h * lista.length)]
function oficioSorteado(oficios: FichaDaGente['oficios'], h: number): string {
  const pesos = Object.entries(oficios)
  let resta = h * (pesos.reduce((soma, [, p]) => soma + p, 0) || 1)
  for (const [oficio, p] of pesos) {
    resta -= p
    if (resta <= 0) return oficio
  }
  return pesos.length > 0 ? pesos[0][0] : 'lavadeira'
}

export function nomeDoOficio({ oficio, ela }: Pick<Pessoa, 'oficio' | 'ela'>): string {
  if (oficio === CRIANCA) return 'criança'
  return OFICIOS[oficio]?.nome[ela ? 1 : 0] ?? oficio
}

/** Os NPCs do mestre que moram nesta casa. */
export const npcsDaCasa = (c: CidadeLida, id: number): Npc[] => [...npcsLidos(c)].filter((n) => n.casa === id)

// ---------------------------------------------------------------- onde cada um trabalha

/** As casas de cada uso e as praças e plantações, refeitas quando a cidade muda. */
interface LugaresDaCidade {
  readonly versao: number | undefined
  readonly casas: ReadonlyMap<TipoDeZona, readonly Casa[]>
  readonly pracas: readonly Area[]
  readonly plantacoes: readonly Area[]
}
const lugares = new WeakMap<CidadeLida, LugaresDaCidade>()
function lugaresDa(c: CidadeLida): LugaresDaCidade {
  const prontos = lugares.get(c)
  if (prontos !== undefined && prontos.versao === c.versao) return prontos
  const casas = new Map<TipoDeZona, Casa[]>()
  for (const casa of casasLidas(c)) {
    const lista = casas.get(casa.uso)
    if (lista === undefined) casas.set(casa.uso, [casa])
    else lista.push(casa)
  }
  const areas = [...areasLidas(c)]
  const novos = { versao: c.versao, casas, pracas: areas.filter((a) => a.tipo === 'praca'), plantacoes: areas.filter((a) => a.tipo === 'plantacao') }
  lugares.set(c, novos)
  return novos
}

export type LugarDeTrabalho = { readonly tipo: 'rua' } | { readonly tipo: 'em-casa' | 'casa'; readonly casa: Casa } | { readonly tipo: 'area'; readonly area: Area }
/** O lugar de trabalho: dos parecidos, um perto de casa. `null` = não há onde trabalhar nesta cidade. */
export function ondeTrabalha(c: CidadeLida, casa: Casa, pessoa: Morador): LugarDeTrabalho | null {
  if (pessoa.oficio === CRIANCA) return { tipo: 'rua' }
  const o = OFICIOS[pessoa.oficio]
  if (o === undefined || o.onde === 'casa') return { tipo: 'em-casa', casa }
  if (o.onde === 'rua') return { tipo: 'rua' }
  if (o.onde === 'plantacao') {
    const area = pertoDeCasa(lugaresDa(c).plantacoes, casa, pessoa.k)
    return area && { tipo: 'area', area }
  }
  const la = pertoDeCasa(lugaresDa(c).casas.get(o.onde) ?? [], casa, pessoa.k)
  return la && { tipo: 'casa', casa: la }
}
const TENTATIVAS = 6
function pertoDeCasa<L extends Casa | Area>(lista: readonly L[], casa: Casa, k: number): L | null {
  let melhor: { readonly d: number; readonly lugar: L } | null = null
  for (let n = 0; n < Math.min(TENTATIVAS, lista.length); n += 1) {
    const lugar = lista[Math.floor(sorte(sementeDaGente(casa), k, 90 + n) * lista.length)]
    const [x, y] = 'p' in lugar ? lugar.p[0] : [lugar.x, lugar.y]
    const d = comprimento(x - casa.x, y - casa.y)
    if (melhor === null || d < melhor.d) melhor = { d, lugar }
  }
  return melhor === null ? null : melhor.lugar
}
/** Para onde se vai à noite: a loja ou a praça mais à mão. */
export const ondePassaANoite = (c: CidadeLida, casa: Casa, pessoa: Morador): Casa | Area | null =>
  pertoDeCasa(lugaresDa(c).casas.get('comercio') ?? [], casa, pessoa.k + 40) ?? pertoDeCasa(lugaresDa(c).pracas, casa, pessoa.k + 40)

export type LinhaDaRotina = readonly [hora: string, frase: string]
const hora = (h: number): string => `${((h % 24) + 24) % 24}h`
const DIA_DE_CRIANCA: readonly LinhaDaRotina[] = [['7h', 'Acorda e come'], ['8h', 'Brinca na rua, perto de casa'], ['18h', 'Volta para jantar'], ['20h', 'Dorme']]
/** Depois desta hora ninguém mais vai à taverna. */
const TARDE_DEMAIS = 21
/** O dia de uma pessoa em frases curtas. */
export function rotina(c: CidadeLida, casa: Casa, pessoa: Morador): readonly LinhaDaRotina[] {
  const { sai, volta, taverna } = pessoa
  if (pessoa.oficio === CRIANCA) return DIA_DE_CRIANCA
  const noite: readonly LinhaDaRotina[] = taverna && volta < TARDE_DEMAIS ? [[hora(volta + 2), 'Encontra os amigos na taverna'], [hora(volta + 4), 'Dorme']] : [[hora(volta + 3), 'Dorme']]
  return [[hora(sai - 1), 'Acorda'], [hora(sai), `Sai e ${fraseDoTrabalho(c, ondeTrabalha(c, casa, pessoa))}`], [hora(volta), 'Volta para casa'], ...noite]
}
function fraseDoTrabalho(c: CidadeLida, lugar: LugarDeTrabalho | null): string {
  if (lugar === null) return 'procura trabalho: não há onde trabalhar nesta cidade'
  if (lugar.tipo === 'rua') return 'trabalha pelas ruas'
  if (lugar.tipo === 'em-casa') return 'trabalha em casa'
  if (lugar.tipo === 'area') return 'trabalha na plantação'
  const bairro = c.pega('zonas', lugar.casa.zona)?.nome ?? ''
  return `trabalha: ${tituloDaCasa(lugar.casa).toLowerCase()}${bairro === '' ? '' : `, em ${bairro}`}`
}

export type OndeEsta = 'casa' | 'indo' | 'trabalho' | 'voltando' | 'para-a-taverna' | 'taverna' | 'da-taverna'
/** Uma hora para ir e uma para voltar; o caminho da taverna é mais curto. */
const [ANDA, ATE_A_TAVERNA] = [1, 0.8]
/** Onde a pessoa está nesta hora (0 a 24). No caminho, `t` diz a parte que já andou. */
export function agora({ sai, volta, taverna }: Pick<Morador, 'sai' | 'volta' | 'taverna'>, h: number): { readonly onde: OndeEsta; readonly t?: number } {
  const desde = (a: number): number => (h - a + 48) % 24
  const dentro = (a: number, b: number): boolean => desde(a) < b - a
  if (dentro(sai, sai + ANDA)) return { onde: 'indo', t: desde(sai) / ANDA }
  if (dentro(sai + ANDA, volta)) return { onde: 'trabalho' }
  if (dentro(volta, volta + ANDA)) return { onde: 'voltando', t: desde(volta) / ANDA }
  if (!taverna || volta >= TARDE_DEMAIS) return { onde: 'casa' }
  const [chega, sobra] = [volta + 2 + ATE_A_TAVERNA, volta + 3.4]
  if (dentro(volta + 2, chega)) return { onde: 'para-a-taverna', t: desde(volta + 2) / ATE_A_TAVERNA }
  if (dentro(chega, sobra)) return { onde: 'taverna' }
  return dentro(sobra, sobra + ATE_A_TAVERNA) ? { onde: 'da-taverna', t: desde(sobra) / ATE_A_TAVERNA } : { onde: 'casa' }
}

// ---------------------------------------------------------------- os números

export interface NumerosDaCidade {
  readonly casas: number
  readonly moradores: number
  readonly trabalham: number
  readonly npcs: number
  readonly oficios: ReadonlyMap<string, number>
  readonly faltam: readonly (readonly [oficio: string, quantos: number])[]
  readonly porZona: ReadonlyMap<number, { readonly casas: number; readonly moradores: number }>
}
/** `quemMora` = quem conta a gente de uma casa: a desta cidade, ou a do mapa com a População (`genteDoMapa.ts`). */
export function numeros(c: CidadeLida, quemMora: (casa: Casa) => readonly Morador[] = (casa) => moradores(c, casa)): NumerosDaCidade {
  const oficios = new Map<string, number>()
  const mais = (oficio: string): void => { oficios.set(oficio, (oficios.get(oficio) ?? 0) + 1) }
  const porZona = new Map<number, { readonly casas: number; readonly moradores: number }>()
  let [gente, casas] = [0, 0]
  for (const casa of casasLidas(c)) {
    casas += 1
    const lista = quemMora(casa)
    gente += lista.length
    const z = porZona.get(casa.zona)
    porZona.set(casa.zona, { casas: (z?.casas ?? 0) + 1, moradores: (z?.moradores ?? 0) + lista.length })
    for (const p of lista) mais(p.oficio)
  }
  let npcs = 0
  for (const n of npcsLidos(c)) {
    if (c.pega('casas', n.casa) === null) continue
    npcs += 1
    if (n.oficio !== '') mais(n.oficio)
  }
  const faltam = gente <= PEQUENA_DEMAIS ? [] : Object.entries(PRECISA).map(([o, cada]): [string, number] => [o, Math.ceil((gente + npcs) / cada) - (oficios.get(o) ?? 0)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const trabalham = [...oficios].reduce((soma, [o, n]) => soma + (o === CRIANCA ? 0 : n), 0)
  return { casas, moradores: gente + npcs, trabalham, npcs, oficios, faltam, porZona }
}

// ---------------------------------------------------------------- gestos

const comPessoas = (c: Cidade, id: number, nome: string, muda: (p: PessoasDaCasa) => PessoasDaCasa): Feito<number> =>
  fazer(c, nome, null, () => c.mesa.troca('casas', id, { mao: true, pessoas: muda(c.exige('casas', id).pessoas ?? {}) }).id)
const naCasa = (quantos: number): number => Math.max(0, Math.min(CASA_CHEIA, quantos))

export const mudarPessoa = (c: Cidade, id: number, k: number, partes: Partial<Pessoa>): Feito<number> =>
  comPessoas(c, id, 'Mudar a pessoa', (p) => ({ ...p, mudou: { ...p.mudou, [k]: { ...p.mudou?.[k], ...partes } } }))
/** Quantos moram nesta casa, por cima do que o bairro diz. */
export const quantosMoram = (c: Cidade, id: number, quantos: number): Feito<number> =>
  fazer(c, 'Mudar quantos moram', null, () => c.mesa.troca('casas', id, { mao: true, pessoas: comQuantos(c, c.exige('casas', id), naCasa(quantos)) }).id)

/** O registro sem as listas que ficaram vazias. */
export const semVazios = (p: PessoasDaCasa): PessoasDaCasa => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && (typeof v === 'number' || Object.keys(v).length > 0))) as PessoasDaCasa // as: são os mesmos campos, sem os vazios
/**
 * A casa com tantos moradores: entra gente nova no fim, e sai do fim. O lugar de quem saiu daqui fica vago para sempre: quem ele tirou não volta,
 * e quem ele levou para outra casa não nasce aqui de novo. Quem veio de outra casa sai por último.
 */
export function comQuantos(c: CidadeLida, casa: Casa, alvo: number): PessoasDaCasa {
  const zona = c.pega('zonas', casa.zona)
  const fora = new Set(casa.pessoas?.fora)
  const vieram = Object.entries(casa.pessoas?.vieram ?? {})
  let quantos = zona === null ? 0 : quantosAContaDa(casa, zona)
  let moram = vieram.length + quantos - [...fora].filter((k) => Number(k) < quantos).length
  const daqui = (k: number): number => (fora.has(String(k)) ? 0 : 1)
  for (; moram < alvo && quantos < MAIS_LUGARES_NA_CASA; quantos += 1) moram += daqui(quantos)
  for (; moram > alvo && quantos > 0; quantos -= 1) moram -= daqui(quantos - 1)
  return semVazios({ ...casa.pessoas, quantos, fora: [...fora], vieram: Object.fromEntries(vieram.slice(0, Math.min(vieram.length, alvo))) })
}
/** Outro nome para a pessoa, do mesmo censo. `h1` e `h2`: dois sorteios de 0 a 1, de quem chama. */
export function outroNome(pessoa: Pick<Pessoa, 'ela' | 'nome'>, h1: number, h2: number): string {
  const nomes = pessoa.ela ? NOMES_DELA.medieval : NOMES_DELE.medieval
  const k = Math.floor(h1 * nomes.length)
  const familia = daLista(SOBRENOMES.medieval, h2)
  const novo = `${nomes[k]} ${familia}`
  return novo === pessoa.nome ? `${nomes[(k + 1) % nomes.length]} ${familia}` : novo
}

/** O pincel de gente: põe ou tira moradores das casas da mancha. */
export function pincelDeGente(c: Cidade, { dentro, caixa }: Pick<Mancha, 'dentro' | 'caixa'>, quanto: number): Feito<number> {
  return fazer(c, quanto > 0 ? 'Pôr mais gente' : 'Tirar gente', null, () => {
    let n = 0
    for (const { id } of c.casas.perto(caixa)) {
      const casa = c.exige('casas', id)
      if (casa.trancada || !dentro(casa.x, casa.y)) continue
      const tem = moradores(c, casa).length
      const fica = naCasa(tem + quanto)
      if (fica === tem) continue
      c.mesa.troca('casas', id, { mao: true, pessoas: comQuantos(c, casa, fica) })
      n += 1
    }
    if (n === 0) throw new Recusa(quanto > 0 ? 'Não há casa com lugar aqui. Pinte por cima das casas.' : 'Não há morador para tirar aqui.')
    return n
  })
}

/** A gente do bairro inteiro: moradores por casa, ofícios, horários. As casas ficam onde estão. */
export const mudarGenteDaZona = (c: Cidade, id: number, partes: Partial<FichaDaGente>): Feito<number> =>
  fazer(c, 'Mudar a gente da zona', null, () => c.mesa.troca('zonas', id, { gente: { ...c.exige('zonas', id).gente, ...partes } }).id)

/** Casa 0 = sem casa. */
export function porNpc(c: Cidade, idDoNpc: number, idDaCasa: number): Feito<number> {
  return fazer(c, 'Pôr o NPC na casa', null, () => {
    c.mesa.troca('npcs', idDoNpc, { casa: idDaCasa })
    // A casa de um NPC não pode sumir quando o quarteirão se refaz.
    if (c.pega('casas', idDaCasa)?.mao === false) c.mesa.troca('casas', idDaCasa, { mao: true })
    return idDoNpc
  })
}
export const criarNpc = (c: Cidade, npc: Pick<Npc, 'nome'> & Partial<Npc>): Feito<number> => fazer(c, 'Criar o NPC', null, () => c.mesa.poe('npcs', { casa: 0, jeito: '', oficio: 'mercador', ela: false, ...npc, id: 0 }).id)
export const mudarNpc = (c: Cidade, id: number, partes: Partial<Npc>): Feito<number> => fazer(c, 'Mudar o NPC', null, () => c.mesa.troca('npcs', id, partes).id)
