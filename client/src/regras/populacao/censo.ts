/**
 * O CENSO PREGUIÇOSO (Cidade viva, parte 2, B1; porta do `docs/design/imersao/populacao/censo.js`). A cidade "tem 5.000
 * moradores", mas ninguém existe até o mestre consultar.
 *
 * - A PESSOA é derivada: `semente da cidade + id da zona + n` dá sempre a mesma pessoa (FNV-1a e mulberry32, os do
 *   protótipo; mesma semente, mesmo nome, idade, jeito e rosto do protótipo). Gerar não guarda nada.
 * - CONSULTAR ("Falo com aquele ali") guarda a pessoa na cidade na 1ª vez, com o ofício do dia (decisão 4: trocar o uso
 *   da zona não muda o emprego de quem o grupo conhece); a 2ª só marca a sessão em que foi vista.
 * - LEMBRAR: uma linha de memória por sessão ("O que vai lembrar desta sessão"); vazio apaga a desta sessão.
 *   `lembrancas` são as das sessões de antes, a mais nova primeiro. ESQUECER tira do censo ("Tirar do censo").
 * - SALVAR dá o que vai para `Adventure.populacao` (`types/populacao.ts`), campo por campo: nunca o nome, a casa nem o
 *   jeito. LER é o leitor tolerante do contrato (`leitor.ts`), o mesmo do `parseAdventure`.
 * - A REPARTIÇÃO dos moradores pelas zonas fecha a conta (maiores restos) e só acontece quando a zona nasce.
 *
 * Puro: sem relógio, sem `Math.random`; a sessão entra por parâmetro (quem a sobe é a B2). Nada muda no lugar: cada
 * mudança devolve uma cidade nova. Quem chamará: a store da população (B2), a aba População (B3), o pincel e o efetivo
 * (B4) e o "Falo com aquele ali" (B7).
 */

import { type Acaso, mulberry32, sementeDoTexto } from '../../lib/dados3d/acaso'
import {
  type Cidade,
  type Consultado,
  type EventosDaCidade,
  LETRAS_DA_MEMORIA,
  type MemoriaDoConsultado,
  MORADORES_DA_CIDADE_PADRAO,
  MORADORES_MAXIMOS_DA_CIDADE,
  MORADORES_MINIMOS_DA_CIDADE,
  type MudadoNoCenso,
  NOMES_DOS_EVENTOS,
  type PopulacaoDaCampanha,
  TETO_DE_CONSULTADOS,
  type Zona,
} from '../../types/populacao'
import { populacaoDoArquivo } from './leitor'
import { mudadoLimpo } from './mudadoNoCenso'
import { NOMES_DELA, NOMES_DELE, RUAS_DO_USO, SOBRENOMES, TRACOS } from './nomesDoCenso'
import { oficioNoGenero } from './oficioNoGenero'
import { oficiosDoUso, pesoDaZona } from './zonas'

/** Os números do sorteio da pessoa, os do protótipo. Mudar um troca o rosto de quem o grupo já viu. */
const PELES = 5
const CABELOS = 6
const ROUPAS = 997
const CORTES = 4
const OLHOS = 3
const CHANCE_DE_SER_ELA = 0.5
const CHANCE_DE_BARBA = 0.45
const IDADE_MINIMA = 14
const FAIXA_DE_IDADE = 60
const GRISALHO_DEPOIS_DE = 52
/** O número da casa vai de 1 aos moradores da ZONA (fixos desde que ela nasce), entre 3 e 60 (parte 6, fatia a). */
const NUMEROS_DA_RUA = 60
const NUMEROS_MINIMOS_DA_RUA = 3

/** Onde mora uma pessoa no censo: a zona e o número dela lá. O `Token.censo` também serve. */
export interface EnderecoDaPessoa {
  zona: string
  n: number
}

/** O que o boneco precisa: sai do começo do mesmo sorteio da pessoa, então o boneco bate com o retrato. */
export interface AparenciaDaPessoa {
  pele: number
  cabelo: number
  roupa: number
}

export interface RostoDaPessoa extends AparenciaDaPessoa {
  corte: number
  olhos: number
  barba: boolean
  grisalho: boolean
}

/** A pessoa inteira, derivada. Nada daqui vai ao disco: só o endereço, o ofício e as memórias de quem foi consultado. */
export interface PessoaDoCenso {
  /** `${zona}:${n}`. */
  id: string
  zona: string
  n: number
  nome: string
  primeiro: string
  dela: boolean
  idade: number
  oficio: string
  casa: string
  traco: string
  rosto: RostoDaPessoa
  /** O que o mestre mudou nela à mão, já valendo nos campos acima. Ausente = nada. As horas e a anotação só existem aqui. */
  mudado?: MudadoNoCenso
}

/** O que o censo lê da cidade para derivar a pessoa. */
export type CidadeDoCenso = Pick<Cidade, 'semente' | 'epoca' | 'consultados' | 'mudados'>

const idDaPessoa = (zona: string, n: number): string => `${zona}:${n}`

const sementeDaPessoa = (semente: string, zona: string, n: number): number => sementeDoTexto(`${semente}|${zona}|${n}`)

/** Um da lista; lista vazia dá ''. Gasta sempre um sorteio, para a ordem do resto não depender do tamanho da lista. */
function um(lista: readonly string[], r: Acaso): string {
  return lista[Math.floor(r() * lista.length)] ?? ''
}

function sortearAparencia(r: Acaso): AparenciaDaPessoa {
  return { pele: Math.floor(r() * PELES), cabelo: Math.floor(r() * CABELOS), roupa: Math.floor(r() * ROUPAS) }
}

/** Só o boneco: barato, para cada figurante que aparece. Não registra nada. */
export function aparenciaDe(semente: string, zona: string, n: number): AparenciaDaPessoa {
  return sortearAparencia(mulberry32(sementeDaPessoa(semente, zona, n)))
}

/** A mesma lista dá o mesmo índice: o Construtor pergunta por dez mil pessoas de uma vez. */
const indices = new WeakMap<readonly EnderecoDaPessoa[], ReadonlyMap<string, EnderecoDaPessoa>>()
function achar<P extends EnderecoDaPessoa>(lista: readonly P[] | undefined, { zona, n }: EnderecoDaPessoa): P | undefined {
  if (lista === undefined || lista.length === 0) return undefined
  let indice = indices.get(lista)
  if (indice === undefined) {
    // O primeiro ganha, como no `find`.
    indice = new Map([...lista].reverse().map((p) => [idDaPessoa(p.zona, p.n), p]))
    indices.set(lista, indice)
  }
  return indice.get(idDaPessoa(zona, n)) as P | undefined // as P: o índice desta lista só tem os itens dela
}
const acharConsultado = (cidade: Pick<Cidade, 'consultados'>, endereco: EnderecoDaPessoa): Consultado | undefined => achar(cidade.consultados, endereco)

/**
 * A pessoa `n` da zona. Mesma semente, zona e número = a mesma pessoa, sempre. A ordem dos sorteios é a do protótipo
 * (o ofício e a rua gastam um sorteio cada, depois do nome): trocar o uso da zona não troca o nome. Quem já foi
 * consultado fica com o ofício guardado. Não registra nada. O número da casa vai até os moradores da zona (no mínimo
 * 3, no máximo 60): o sorteio gasta o mesmo tanto, então na zona pequena só o número muda, nunca o nome nem o rosto.
 * O que o mestre mudou nela à mão (`Cidade.mudados`) vale por cima de tudo, e por isso todas as telas dizem o mesmo.
 */
export function pessoaDoCenso(cidade: CidadeDoCenso, zona: Pick<Zona, 'id' | 'uso' | 'moradores'>, n: number): PessoaDoCenso {
  const r = mulberry32(sementeDaPessoa(cidade.semente, zona.id, n))
  const aparencia = sortearAparencia(r)
  const dela = r() < CHANCE_DE_SER_ELA
  const primeiro = um((dela ? NOMES_DELA : NOMES_DELE)[cidade.epoca], r)
  const sobrenome = um(SOBRENOMES[cidade.epoca], r)
  const idade = IDADE_MINIMA + Math.floor(r() * FAIXA_DE_IDADE)
  const oficioSorteado = oficioNoGenero(um(oficiosDoUso(zona.uso, cidade.epoca), r), dela)
  const rua = um(RUAS_DO_USO[zona.uso][cidade.epoca], r)
  const numero = 1 + Math.floor(r() * Math.min(NUMEROS_DA_RUA, Math.max(NUMEROS_MINIMOS_DA_RUA, zona.moradores)))
  const traco = um(TRACOS, r)
  const corte = Math.floor(r() * CORTES)
  const olhos = Math.floor(r() * OLHOS)
  const barba = !dela && r() < CHANCE_DE_BARBA
  const rosto: RostoDaPessoa = { ...aparencia, corte, olhos, barba, grisalho: idade > GRISALHO_DEPOIS_DE }
  const oficio = acharConsultado(cidade, { zona: zona.id, n })?.oficio ?? oficioSorteado
  const pessoa: PessoaDoCenso = { id: idDaPessoa(zona.id, n), zona: zona.id, n, nome: `${primeiro} ${sobrenome}`, primeiro, dela, idade, oficio, casa: `${rua}, ${numero}`, traco, rosto }
  const mudado = achar(cidade.mudados, { zona: zona.id, n })
  return mudado === undefined ? pessoa : comOMudado(pessoa, mudado)
}

function comOMudado(p: PessoaDoCenso, m: MudadoNoCenso): PessoaDoCenso {
  const nome = m.nome ?? p.nome
  return { ...p, mudado: m, nome, primeiro: m.nome === undefined ? p.primeiro : (nome.split(' ')[0] ?? nome), dela: m.dela ?? p.dela, idade: m.idade ?? p.idade, oficio: m.oficio ?? p.oficio, traco: m.traco ?? p.traco }
}

/** A vaga `vaga` de uma área aponta sempre para o mesmo morador da zona: é assim que o mesmo rosto volta. */
export function moradorDaVaga(semente: string, zona: Pick<Zona, 'moradores'>, area: string, vaga: number): number {
  return sementeDoTexto(`${semente}#${area}#${vaga}`) % Math.max(1, zona.moradores)
}

/** Por que a consulta não guardou ninguém. */
export type ConsultaRecusada = 'semZona' | 'foraDosMoradores' | 'teto'

export type ResultadoDaConsulta = { ok: true; cidade: Cidade; pessoa: PessoaDoCenso; nova: boolean } | { ok: false; motivo: ConsultaRecusada }

/** Os consultados com o de `endereco` trocado por `trocar(antes)`; `null` = tira. */
function comConsultado(cidade: Cidade, endereco: EnderecoDaPessoa, trocar: (antes: Consultado) => Consultado | null): Cidade {
  const consultados: Consultado[] = []
  for (const c of cidade.consultados) {
    if (c.zona !== endereco.zona || c.n !== endereco.n) consultados.push(c)
    else {
      const depois = trocar(c)
      if (depois !== null) consultados.push(depois)
    }
  }
  return { ...cidade, consultados }
}

/**
 * "Falo com aquele ali": a pessoa e, na 1ª vez, a cidade com ela no censo (o ofício de hoje, desde e vista nesta
 * sessão). Na 2ª, só a `vista` sobe; na mesma sessão, a cidade volta a mesma. `oficio` é o que o grupo a viu fazer (quem
 * atende na loja é lojista, não o do sorteio): só vale na 1ª, porque o emprego de quem eles já conhecem não muda.
 */
export function consultar(cidade: Cidade, endereco: EnderecoDaPessoa, sessao: number, oficio?: string): ResultadoDaConsulta {
  const zona = cidade.zonas.find((z) => z.id === endereco.zona)
  if (zona === undefined) return { ok: false, motivo: 'semZona' }
  if (!Number.isInteger(endereco.n) || endereco.n < 0 || endereco.n >= zona.moradores) return { ok: false, motivo: 'foraDosMoradores' }
  const pessoa = pessoaDoCenso(cidade, zona, endereco.n)
  const antes = acharConsultado(cidade, endereco)
  if (antes !== undefined) {
    const depois = antes.vista === sessao ? cidade : comConsultado(cidade, endereco, (c) => ({ ...c, vista: sessao }))
    return { ok: true, cidade: depois, pessoa, nova: false }
  }
  if (cidade.consultados.length >= TETO_DE_CONSULTADOS) return { ok: false, motivo: 'teto' }
  const conhecida: PessoaDoCenso = oficio === undefined ? pessoa : { ...pessoa, oficio }
  const novo: Consultado = { zona: zona.id, n: endereco.n, oficio: conhecida.oficio, desde: sessao, vista: sessao, memorias: [] }
  return { ok: true, cidade: { ...cidade, consultados: [...cidade.consultados, novo] }, pessoa: conhecida, nova: true }
}

/** O texto da memória como vai ao disco: espaços juntados e cortado em `LETRAS_DA_MEMORIA`. */
function textoDaMemoria(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim().slice(0, LETRAS_DA_MEMORIA)
}

/**
 * A memória desta sessão: uma linha por sessão; escrever de novo troca a linha, vazio apaga a desta sessão.
 * `null` = a pessoa não foi consultada (não há onde lembrar).
 */
export function lembrar(cidade: Cidade, endereco: EnderecoDaPessoa, texto: string, sessao: number): Cidade | null {
  if (acharConsultado(cidade, endereco) === undefined) return null
  const linha = textoDaMemoria(texto)
  return comConsultado(cidade, endereco, (c) => {
    const outras = c.memorias.filter((m) => m.sessao !== sessao)
    const desta = c.memorias.some((m) => m.sessao === sessao)
    if (linha === '') return { ...c, memorias: outras }
    const memorias = desta ? c.memorias.map((m) => (m.sessao === sessao ? { sessao, texto: linha } : m)) : [...c.memorias, { sessao, texto: linha }]
    return { ...c, memorias }
  })
}

/** O que a pessoa vai lembrar desta sessão (o campo da conversa); '' = nada ainda. */
export function memoriaDaSessao(cidade: Pick<Cidade, 'consultados'>, endereco: EnderecoDaPessoa, sessao: number): string {
  return acharConsultado(cidade, endereco)?.memorias.find((m) => m.sessao === sessao)?.texto ?? ''
}

/** O que a pessoa lembra das sessões de antes, a mais nova primeiro ("Lembra: ... (sessão 1)"). */
export function lembrancas(cidade: Pick<Cidade, 'consultados'>, endereco: EnderecoDaPessoa, sessao: number): MemoriaDoConsultado[] {
  const consultado = acharConsultado(cidade, endereco)
  if (consultado === undefined) return []
  return consultado.memorias.filter((m) => m.sessao < sessao).sort((a, b) => b.sessao - a.sessao)
}

/** "Tirar do censo": a pessoa volta a ser só derivada (o rosto é o mesmo; a memória e o ofício guardado saem). */
export function esquecer(cidade: Cidade, endereco: EnderecoDaPessoa): Cidade {
  return acharConsultado(cidade, endereco) === undefined ? cidade : comConsultado(cidade, endereco, () => null)
}

function salvarZona(z: Zona): Zona {
  const zona: Zona = { id: z.id, nome: z.nome, uso: z.uso, padrao: z.padrao, moradores: z.moradores }
  if (z.fazer !== undefined) zona.fazer = z.fazer
  if (z.porHora !== undefined) zona.porHora = { ligada: z.porHora.ligada, dia: z.porHora.dia, tarde: z.porHora.tarde, noite: z.porHora.noite }
  if (z.moradoresPorCasa !== undefined) zona.moradoresPorCasa = { ligado: z.moradoresPorCasa.ligado, valor: z.moradoresPorCasa.valor }
  // A gente da zona (parte 6, fatia b), campo por campo como o resto.
  if (z.lotacao !== undefined) zona.lotacao = z.lotacao
  if (z.ligada !== undefined) zona.ligada = z.ligada
  if (z.senta !== undefined) zona.senta = { ligado: z.senta.ligado, chance: z.senta.chance, quantos: z.senta.quantos, minS: z.senta.minS, maxS: z.senta.maxS }
  if (z.susto !== undefined) zona.susto = { ligado: z.susto.ligado, volta: z.susto.volta }
  if (z.balanco !== undefined) zona.balanco = { ligado: z.balanco.ligado, forca: z.balanco.forca }
  if (z.passagem !== undefined) zona.passagem = { ligada: z.passagem.ligada, chance: z.passagem.chance }
  return zona
}

function salvarConsultado(c: Consultado): Consultado {
  return { zona: c.zona, n: c.n, oficio: c.oficio, desde: c.desde, vista: c.vista, memorias: c.memorias.map((m) => ({ sessao: m.sessao, texto: m.texto })) }
}

function salvarEventos(e: EventosDaCidade): EventosDaCidade {
  const eventos: EventosDaCidade = {}
  for (const nome of NOMES_DOS_EVENTOS) {
    const ev = e[nome]
    if (ev !== undefined) eventos[nome] = { ligado: ev.ligado, valor: ev.valor, ...(ev.onde === undefined ? {} : { onde: ev.onde }), ...(ev.bancas === undefined ? {} : { bancas: ev.bancas }), ...(ev.enfeites === undefined ? {} : { enfeites: { ...ev.enfeites, horas: [...ev.enfeites.horas], musica: { ...ev.enfeites.musica } } }) }
  }
  return eventos
}

function salvarCidade(c: Cidade): Cidade {
  const cidade: Cidade = {
    id: c.id,
    nome: c.nome,
    semente: c.semente,
    epoca: c.epoca,
    moradores: c.moradores,
    zonas: c.zonas.map(salvarZona),
    consultados: c.consultados.map(salvarConsultado),
    cenas: [...c.cenas],
  }
  if (c.mudados !== undefined && c.mudados.length > 0) cidade.mudados = c.mudados.flatMap((m) => mudadoLimpo(m) ?? [])
  return c.eventos === undefined ? cidade : { ...cidade, eventos: salvarEventos(c.eventos) }
}

/**
 * O que vai para `Adventure.populacao`: só os campos do contrato, copiados um a um (nada derivado pega carona: nem o
 * nome, nem a casa, nem o jeito de ninguém).
 */
export function salvar(populacao: PopulacaoDaCampanha): PopulacaoDaCampanha {
  return { sessao: populacao.sessao, cidades: populacao.cidades.map(salvarCidade) }
}

/** O `Adventure.populacao` lido do disco pelo leitor tolerante do contrato; `undefined` = ausente ou torta (com aviso). */
export function lerPopulacao(valor: unknown): PopulacaoDaCampanha | undefined {
  return populacaoDoArquivo(valor)
}

/** Os moradores de uma cidade presos entre 10 (a vila pequena) e 50.000, inteiros; o torto vira os 5.000 de fábrica. */
export function limitarMoradores(total: number): number {
  if (!Number.isFinite(total)) return MORADORES_DA_CIDADE_PADRAO
  return Math.min(MORADORES_MAXIMOS_DA_CIDADE, Math.max(MORADORES_MINIMOS_DA_CIDADE, Math.round(total)))
}

/**
 * Reparte `total` (preso por `limitarMoradores`) pelos pesos, em inteiros que somam exatamente o total: cada um leva a
 * parte inteira e a sobra vai aos maiores restos (empate: o primeiro). Peso torto ou não positivo vale 0; todos 0,
 * todos iguais.
 */
export function repartirMoradores(total: number, pesos: readonly number[]): number[] {
  if (pesos.length === 0) return []
  const t = limitarMoradores(total)
  const bons = pesos.map((p) => (Number.isFinite(p) && p > 0 ? p : 0))
  const somaBoa = bons.reduce((s, p) => s + p, 0)
  const usados = somaBoa > 0 ? bons : bons.map(() => 1)
  const soma = somaBoa > 0 ? somaBoa : usados.length
  const exatos = usados.map((p) => (t * p) / soma)
  const partes = exatos.map((e) => Math.floor(e))
  let falta = t - partes.reduce((s, p) => s + p, 0)
  const ordem = exatos.map((e, i) => ({ i, resto: e - Math.floor(e) })).sort((a, b) => b.resto - a.resto || a.i - b.i)
  for (const { i } of ordem) {
    if (falta <= 0) break
    partes[i] = (partes[i] ?? 0) + 1
    falta -= 1
  }
  return partes
}

/**
 * Quantos moram em cada zona que NASCE agora (decisão 4: o número fica fixo na zona desde que ela nasce). Cada nova
 * leva a parte que teria se a cidade inteira fosse repartida hoje entre as antigas e as novas, pelo peso de cada uma
 * (`pesoDaZona`); as antigas não mudam. A cidade sem zona que ganha várias de uma vez reparte os moradores dela
 * inteiros. PALPITE: a parte 2 não diz o que a zona que nasce depois recebe; com esta conta, a soma das zonas pode
 * passar dos moradores da cidade (nenhum rosto muda, que é o que o plano protege).
 */
export function moradoresDasZonasNovas(cidade: Pick<Cidade, 'moradores' | 'zonas'>, novas: readonly Pick<Zona, 'uso' | 'padrao' | 'moradoresPorCasa'>[]): number[] {
  const pesos = [...cidade.zonas, ...novas].map(pesoDaZona)
  return repartirMoradores(cidade.moradores, pesos).slice(cidade.zonas.length)
}
