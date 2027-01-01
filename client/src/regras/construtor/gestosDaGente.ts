/**
 * OS GESTOS DA GENTE: pôr, tirar e levar morador, pintar gente por cima das casas, o personagem do mestre com casa, a zona da População de um
 * bairro e a gente na rua dele. Cada um é um gesto inteiro. No bairro ligado só o número do censo muda de casa: o nome e o ofício da pessoa
 * moram na campanha, e quem os muda é `mudarPessoaDoCenso`. Puro.
 */
import type { MapData } from '../../types/map'
import type { Cidade as CidadeDaPopulacao, Zona as ZonaDaPopulacao } from '../../types/populacao'
import { comQuemMora, NumerosLivres, pedidoDoBairro, repartirAZona, semAFamiliaDeAntes, semOPedido } from '../cidade/quemMora'
import type { Cidade } from './cidade'
import { fazer, naoDa } from './fazer'
import { CASA_CHEIA, chaveDoMorador, comQuantos, moradores, quantosAContaDa, semVazios, type Morador } from './gente'
import { familiaDaCasa, ligacaoDaCasa, ligacaoDoBairro, numeroNoCenso, type DeOndeVem, type Ligacao } from './genteDoMapa'
import { comGenteNaRua } from './genteNaRua'
import { naMancha, type Ficou, type GestoDoConstrutor, type Onde } from './gestos'
import { Recusa } from './mesa'
import type { FeitoNoLugar } from './noLugar'
import { MAIS_LUGARES_NA_CASA, type Casa, type FamiliaDoCenso, type FichaDaGente, type Npc, type PessoaMudada, type PessoaPosta, type PessoasDaCasa } from './tipos'
import { nomeDaCasa } from './vestir'
import type { Mancha } from './zonas'

/** O que muda numa pessoa; `null` = volta ao que a conta dá. */
export type PartesDaPessoa = { readonly [K in keyof PessoaMudada]?: PessoaMudada[K] | null }
export type GestoDaGente =
  /** `partes` nulo = volta à gente de costume do tipo do bairro. */
  | { readonly tipo: 'mudarGente'; readonly id: number; readonly partes: Partial<FichaDaGente> | null }
  /** Só no bairro sem zona da População: lá a pessoa é da campanha. */
  | { readonly tipo: 'mudarPessoa'; readonly casa: number; readonly chave: string; readonly partes: PartesDaPessoa }
  /** Mais ou menos gente na casa: `quanto` negativo tira do fim. */
  | { readonly tipo: 'porMorador'; readonly casa: number; readonly quanto: number }
  | { readonly tipo: 'tirarMorador'; readonly casa: number; readonly chave: string }
  | { readonly tipo: 'levarMorador'; readonly casa: number; readonly chave: string; readonly para: number }
  | { readonly tipo: 'pintarGente'; readonly onde: Onde; readonly quanto: number }
  /** Um personagem do mestre passa a morar na casa; com `id` ou com a `ficha` de um que já tem casa, muda de casa. 0 = sem casa. */
  | { readonly tipo: 'npcNaCasa'; readonly casa: number; readonly npc: Partial<Npc> & Pick<Npc, 'nome'> }
  | { readonly tipo: 'tirarNpc'; readonly id: number }
  /** A loja da casa passa a ser este ponto do mapa. Quem põe o ponto é quem chama, no mesmo passo. */
  | { readonly tipo: 'lojaNaPorta'; readonly casa: number; readonly ponto: string }
  /** `zona` nula = a gente do bairro passa a ser só deste mapa. */
  | { readonly tipo: 'ligarAZona'; readonly id: number; readonly zona: string | null; readonly porCasa: number }
  /** Gente andando nas ruas do bairro; `quanta` nula ou 0 = ninguém. */
  | { readonly tipo: 'genteNaRua'; readonly id: number; readonly quanta: number | null }

const SEM_LUGAR = 'Não há casa com lugar aqui. Pinte por cima das casas.'
const SEM_GENTE = 'Não há morador para tirar aqui.'
const CHEIA = `Esta casa já tem ${CASA_CHEIA} moradores, e não cabe mais ninguém.`
const SUMIU = 'Esta pessoa não mora mais nesta casa.'

const daZona = ({ nome }: Pick<ZonaDaPopulacao, 'nome'>): string => (nome === '' ? 'desta zona' : `da zona ${nome}`)
const todosTemCasa = (zona: ZonaDaPopulacao): string => `Todos os ${zona.moradores.toLocaleString('pt-BR')} moradores ${daZona(zona)} já têm casa.`
const soNaZona = (zona: ZonaDaPopulacao): string => `Quem é ${daZona(zona)} só muda para casa dessa zona.`
const DE_OUTRA_GENTE = 'Esta casa é de um bairro ligado à População: só quem é da zona dele mora ali.'

function destrancada(c: Cidade, id: number): Casa {
  const casa = c.exige('casas', id)
  if (casa.trancada) throw new Recusa(`${nomeDaCasa(casa)} está trancada. Destranque na ficha para mexer.`, { tabela: 'casas', id })
  return casa
}
const gravar = (c: Cidade, casa: Casa, pessoas: PessoasDaCasa): void => { c.mesa.troca('casas', casa.id, { mao: true, pessoas: semVazios(pessoas) }) }

// ---------------------------------------------------------------- no bairro ligado

/** Os números livres de cada zona, uma vez por gesto: duas casas do mesmo pincel não pegam a mesma pessoa. */
class Livres {
  private readonly porZona = new Map<string, NumerosLivres>()
  private readonly c: Cidade
  private readonly de: DeOndeVem
  constructor(c: Cidade, de: DeOndeVem) {
    this.c = c
    this.de = de
  }

  pegar({ zona }: Ligacao, casa: number): number | null {
    let livres = this.porZona.get(zona.id)
    if (livres === undefined) {
      const { familias, fora } = repartirAZona(this.de.map, zona)
      // A casa que a leitura acabou de prender ainda não está no mapa: a família dela é a mesma da repartição.
      const presas = [...this.c.mesa.t.casas.values()].flatMap((o) => (o.pessoas?.familia?.zona === zona.id ? [o.pessoas.familia] : []))
      livres = new NumerosLivres(Math.trunc(zona.moradores), [...[...familias.values()].flat(), ...presas.flatMap((f) => f.moram)], new Set([...fora, ...presas.flatMap((f) => f.fora ?? [])]))
      this.porZona.set(zona.id, livres)
    }
    return livres.pegar(casa % Math.max(1, zona.moradores))
  }
}

const comFamilia = (c: Cidade, casa: Casa, familia: FamiliaDoCenso, moram: readonly number[], fora: readonly number[]): void =>
  gravar(c, casa, { ...casa.pessoas, familia: { zona: familia.zona, moram, ...(fora.length === 0 ? {} : { fora: fora.slice(-MAIS_LUGARES_NA_CASA) }) } })

/** Diz quantos entraram ou saíram. */
function somarDoCenso(c: Cidade, de: DeOndeVem, livres: Livres, casa: Casa, ligacao: Ligacao, quanto: number): number {
  const familia = familiaDaCasa(de, casa, ligacao)
  const [moram, fora] = [[...familia.moram], new Set(familia.fora)]
  if (quanto < 0) {
    const saem = moram.splice(Math.max(0, moram.length + quanto))
    if (saem.length > 0) comFamilia(c, casa, familia, moram, [...fora, ...saem])
    return saem.length
  }
  for (let falta = Math.min(quanto, CASA_CHEIA - moram.length); falta > 0; falta -= 1) {
    const n = livres.pegar(ligacao, casa.id)
    if (n === null) break
    moram.push(n)
    fora.delete(n)
  }
  const entraram = moram.length - familia.moram.length
  if (entraram > 0) comFamilia(c, casa, familia, moram, [...fora])
  return entraram
}

// ---------------------------------------------------------------- em qualquer casa

function somar(c: Cidade, de: DeOndeVem, livres: Livres, casa: Casa, quanto: number): number {
  const ligacao = ligacaoDaCasa(de, casa)
  if (ligacao !== null) return somarDoCenso(c, de, livres, casa, ligacao, quanto)
  const tem = moradores(c, casa).length
  const fica = Math.max(0, Math.min(CASA_CHEIA, tem + quanto))
  if (fica !== tem) gravar(c, casa, comQuantos(c, casa, fica))
  return Math.abs(fica - tem)
}
function porQueNaoSoma(de: DeOndeVem, casa: Casa, quanto: number): string {
  if (quanto < 0) return SEM_GENTE
  const ligacao = ligacaoDaCasa(de, casa)
  return ligacao === null || familiaDaCasa(de, casa, ligacao).moram.length >= CASA_CHEIA ? CHEIA : todosTemCasa(ligacao.zona)
}

/** O pincel: a casa trancada fica como está. */
function pintar(c: Cidade, de: DeOndeVem, { dentro, caixa }: Mancha, quanto: number): Ficou {
  return fazer(c, quanto > 0 ? 'Pôr mais gente' : 'Tirar gente', null, () => {
    const livres = new Livres(c, de)
    const debaixo = [...c.casas.perto(caixa)].map(({ id }) => c.exige('casas', id)).filter((casa) => !casa.trancada && dentro(casa.x, casa.y))
    let mudaram = 0
    for (const casa of debaixo) mudaram += somar(c, de, livres, casa, quanto)
    const [primeira] = debaixo
    if (mudaram === 0) throw new Recusa(primeira === undefined ? SEM_LUGAR : porQueNaoSoma(de, primeira, quanto))
    return []
  })
}

const moradorDe = (c: Cidade, casa: Casa, chave: string): Morador => {
  const achado = moradores(c, casa).find((p) => chaveDoMorador(p) === chave)
  if (achado === undefined) throw new Recusa(SUMIU)
  return achado
}
const semAChave = <V>(lista: Readonly<Record<string, V>> | undefined, chave: string): Record<string, V> => Object.fromEntries(Object.entries(lista ?? {}).filter(([k]) => k !== chave))

/** A casa sem esta pessoa: quem veio de outra some da lista, e o lugar de quem é daqui fica vago. */
function semOMorador({ pessoas = {} }: Casa, chave: string): PessoasDaCasa {
  return pessoas.vieram?.[chave] === undefined ? { ...pessoas, fora: [...new Set([...(pessoas.fora ?? []), chave])] } : { ...pessoas, vieram: semAChave(pessoas.vieram, chave) }
}
function tirar(c: Cidade, de: DeOndeVem, casa: Casa, chave: string): void {
  const ligacao = ligacaoDaCasa(de, casa)
  const n = numeroNoCenso(chave)
  if (ligacao === null) {
    moradorDe(c, casa, chave)
    gravar(c, casa, semOMorador(casa, chave))
    return
  }
  const familia = familiaDaCasa(de, casa, ligacao)
  if (n === null || !familia.moram.includes(n)) throw new Recusa(SUMIU)
  comFamilia(c, casa, familia, familia.moram.filter((m) => m !== n), [...(familia.fora ?? []), n])
}

function levar(c: Cidade, de: DeOndeVem, sai: Casa, chave: string, entra: Casa): void {
  const [daqui, dali] = [ligacaoDaCasa(de, sai), ligacaoDaCasa(de, entra)]
  if (daqui !== null) {
    if (dali?.zona.id !== daqui.zona.id) throw new Recusa(soNaZona(daqui.zona), { tabela: 'casas', id: entra.id })
    const n = numeroNoCenso(chave)
    const [antes, depois] = [familiaDaCasa(de, sai, daqui), familiaDaCasa(de, entra, daqui)]
    if (n === null || !antes.moram.includes(n)) throw new Recusa(SUMIU)
    if (depois.moram.length >= CASA_CHEIA) throw new Recusa(CHEIA)
    comFamilia(c, sai, antes, antes.moram.filter((m) => m !== n), antes.fora ?? [])
    comFamilia(c, entra, depois, [...depois.moram, n], (depois.fora ?? []).filter((m) => m !== n))
    return
  }
  if (dali !== null) throw new Recusa(DE_OUTRA_GENTE, { tabela: 'casas', id: entra.id })
  const { nome, ela, oficio, jeito, idade, sai: hora, volta, nota } = moradorDe(c, sai, chave)
  if (moradores(c, entra).length >= CASA_CHEIA) throw new Recusa(CHEIA)
  const posta: PessoaPosta = { nome, ela, oficio, jeito, idade, sai: hora, volta, ...(nota === undefined ? {} : { nota }) }
  const deNascenca = sai.pessoas?.vieram?.[chave] === undefined ? `${sai.id}.${chave}` : chave
  const [casaDela, lugar] = deNascenca.split('.')
  gravar(c, sai, semOMorador(sai, chave))
  const { pessoas = {} } = entra
  const zona = c.pega('zonas', entra.zona)
  const aContaVaiAteLa = zona !== null && Number(lugar) < quantosAContaDa(entra, zona)
  // De volta à casa em que nasceu, ela ocupa o lugar dela outra vez, com o que ele mudou. Se a casa encolheu, ela entra como quem veio de fora.
  if (Number(casaDela) === entra.id && aContaVaiAteLa && pessoas.fora?.includes(lugar) === true) gravar(c, entra, { ...pessoas, fora: pessoas.fora.filter((k) => k !== lugar), mudou: { ...pessoas.mudou, [lugar]: posta } })
  else gravar(c, entra, { ...pessoas, vieram: { ...pessoas.vieram, [deNascenca]: posta } })
}

const LETRAS = 200
function mudar(c: Cidade, casa: Casa, chave: string, partes: PartesDaPessoa): void {
  moradorDe(c, casa, chave)
  const limpas = Object.fromEntries(Object.entries(partes).map(([campo, v]) => [campo, typeof v === 'string' ? v.slice(0, LETRAS) : v]))
  const ficam = Object.fromEntries(Object.entries(limpas).filter(([, v]) => v !== null && v !== undefined && v !== ''))
  const { pessoas = {} } = casa
  const veio = pessoas.vieram?.[chave]
  if (veio !== undefined) {
    const { nota: _nota, ...inteira } = veio
    gravar(c, casa, { ...pessoas, vieram: { ...pessoas.vieram, [chave]: { ...('nota' in partes ? inteira : veio), ...ficam } } })
    return
  }
  const mudado = Object.fromEntries(Object.entries({ ...pessoas.mudou?.[chave], ...limpas }).filter(([, v]) => v !== null && v !== undefined && v !== ''))
  gravar(c, casa, { ...pessoas, mudou: Object.keys(mudado).length === 0 ? semAChave(pessoas.mudou, chave) : { ...pessoas.mudou, [chave]: mudado } })
}

function npcNaCasa(c: Cidade, casa: number, npc: Partial<Npc> & Pick<Npc, 'nome'>): void {
  const ja = [...c.mesa.t.npcs.values()].find((n) => n.id === npc.id || (npc.ficha !== undefined && n.ficha === npc.ficha))
  if (ja === undefined) c.mesa.poe('npcs', { oficio: '', ela: false, jeito: '', ...npc, id: 0, casa })
  else c.mesa.troca('npcs', ja.id, { ...npc, id: ja.id, casa })
  // A casa de um personagem não some quando o quarteirão se refaz.
  if (c.pega('casas', casa)?.mao === false) c.mesa.troca('casas', casa, { mao: true })
}

/** `null` = o gesto não é de gente. */
export function fazerNaGente(c: Cidade, map: MapData, cidades: readonly CidadeDaPopulacao[], g: GestoDoConstrutor): FeitoNoLugar | null {
  const de: DeOndeVem = { map, cidades }
  const naCasa = (nome: string, id: number, f: (casa: Casa) => void): FeitoNoLugar => ({
    map, feito: c.pega('casas', id) === null ? naoDa('Esta casa não está mais no mapa.') : fazer(c, nome, null, () => {
      f(destrancada(c, id))
      return [{ tabela: 'casas', id }]
    }),
  })
  switch (g.tipo) {
    case 'pintarGente': return { map, feito: naMancha(c, g.onde, (mancha) => pintar(c, de, mancha, g.quanto)) }
    case 'porMorador': return naCasa(g.quanto > 0 ? 'Pôr morador' : 'Tirar morador', g.casa, (casa) => {
      if (somar(c, de, new Livres(c, de), casa, g.quanto) === 0) throw new Recusa(porQueNaoSoma(de, casa, g.quanto))
    })
    case 'mudarPessoa': return naCasa('Mudar a pessoa', g.casa, (casa) => mudar(c, casa, g.chave, g.partes))
    case 'tirarMorador': return naCasa('Tirar o morador', g.casa, (casa) => tirar(c, de, casa, g.chave))
    case 'levarMorador': return c.pega('casas', g.para) === null || g.para === g.casa ? { map, feito: naoDa('Clique na casa para onde esta pessoa vai.') } : naCasa('Levar o morador', g.casa, (casa) => levar(c, de, casa, g.chave, destrancada(c, g.para)))
    case 'npcNaCasa': return {
      map, feito: fazer(c, 'Pôr o personagem na casa', null, () => {
        npcNaCasa(c, g.casa, g.npc)
        return g.casa === 0 ? [] : [{ tabela: 'casas', id: g.casa }]
      }),
    }
    case 'tirarNpc': return {
      map, feito: fazer(c, 'Tirar o personagem da casa', null, () => {
        const casa = c.pega('npcs', g.id)?.casa ?? 0
        if (c.pega('npcs', g.id) !== null) c.mesa.tira('npcs', g.id)
        return c.pega('casas', casa) === null ? [] : [{ tabela: 'casas', id: casa }]
      }),
    }
    case 'lojaNaPorta': return {
      map, feito: c.pega('casas', g.casa) === null ? naoDa('Esta casa não está mais no mapa.') : fazer(c, 'Abrir a loja da casa', null, () => {
        // Também na casa trancada: a loja não mexe nela, e refazer o bairro não pode levar a casa embora.
        c.mesa.troca('casas', g.casa, { ponto: g.ponto, mao: true })
        return [{ tabela: 'casas', id: g.casa }]
      }),
    }
    case 'mudarGente': return { map, feito: c.pega('zonas', g.id) === null ? naoDa('Este bairro não está mais no mapa.') : fazer(c, 'Mudar a gente do bairro', null, () => mudarDoBairro(c, de, g.id, g.partes)) }
    case 'ligarAZona': {
      const depois = comQuemMora(map, g.id, g.zona === null ? null : { zona: g.zona, porCasa: g.porCasa })
      if (depois === map) return { map, feito: naoDa('Este bairro já está assim.') }
      const feito = fazer(c, 'Escolher quem mora aqui', null, () => {
        // Como em `comQuemMora`: o número por casa passa a ser o da zona escolhida, e a família presa de outra zona sai.
        c.mesa.troca('zonas', g.id, { gente: semOPedido(c.exige('zonas', g.id).gente) })
        for (const casa of [...c.mesa.t.casas.values()]) {
          const limpa = casa.zona === g.id ? semAFamiliaDeAntes(casa, g.zona ?? undefined) : casa
          if (limpa !== casa) c.mesa.troca('casas', casa.id, { pessoas: limpa.pessoas })
        }
        return [{ tabela: 'zonas' as const, id: g.id }] // as const: o nome da tabela, e não um texto qualquer
      })
      return { feito, map: feito.ok ? depois : map }
    }
    case 'genteNaRua': {
      const depois = comGenteNaRua(map, c, de, g.id, g.quanta)
      return { feito: depois === map ? naoDa('As ruas deste bairro já estão assim.') : { ok: true, valor: [{ tabela: 'zonas', id: g.id }] }, map: depois }
    }
    default: return null
  }
}
function mudarDoBairro(c: Cidade, de: DeOndeVem, id: number, partes: Partial<FichaDaGente> | null): Extract<Ficou, { readonly ok: true }>['valor'] {
  const { gente } = c.exige('zonas', id)
  // No bairro ligado, quantos por casa é escolha dele para aquela zona: vai com o número que a zona contava, e a gente de costume não a desfaz.
  const contava = ligacaoDoBairro(de, id) === null ? undefined : de.map.cidade?.bairros.find((b) => b.id === id)?.quemMora?.porCasa
  const pedido = contava === undefined ? null : pedidoDoBairro(gente, contava)
  const deCostume = pedido === null ? null : { porCasa: pedido, contava }
  c.mesa.troca('zonas', id, { gente: partes === null ? deCostume : { ...gente, ...partes, ...(partes.porCasa === undefined ? {} : { contava }) } })
  return [{ tabela: 'zonas', id }]
}
