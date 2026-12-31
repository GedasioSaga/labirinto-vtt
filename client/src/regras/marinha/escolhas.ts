/** O QUE O MESTRE ESCOLHE NA BASE, com os nomes da tela, os limites e o que vem de fábrica em cada jeito. Puro. */
import {
  JEITOS_DA_BASE, LUGARES_DO_CANHAO, PREDIOS_DA_BASE,
  type EscolhasDaBase, type EstadoDaBase, type JeitoDaBase, type LugarDoCanhao, type PredioDaBase, type TamanhoDaBase, type TipoDeBase,
} from '../../types/mapa/marinha'
import type { Ponto } from '../cidade/contas'

export const NOMES_DOS_TIPOS: Readonly<Record<TipoDeBase, { readonly nome: string; readonly oQueE: string }>> = {
  simples: { nome: 'Simples', oQueE: 'Um posto: muro, uma torre com escada, dois prédios e um cais.' },
  media: { nome: 'Média', oQueE: 'Pátio com emblema, seis prédios, bateria de canhões e muralha do lado do mar.' },
  gigante: { nome: 'Gigante', oQueE: 'Dois muros, doca seca com navio, hangar, prisão, oficinas e baterias.' },
  fortaleza: { nome: 'Fortaleza', oQueE: 'Muralhas em anel com canhões em cima e uma torre de três andares no meio, sobre a rocha.' },
  ilha: { nome: 'Ilha inteira', oQueE: 'Praia, porto, vila, base, bateria no morro, farol, mata e trilhas.' },
}

export const NOMES_DOS_JEITOS: Readonly<Record<JeitoDaBase, string>> = {
  vigia: 'Posto de vigia', fortim: 'Fortim', patio: 'Em volta do pátio', doca: 'Em volta da doca', estaleiro: 'Estaleiro', quartel: 'Quartel-general',
  aneis: 'Em anéis', estrela: 'Em estrela', baia: 'Baía', pico: 'Pico', comprida: 'Comprida',
}
export const NOMES_DOS_TAMANHOS: Readonly<Record<TamanhoDaBase, string>> = { menor: 'Menor', normal: 'Normal', maior: 'Maior' }
export const NOMES_DOS_ESTADOS: Readonly<Record<EstadoDaBase, string>> = { nova: 'Nova', emUso: 'Em uso', abandonada: 'Abandonada', destruida: 'Destruída em batalha' }
export const NOMES_DOS_CANHOES: Readonly<Record<LugarDoCanhao, string>> = { muralha: 'Em cima da muralha', torres: 'No alto das torres', bateria: 'Nas baterias do chão' }
export const NOMES_DOS_PREDIOS: Readonly<Record<PredioDaBase, string>> = {
  comando: 'Comando', alojamento: 'Alojamento', refeitorio: 'Refeitório', enfermaria: 'Enfermaria', arsenal: 'Arsenal', prisao: 'Prisão', radio: 'Rádio', almirante: 'Casa do comandante',
  paiol: 'Paiol', oficina: 'Oficina', hangar: 'Hangar', casa: 'Casas da vila',
}

/** O terreno de cada tipo, em casas, com o mar em volta. */
const LADOS: Readonly<Record<TipoDeBase, Readonly<Record<TamanhoDaBase, Ponto>>>> = {
  simples: { menor: [42, 36], normal: [48, 41], maior: [56, 48] },
  media: { menor: [68, 58], normal: [80, 66], maior: [94, 78] },
  gigante: { menor: [116, 92], normal: [138, 108], maior: [160, 126] },
  fortaleza: { menor: [94, 98], normal: [104, 110], maior: [118, 124] },
  ilha: { menor: [130, 100], normal: [154, 116], maior: [184, 138] },
}
export const ladosDaBase = ({ tipo, tamanho }: Pick<EscolhasDaBase, 'tipo' | 'tamanho'>): Ponto => LADOS[tipo][tamanho]

type Contagem<K extends string> = Readonly<Partial<Record<K, number>>>
const DE_FABRICA: Readonly<Record<JeitoDaBase, { readonly predios: Contagem<PredioDaBase>; readonly canhoes: Contagem<LugarDoCanhao> }>> = {
  vigia: { predios: { radio: 1, alojamento: 1 }, canhoes: { torres: 1 } },
  fortim: { predios: { alojamento: 1, paiol: 1 }, canhoes: { torres: 1, bateria: 1 } },
  patio: { predios: { comando: 1, alojamento: 1, refeitorio: 1, enfermaria: 1, arsenal: 1, radio: 1 }, canhoes: { muralha: 4, torres: 2, bateria: 1 } },
  doca: { predios: { comando: 1, alojamento: 1, refeitorio: 1, oficina: 1, arsenal: 1, paiol: 1 }, canhoes: { muralha: 4, torres: 1, bateria: 1 } },
  estaleiro: { predios: { comando: 1, alojamento: 3, refeitorio: 1, enfermaria: 1, arsenal: 1, prisao: 1, radio: 1, almirante: 1, paiol: 1, oficina: 2, hangar: 1 }, canhoes: { muralha: 6, torres: 3, bateria: 3 } },
  quartel: { predios: { comando: 1, alojamento: 3, refeitorio: 1, enfermaria: 1, arsenal: 2, prisao: 1, radio: 1, almirante: 1, paiol: 1, oficina: 1, hangar: 1 }, canhoes: { muralha: 12, torres: 4, bateria: 2 } },
  aneis: { predios: { alojamento: 2, refeitorio: 1, enfermaria: 1, arsenal: 1, prisao: 1, radio: 1, paiol: 1 }, canhoes: { muralha: 16, torres: 6, bateria: 0 } },
  estrela: { predios: { alojamento: 2, refeitorio: 1, enfermaria: 1, arsenal: 1, prisao: 1, paiol: 1 }, canhoes: { muralha: 8, torres: 4, bateria: 3 } },
  baia: { predios: { comando: 1, alojamento: 2, refeitorio: 1, enfermaria: 1, arsenal: 1, prisao: 1, radio: 1, paiol: 1, oficina: 1, casa: 10 }, canhoes: { muralha: 6, torres: 3, bateria: 3 } },
  pico: { predios: { comando: 1, alojamento: 2, refeitorio: 1, arsenal: 1, prisao: 1, radio: 1, almirante: 1, paiol: 1, casa: 9 }, canhoes: { muralha: 6, torres: 3, bateria: 3 } },
  comprida: { predios: { comando: 1, alojamento: 2, refeitorio: 1, enfermaria: 1, arsenal: 1, radio: 1, almirante: 1, paiol: 1, oficina: 1, casa: 12 }, canhoes: { muralha: 6, torres: 3, bateria: 3 } },
}

/** O tamanho muda quantos vêm de fábrica. */
const DO_TAMANHO: Readonly<Record<TamanhoDaBase, number>> = { menor: 0.7, normal: 1, maior: 1.35 }
const medir = (n: number, tamanho: TamanhoDaBase): number => (n <= 1 ? n : Math.max(1, Math.round(n * DO_TAMANHO[tamanho])))

/** Os prédios que esta base terá: os do mestre, ou os de fábrica do jeito. */
export function prediosDaBase({ jeito, tamanho, predios }: Pick<EscolhasDaBase, 'jeito' | 'tamanho' | 'predios'>): Readonly<Record<PredioDaBase, number>> {
  return Object.fromEntries(PREDIOS_DA_BASE.map((p) => [p, predios?.[p] ?? medir(DE_FABRICA[jeito].predios[p] ?? 0, tamanho)])) as Record<PredioDaBase, number> // as: as chaves são todas as da lista
}
export function canhoesDaBase({ jeito, tamanho, canhoes }: Pick<EscolhasDaBase, 'jeito' | 'tamanho' | 'canhoes'>): Readonly<Record<LugarDoCanhao, number>> {
  return Object.fromEntries(LUGARES_DO_CANHAO.map((l) => [l, canhoes?.[l] ?? medir(DE_FABRICA[jeito].canhoes[l] ?? 0, tamanho)])) as Record<LugarDoCanhao, number> // as: as chaves são todas as da lista
}

/** Quantos de cada um o painel deixa pedir. A casa é da vila, e a vila só existe na ilha. */
export const maisPredios = (tipo: TipoDeBase, predio: PredioDaBase): number => {
  if (predio === 'casa') return tipo === 'ilha' ? 20 : 0
  return { simples: 1, media: 3, gigante: 6, fortaleza: 3, ilha: 4 }[tipo]
}
export const MAIS_CANHOES: Readonly<Record<TipoDeBase, Readonly<Record<LugarDoCanhao, number>>>> = {
  simples: { muralha: 0, torres: 1, bateria: 2 },
  media: { muralha: 8, torres: 4, bateria: 3 },
  gigante: { muralha: 24, torres: 8, bateria: 6 },
  fortaleza: { muralha: 24, torres: 14, bateria: 6 },
  ilha: { muralha: 14, torres: 6, bateria: 5 },
}

/** As cores prontas da faixa e do telhado. A 1ª é a de fábrica. */
export const CORES_DA_FAIXA = [
  { cor: '#35618f', nome: 'Azul' }, { cor: '#59646c', nome: 'Cinza naval' }, { cor: '#8c3a34', nome: 'Vermelho' }, { cor: '#4d6b46', nome: 'Verde' }, { cor: '#bb9a4d', nome: 'Dourado' }, { cor: '#3f3e42', nome: 'Preto' },
] as const // as const: a lista é fixa
export const CORES_DO_TELHADO_DA_BASE = [
  { cor: '#3f648a', nome: 'Azul' }, { cor: '#6b747a', nome: 'Cinza' }, { cor: '#a4553f', nome: 'Telha' }, { cor: '#55705a', nome: 'Verde' }, { cor: '#8a7350', nome: 'Palha escura' }, { cor: '#4a4a52', nome: 'Ardósia' },
] as const // as const: a lista é fixa

export const ESCOLHAS_DE_FABRICA: EscolhasDaBase = {
  tipo: 'media', jeito: 'patio', tamanho: 'normal', faixa: CORES_DA_FAIXA[0].cor, telhado: CORES_DO_TELHADO_DA_BASE[0].cor, emblema: 'nosso', canhoesDeQuem: 'grupo', entorno: 'mar', hora: 'comoEsta', guarnicao: 12,
  estado: 'emUso', entrada: 0, semente: 7,
}

/** Trocar o tipo leva o 1º jeito dele, e as contagens voltam às de fábrica: as de um posto não servem a uma fortaleza. */
export function comOTipo(escolhas: EscolhasDaBase, tipo: TipoDeBase): EscolhasDaBase {
  const { predios: _predios, canhoes: _canhoes, ...resto } = escolhas
  return { ...resto, tipo, jeito: JEITOS_DA_BASE[tipo][0], ...(tipo === 'ilha' ? { entorno: 'mar' as const } : {}) } // as const: a ilha é sempre no mar
}

const NOMES = {
  simples: ['Posto', 'Vigia', 'Fortim'],
  media: ['Base', 'Guarnição', 'Destacamento'],
  gigante: ['Arsenal', 'Quartel', 'Estaleiro'],
  fortaleza: ['Fortaleza', 'Forte', 'Cidadela'],
  ilha: ['Ilha', 'Ilha', 'Porto'],
} as const satisfies Record<TipoDeBase, readonly string[]>
const COMPLEMENTOS = ['do Cabo', 'da Ponta Alta', 'do Farol', 'da Pedra Branca', 'dos Três Ventos', 'da Maré Longa', 'do Recife', 'da Baía Funda', 'das Gaivotas', 'da Barra', 'da Rocha Partida', 'do Horizonte', 'da Âncora', 'das Ondas', 'do Vento Norte', 'da Estrela'] as const // as const: a lista é fixa

/** O nome que a base ganha sozinha. */
export function nomeDaBase({ tipo, semente }: Pick<EscolhasDaBase, 'tipo' | 'semente'>): string {
  const s = Math.abs(Math.floor(semente))
  return `${NOMES[tipo][s % 3]} ${COMPLEMENTOS[(s * 7 + 3) % COMPLEMENTOS.length]}`
}
