/** O QUE O MESTRE ESCOLHE NUMA MEGAESTRUTURA, com os nomes da tela, os limites de cada uma e o que vem de fábrica. Puro. */
import type {
  BaseDaCidade, BrilhoDoPoco, EscolhasDaMega, EstadoDaMega, HoraDaMega, MaterialDaMega, OQueSeMexe, TamanhoDaMega, TipoDeMega,
} from '../../types/mapa/megaestruturas'

export const NOMES_DAS_MEGAS: Readonly<Record<TipoDeMega, { readonly nome: string; readonly oQueE: string }>> = {
  torreFabrica: { nome: 'Torre-fábrica no buraco', oQueE: 'Um poço enorme com vapor no fundo, a cidade em volta da beira e quatro pontes até a torre: fundição embaixo, máquinas, comando e pouso no alto.' },
  casteloGigante: { nome: 'Castelo-gigante', oQueE: 'Um colosso de pedra deitado no vale, e cada parte dele é um pedaço de castelo: salas nas costelas, a fornalha no coração, torres nos ombros, pátios nas palmas das mãos e o comando atrás dos olhos.' },
  cidadeQueAnda: { nome: 'Cidade que anda', oQueE: 'Um casco de ferro do tamanho de um bairro, com a cidade em cima. No mapa ela é um veículo que você e os jogadores movem; por dentro, uma cena nova com o convés, as casas, a casa das máquinas e a ponte de comando.' },
  barragem: { nome: 'Muralha-barragem', oQueE: 'Uma parede colossal: água alta de um lado, o vale do outro. A estrada e os canhões em cima, a galeria com as turbinas por dentro, e comportas que abrem pela alavanca.' },
}
export const NOMES_DOS_TAMANHOS_DA_MEGA: Readonly<Record<TamanhoDaMega, string>> = { pequena: 'Menor', media: 'Normal', grande: 'Maior' }
export const NOMES_DOS_MATERIAIS_DA_MEGA: Readonly<Record<MaterialDaMega, string>> = { pedra: 'Pedra', ferro: 'Ferro', latao: 'Latão' }
export const NOMES_DOS_ESTADOS_DA_MEGA: Readonly<Record<EstadoDaMega, string>> = { funcionando: 'Funcionando', parada: 'Parada', emRuina: 'Em ruína', destruida: 'Destruída' }
export const NOMES_DAS_HORAS_DA_MEGA: Readonly<Record<HoraDaMega, string>> = { comoEsta: 'Como está', dia: 'Dia', noite: 'Noite' }
export const NOMES_DOS_BRILHOS: Readonly<Record<BrilhoDoPoco, string>> = { brasa: 'Brasa', verde: 'Verde', nenhum: 'Escuro' }

/** As cores prontas da faixa e da tinta das paredes. */
export const CORES_DA_MEGA = [
  { cor: '#8a5a3c', nome: 'Cobre' }, { cor: '#59646c', nome: 'Chumbo' }, { cor: '#8c3a34', nome: 'Vermelho' }, { cor: '#4d6b46', nome: 'Verde' }, { cor: '#bb9a4d', nome: 'Dourado' }, { cor: '#35618f', nome: 'Azul' }, { cor: '#6b5478', nome: 'Roxo' },
] as const // as const: a lista é fixa

/** De quanto a quanto vai cada número, por tipo. `null` = ela não tem. */
export interface LimitesDaMega {
  readonly andares: readonly [number, number]
  readonly canhoes: readonly [number, number] | null
  readonly chamines: readonly [number, number] | null
}
export const NOMES_DAS_BASES: Readonly<Record<BaseDaCidade, string>> = { esteiras: 'Esteiras', pernas: 'Pernas' }
export const LIMITES_DA_MEGA: Readonly<Record<TipoDeMega, LimitesDaMega>> = {
  torreFabrica: { andares: [3, 5], canhoes: [0, 4], chamines: [0, 8] },
  barragem: { andares: [2, 3], canhoes: [0, 3], chamines: null },
  casteloGigante: { andares: [2, 4], canhoes: [0, 4], chamines: null },
  cidadeQueAnda: { andares: [2, 3], canhoes: [0, 4], chamines: [0, 6] },
}
export const TETO_DA_GENTE_DA_MEGA = 60
/** Quantas comportas a barragem pode ter. */
export const LIMITES_DAS_COMPORTAS: readonly [number, number] = [2, 4]
/** As barras de "O que se mexe". */
export const LIMITES_DO_QUE_SE_MEXE = { forca: [0.4, 1.4], velocidade: [0.25, 3] } as const // as const: são os limites, e não números quaisquer
export const MEXE_DE_FABRICA: OQueSeMexe = { ligado: true, forca: 1, velocidade: 1 }

const DE_FABRICA: Readonly<Record<TipoDeMega, Pick<EscolhasDaMega, 'andares' | 'material' | 'cor' | 'canhoes' | 'chamines' | 'gente' | 'brilho' | 'comportas' | 'base'>>> = {
  torreFabrica: { andares: 4, material: 'ferro', cor: CORES_DA_MEGA[0].cor, canhoes: 2, chamines: 5, gente: 24, brilho: 'brasa' },
  barragem: { andares: 3, material: 'pedra', cor: CORES_DA_MEGA[2].cor, canhoes: 2, chamines: 0, gente: 18, comportas: 3 },
  casteloGigante: { andares: 4, material: 'pedra', cor: CORES_DA_MEGA[6].cor, canhoes: 2, chamines: 0, gente: 24 },
  cidadeQueAnda: { andares: 3, material: 'ferro', cor: CORES_DA_MEGA[2].cor, canhoes: 2, chamines: 4, gente: 30, base: 'esteiras' },
}

export const MEGA_DE_FABRICA: EscolhasDaMega = {
  tipo: 'torreFabrica', tamanho: 'media', estado: 'funcionando', mexe: MEXE_DE_FABRICA, canhoesDeQuem: 'grupo', hora: 'comoEsta', entrada: 0, semente: 7, ...DE_FABRICA.torreFabrica,
}

/** Trocar o tipo leva as quantidades e o material de fábrica dele: os de uma barragem não servem a uma torre. O resto do que ele escolheu fica. */
export function comOTipoDeMega({ tamanho, estado, mexe, canhoesDeQuem, hora, entrada, semente }: EscolhasDaMega, tipo: TipoDeMega): EscolhasDaMega {
  return { tipo, tamanho, estado, mexe, canhoesDeQuem, hora, entrada, semente, ...DE_FABRICA[tipo] }
}

const NOMES: Readonly<Record<TipoDeMega, readonly [string, string, string]>> = {
  torreFabrica: ['Torre', 'Fornalha', 'Coluna'],
  barragem: ['Barragem', 'Represa', 'Muralha'],
  casteloGigante: ['Colosso', 'Gigante', 'Castelo'],
  cidadeQueAnda: ['Cidade', 'Fortaleza', 'Andarilha'],
}
const COMPLEMENTOS: Readonly<Record<TipoDeMega, readonly string[]>> = {
  torreFabrica: ['do Poço Fundo', 'da Brasa', 'do Último Turno', 'dos Mil Degraus', 'da Névoa Quente', 'de Ferro Velho', 'do Sino Rouco', 'da Fuligem', 'das Pontes', 'do Vento Preto', 'do Fim do Mundo', 'dos Fundidores', 'da Lua de Cobre', 'do Inverno'],
  barragem: ['da Água Alta', 'do Vale Seco', 'das Turbinas', 'da Fenda', 'da Garganta', 'do Rio Preso', 'dos Dois Canos', 'da Névoa Fria', 'do Velho Muro', 'da Sentinela', 'do Eco', 'da Enchente', 'do Lago Parado'],
  casteloGigante: ['Adormecido', 'da Coroa Partida', 'do Vale Mudo', 'de Pedra Velha', 'dos Cem Salões', 'da Mão Erguida', 'do Rei Esquecido', 'das Costelas', 'do Olho Fechado', 'da Vigília', 'do Trovão Lento', 'da Brasa Viva', 'da Montanha', 'do Sono Longo'],
  cidadeQueAnda: ['Sem Parada', 'do Longo Curso', 'das Esteiras', 'do Pó Vermelho', 'da Última Rota', 'do Vapor Alto', 'das Mil Luzes', 'da Estepe', 'do Chão Fundo', 'da Fuligem', 'do Norte Frio', 'da Colheita', 'das Sete Rodas'],
}

/** O nome que ela ganha sozinha. */
export function nomeDaMega({ tipo, semente }: Pick<EscolhasDaMega, 'tipo' | 'semente'>): string {
  const s = Math.abs(Math.floor(semente))
  return `${NOMES[tipo][s % 3]} ${COMPLEMENTOS[tipo][(s * 5 + 2) % COMPLEMENTOS[tipo].length]}`
}
