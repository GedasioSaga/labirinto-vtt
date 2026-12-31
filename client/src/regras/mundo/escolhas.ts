/** AS ESCOLHAS: tudo o que o mestre pode mudar sem desenhar, com o que vem de fábrica. A tela, a receita e a conta leem daqui. */
import type { BordaDoMundo, EscolhasDoMundo, EstiloDoMundo, LigaDoMundo, SotaqueDosNomes, TamanhoDoMundo } from '../../types/mapa/mundo'
import { entre } from './base'
import { LISTA_DE_SOTAQUES, SOTAQUES } from './nomes'

export type GavetaDeEscolhas = 'terra' | 'clima' | 'especiais' | 'lugares'
interface Base<K> {
  id: K
  nome: string
  /** Aparece logo de cara, fora de "Mais escolhas". */
  aVista?: boolean
  /** A gaveta em "Mais escolhas". */
  grupo?: GavetaDeEscolhas
}
type ChavesDe<T> = { [K in keyof EscolhasDoMundo]: EscolhasDoMundo[K] extends T ? K : never }[keyof EscolhasDoMundo]
export interface EscolhaDeNumero extends Base<ChavesDe<number>> { tipo: 'numero'; padrao: number; min: number; max: number; passo: number; inteiro?: boolean }
export interface EscolhaDeLiga extends Base<ChavesDe<boolean>> { tipo: 'liga'; padrao: boolean }
export interface EscolhaDeLista extends Base<'tamanho' | 'borda' | 'sotaque'> { tipo: 'lista'; padrao: string; opcoes: [string, string][] }
export type EscolhaDoMundo = EscolhaDeNumero | EscolhaDeLiga | EscolhaDeLista

const TAMANHOS: [TamanhoDoMundo, string][] = [['continente', 'Continente'], ['mundi', 'Mapa-múndi']]
const BORDAS: [BordaDoMundo, string][] = [['nenhuma', 'Não, mar em volta'], ['leste', 'Pela direita'], ['oeste', 'Pela esquerda'], ['norte', 'Por cima'], ['sul', 'Por baixo']]
const OS_SOTAQUES: [SotaqueDosNomes, string][] = [['misturado', 'Um para cada reino'], ...LISTA_DE_SOTAQUES.map((s): [SotaqueDosNomes, string] => [s, SOTAQUES[s].nome])]

const numero = (id: EscolhaDeNumero['id'], nome: string, padrao: number, op: Partial<EscolhaDeNumero> = {}): EscolhaDeNumero => ({ id, nome, tipo: 'numero', padrao, min: 0, max: 1, passo: 0.05, ...op })
const inteiro = (id: EscolhaDeNumero['id'], nome: string, padrao: number, min: number, max: number, op: Partial<EscolhaDeNumero> = {}): EscolhaDeNumero => ({ id, nome, tipo: 'numero', padrao, min, max, passo: 1, inteiro: true, ...op })
const liga = (id: EscolhaDeLiga['id'], nome: string, padrao: boolean, op: Partial<EscolhaDeLiga> = {}): EscolhaDeLiga => ({ id, nome, tipo: 'liga', padrao, ...op })

export const ESCOLHAS: readonly EscolhaDoMundo[] = [
  { id: 'tamanho', nome: 'Tamanho', tipo: 'lista', padrao: 'continente', opcoes: TAMANHOS, aVista: true },
  numero('mar', 'Quanto de mar', 0.62, { min: 0.3, max: 0.9, passo: 0.02, aVista: true }),
  inteiro('reinos', 'Reinos', 7, 0, 16, { aVista: true }),
  inteiro('continentes', 'Continentes', 1, 1, 9, { grupo: 'terra' }),
  numero('recorte', 'Recorte da costa', 0.5, { grupo: 'terra' }),
  numero('ilhas', 'Ilhas', 0.5, { grupo: 'terra' }),
  numero('montanhas', 'Montanhas', 0.65, { grupo: 'terra' }),
  { id: 'borda', nome: 'O continente sai pela folha', tipo: 'lista', padrao: 'nenhuma', opcoes: BORDAS, grupo: 'terra' },
  liga('marInterior', 'Mar interior', false, { grupo: 'terra' }),
  numero('calor', 'Calor', 0.5, { grupo: 'clima' }),
  numero('umidade', 'Chuva', 0.55, { grupo: 'clima' }),
  numero('rios', 'Rios', 0.6, { grupo: 'clima' }),
  numero('lagos', 'Lagos', 0.45, { grupo: 'clima' }),
  inteiro('vulcoes', 'Vulcões', 2, 0, 8, { grupo: 'especiais' }),
  inteiro('crateras', 'Crateras de mar', 0, 0, 4, { grupo: 'especiais' }),
  liga('redemoinho', 'Redemoinho mágico', true, { grupo: 'especiais' }),
  liga('furacao', 'Furacão', false, { grupo: 'especiais' }),
  liga('canion', 'Cânion', true, { grupo: 'especiais' }),
  liga('grandeDeserto', 'Grande deserto', true, { grupo: 'especiais' }),
  liga('florestaMagica', 'Floresta mágica', true, { grupo: 'especiais' }),
  numero('cidades', 'Cidades e portos', 0.55, { grupo: 'lugares' }),
  numero('vilas', 'Vilas', 0.6, { grupo: 'lugares' }),
  numero('misterios', 'Ruínas e mistérios', 0.5, { grupo: 'lugares' }),
  liga('estradas', 'Estradas', true, { grupo: 'lugares' }),
  liga('rotas', 'Rotas de navio', true, { grupo: 'lugares' }),
  { id: 'sotaque', nome: 'Sotaque dos nomes', tipo: 'lista', padrao: 'misturado', opcoes: OS_SOTAQUES, grupo: 'lugares' },
  inteiro('largura', 'Largura do mapa em km', 4200, 400, 40000, { passo: 100, grupo: 'lugares' }),
]
export const GAVETAS: readonly [GavetaDeEscolhas, string][] = [['terra', 'Terra e mar'], ['clima', 'Clima e água'], ['especiais', 'Lugares especiais'], ['lugares', 'Cidades, caminhos e nomes']]

const POR_ID = new Map(ESCOLHAS.map((e): [EscolhaDoMundo['id'], EscolhaDoMundo] => [e.id, e]))
const opcao = <T extends string>(opcoes: readonly [T, string][], v: unknown): T | undefined => opcoes.find(([o]) => o === v)?.[0]

/**
 * As escolhas inteiras a partir do que veio (arquivo, receita, controle da tela): número preso na régua, opção que não existe
 * e campo que falta voltam para `base`.
 */
export function escolhasDe(bruto: Readonly<Record<string, unknown>>, base?: EscolhasDoMundo): EscolhasDoMundo {
  const n = (id: ChavesDe<number>): number => {
    const e = POR_ID.get(id), v = bruto[id]
    if (e?.tipo !== 'numero') return 0
    if (typeof v !== 'number' || !Number.isFinite(v)) return base?.[id] ?? e.padrao
    return entre(e.inteiro ? Math.round(v) : v, e.min, e.max)
  }
  const s = (id: ChavesDe<boolean>): boolean => {
    const e = POR_ID.get(id), v = bruto[id]
    return typeof v === 'boolean' ? v : base?.[id] ?? e?.padrao === true
  }
  return {
    tamanho: opcao(TAMANHOS, bruto.tamanho) ?? base?.tamanho ?? 'continente',
    mar: n('mar'), reinos: n('reinos'), continentes: n('continentes'), recorte: n('recorte'), ilhas: n('ilhas'), montanhas: n('montanhas'),
    borda: opcao(BORDAS, bruto.borda) ?? base?.borda ?? 'nenhuma',
    marInterior: s('marInterior'),
    calor: n('calor'), umidade: n('umidade'), rios: n('rios'), lagos: n('lagos'), vulcoes: n('vulcoes'), crateras: n('crateras'),
    redemoinho: s('redemoinho'), furacao: s('furacao'), canion: s('canion'), grandeDeserto: s('grandeDeserto'), florestaMagica: s('florestaMagica'),
    cidades: n('cidades'), vilas: n('vilas'), misterios: n('misterios'),
    estradas: s('estradas'), rotas: s('rotas'),
    sotaque: opcao(OS_SOTAQUES, bruto.sotaque) ?? base?.sotaque ?? 'misturado',
    largura: n('largura'),
  }
}
export const deFabrica = (): EscolhasDoMundo => escolhasDe({})

/** O que muda sozinho ao trocar o tamanho: um mundo inteiro pede mais continentes, mais mar e mais quilômetros. */
export const AO_TROCAR: Record<TamanhoDoMundo, Partial<EscolhasDoMundo>> = {
  continente: { continentes: 1, mar: 0.62, reinos: 7, largura: 4200, ilhas: 0.5 },
  mundi: { continentes: 5, mar: 0.7, reinos: 12, largura: 32000, ilhas: 0.45 },
}
export const deFabricaNoTamanho = (tamanho: TamanhoDoMundo): EscolhasDoMundo => ({ ...deFabrica(), ...AO_TROCAR[tamanho], tamanho })

/** Botões prontos: cada um é só um punhado de escolhas, que aparecem nos controles e podem mudar. */
export interface MundoPronto { id: string; nome: string; dica: string; semente: number; tamanho?: TamanhoDoMundo; estilo?: EstiloDoMundo; muda: Partial<EscolhasDoMundo> }
export const PRONTOS: readonly MundoPronto[] = [
  { id: 'coroas', nome: 'Reinos em paz', dica: 'Um continente verde, com serra comprida e muitas cidades', semente: 20265, muda: {} },
  { id: 'elementos', nome: 'Terra dos elementos', dica: 'Doze reinos, cada um com a cara do seu elemento', semente: 7123, estilo: 'tematico', muda: { reinos: 12, mar: 0.56, vulcoes: 3, ilhas: 0.65, recorte: 0.55 } },
  { id: 'crateras', nome: 'Continente quebrado', dica: 'Crateras de mar, cânion e um deserto enorme', semente: 5150, estilo: 'pergaminho', muda: { crateras: 3, recorte: 0.9, umidade: 0.35, calor: 0.6, reinos: 6 } },
  { id: 'ilhas', nome: 'Mil ilhas', dica: 'Arquipélagos em arco e muita rota de navio', semente: 31337, muda: { continentes: 4, mar: 0.8, ilhas: 1, recorte: 0.75, reinos: 8, calor: 0.7 } },
  { id: 'gelo', nome: 'Norte gelado', dica: 'Geleiras, fiordes e taiga', semente: 90210, muda: { calor: 0.12, recorte: 0.85, umidade: 0.6, reinos: 6, grandeDeserto: false, vulcoes: 1 } },
  { id: 'fronteira', nome: 'Terra sem fim', dica: 'O continente sai pela folha, para continuar em outro mapa', semente: 4242, estilo: 'pergaminho', muda: { borda: 'leste', mar: 0.44, reinos: 6 } },
  { id: 'atlas', nome: 'Folha de atlas', dica: 'Altitude, estradas e rotas com dias de viagem', semente: 1884, estilo: 'atlas', muda: { reinos: 6, cidades: 0.8, vilas: 0.9 } },
  { id: 'planeta', nome: 'Planeta inteiro', dica: 'Mapa-múndi com polos e seis continentes', semente: 60606, estilo: 'satelite', tamanho: 'mundi', muda: { continentes: 6, vulcoes: 4, furacao: true } },
]
/** As escolhas inteiras de um botão pronto. */
export const escolhasDoPronto = ({ tamanho = 'continente', muda }: MundoPronto): EscolhasDoMundo => ({ ...(tamanho === 'mundi' ? deFabricaNoTamanho(tamanho) : deFabrica()), ...muda })

export const LISTA_DE_ESTILOS: readonly EstiloDoMundo[] = ['ilustrado', 'pergaminho', 'tematico', 'satelite', 'atlas', 'politico']
export const ESTILO_DE_FABRICA: EstiloDoMundo = 'ilustrado'

export const LIGAS: readonly [LigaDoMundo, string][] = [
  ['titulo', 'Título'], ['legenda', 'Legenda'], ['rosa', 'Rosa dos ventos'], ['escala', 'Escala em km'], ['moldura', 'Moldura'], ['nomes', 'Nomes'], ['brasoes', 'Brasões'], ['fronteiras', 'Fronteiras'], ['estradas', 'Estradas'], ['rotas', 'Rotas de navio'],
  ['serras', 'Serras'], ['matas', 'Matas'], ['navios', 'Navios'], ['monstros', 'Monstros do mar'], ['ondas', 'Ondas'], ['brilho', 'Brilho da costa'], ['grade', 'Grade de latitude'], ['papel', 'Grão do papel'], ['rocas', 'Plantações'],
]
/** Só a grade de latitude nasce desligada. */
export const ligaDeFabrica = (id: LigaDoMundo): boolean => id !== 'grade'
/** Cada coisa da folha, ligada ou não, com o que o mestre mexeu por cima da fábrica. */
export const ligasDe = (dele: Partial<Record<LigaDoMundo, boolean>> = {}): Record<LigaDoMundo, boolean> => {
  const v = (id: LigaDoMundo): boolean => dele[id] ?? ligaDeFabrica(id)
  return {
    titulo: v('titulo'), legenda: v('legenda'), rosa: v('rosa'), escala: v('escala'), moldura: v('moldura'), nomes: v('nomes'), brasoes: v('brasoes'),
    fronteiras: v('fronteiras'), estradas: v('estradas'), rotas: v('rotas'), serras: v('serras'), matas: v('matas'), navios: v('navios'), monstros: v('monstros'),
    ondas: v('ondas'), brilho: v('brilho'), grade: v('grade'), papel: v('papel'), rocas: v('rocas'),
  }
}
