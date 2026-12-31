/**
 * O QUE O MESTRE ESCOLHEU PARA UM LUGAR, gravado no pino (`Pin.cenario.lugar`). Só dado e validação: o disco, a rede e a ficha leem daqui.
 * Campo ausente = o jeito de fábrica. Duração, som e "toca de novo?" continuam em `CenarioDoPino`, que já os tinha: uma coisa, um lugar.
 */
import type { CenarioDoPino } from '../catalogo'
import { FORCA_MAX, FORCA_MIN, LINHA_MAX, OPCOES_DE_FABRICA, PARTICULAS_MAX, ehCamera, ehLetreiro, ehLugar, type CameraDoLugar, type IdDoLetreiro, type IdDoLugar, type OpcoesDaCena } from './dados'

export interface EscolhasDoLugar {
  /** Ausente = a que combina com o pino (`regras/pinos/lugarNoPino.ts`), e ela muda junto com ele. */
  animacao?: IdDoLugar
  /** A linha embaixo do nome. */
  linha?: string
  /** O texto do pino é escrito letra por letra na própria animação. */
  texto?: true
  forca?: number
  cor?: string
  letreiro?: IdDoLetreiro
  particulas?: number
  /** 0 a 1, por cima do som da mesa. */
  volume?: number
  camera?: CameraDoLugar
  /** Para quem já viu. Ausente = a versão de 1 segundo. */
  volta?: 'inteira' | 'nada'
}

const COR = /^#[0-9a-f]{6}$/i
const entre = (valor: unknown, min: number, max: number): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor >= min && valor <= max

/** Lê o que veio do disco ou da rede: campo torto some e fica o de fábrica. `undefined` = o pino não tem animação de lugar. */
export function lerLugar(valor: unknown): EscolhasDoLugar | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined
  const v = valor as Record<string, unknown>
  const lido: EscolhasDoLugar = {}
  if (ehLugar(v.animacao)) lido.animacao = v.animacao
  if (typeof v.linha === 'string' && v.linha.trim() !== '') lido.linha = v.linha.slice(0, LINHA_MAX)
  if (v.texto === true) lido.texto = true
  if (entre(v.forca, FORCA_MIN, FORCA_MAX)) lido.forca = v.forca
  if (typeof v.cor === 'string' && COR.test(v.cor)) lido.cor = v.cor
  if (ehLetreiro(v.letreiro)) lido.letreiro = v.letreiro
  if (entre(v.particulas, 0, PARTICULAS_MAX)) lido.particulas = v.particulas
  if (entre(v.volume, 0, 1)) lido.volume = v.volume
  if (ehCamera(v.camera)) lido.camera = v.camera
  if (v.volta === 'inteira' || v.volta === 'nada') lido.volta = v.volta
  return lido
}

const CAMPOS = ['animacao', 'linha', 'texto', 'forca', 'cor', 'letreiro', 'particulas', 'volume', 'camera', 'volta'] as const satisfies readonly (keyof EscolhasDoLugar)[]
export function mesmoLugar(a: EscolhasDoLugar | undefined, b: EscolhasDoLugar | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  return CAMPOS.every((campo) => a[campo] === b[campo])
}

/** As escolhas sem o que está escrito nelas: a linha é daquele lugar, não do jeito. */
export function semOEscrito({ linha: _linha, ...resto }: EscolhasDoLugar): EscolhasDoLugar {
  return resto
}

/** O cenário com escolhas novas. "Não toca" para quem já viu é o "só da primeira vez" de sempre: a versão antiga do programa obedece também. */
export function comEscolhas(cenario: CenarioDoPino, lugar: EscolhasDoLugar): CenarioDoPino {
  const limpo: EscolhasDoLugar = {}
  // Campo que voltou ao de fábrica sai do pino, em vez de ficar escrito como `undefined`.
  Object.assign(limpo, Object.fromEntries(CAMPOS.flatMap((campo) => (lugar[campo] === undefined ? [] : [[campo, lugar[campo]]]))))
  return { ...cenario, quando: lugar.volta === 'nada' ? 'primeira' : 'sempre', lugar: limpo }
}

export type ComoToca = 'inteira' | 'curta' | 'nada'
export function comoToca({ lugar }: Pick<CenarioDoPino, 'lugar'>, jaViu: boolean): ComoToca {
  if (!jaViu || lugar?.volta === 'inteira') return 'inteira'
  return lugar?.volta === 'nada' ? 'nada' : 'curta'
}

/** O que a tela sabe na hora de tocar: o nome do pino, o som da mesa e se quem olha já viu ou pediu menos movimento. */
export type HoraDeTocar = Pick<OpcoesDaCena, 'nome' | 'curta' | 'reduzirMovimento' | 'volume' | 'comTexto'>
export function opcoesDaCena({ duracaoS, som, lugar = {} }: Pick<CenarioDoPino, 'duracaoS' | 'som' | 'lugar'>, hora: HoraDeTocar): OpcoesDaCena {
  return {
    ...OPCOES_DE_FABRICA,
    ...hora,
    linha: lugar.linha ?? '',
    duracaoS: duracaoS ?? null,
    forca: lugar.forca ?? OPCOES_DE_FABRICA.forca,
    cor: lugar.cor ?? null,
    letreiro: lugar.letreiro ?? null,
    particulas: lugar.particulas ?? OPCOES_DE_FABRICA.particulas,
    camera: lugar.camera ?? OPCOES_DE_FABRICA.camera,
    volume: som ? hora.volume * (lugar.volume ?? 1) : 0,
  }
}
