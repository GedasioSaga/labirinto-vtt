/**
 * OS EFEITOS DA MÁQUINA (29/12/2026, o céu steampunk): o giro, o vapor, a fumaça, a faísca, a fornalha e a luz de janela de uma peça, cada
 * um com a chave e a barra dele. O `luminoso` guarda uma chave só por peça, e a caldeira tem a fornalha E o vapor.
 *
 * `Prop.efeitos` guarda só o que o mestre mudou: desligado (ou ligado, no que nasce apagado), o valor da barra, o sentido do giro e a cor e o
 * vento da fumaça.
 * Ausente = como nasce, e o mapa antigo abre igual. Que versão tem que efeito, o nome dele na ficha e onde a luz fica: a tabela de `doEfeito/tabela.ts`. Quem mexe a peça e
 * acende a luz é `pixi/maquinas/`; a luz no escuro sai de `lib/luzDoFogo.ts`. Pura.
 */
import type { DirecaoDoVento } from '../../types/mapa/ambiente'
import type { CorDaFumaca, EfeitoDaPeca, EfeitosDaPeca, NomeDoEfeito, Prop } from '../../types/mapa/objetos'
import { DIRECOES_DO_VENTO } from '../ventoDaCena'
import { EFEITOS_DA_PECA, type DoEfeito, type EfeitosDaVersao } from './doEfeito/tabela'
import { FORCA_DAS_LUZES, forcaQueSeVe } from './luminosos'
import type { TipoMobilia } from './tipos'
import { versaoEmVigor } from './versoes'

/** A ordem deles na ficha. */
export const NOMES_DOS_EFEITOS: readonly NomeDoEfeito[] = ['giro', 'fornalha', 'vapor', 'fumaca', 'faisca', 'janela', 'fogo', 'bandeira', 'balanco', 'agua', 'nuvem', 'calor', 'tremor']

export interface FaixaDoEfeito {
  readonly minimo: number
  readonly maximo: number
  readonly padrao: number
}

/** A velocidade do giro vai de um quarto a três vezes a de fábrica. */
export const VELOCIDADE_DO_GIRO: FaixaDoEfeito = { minimo: 0.25, maximo: 3, padrao: 1 }
/** A força dos outros, na mesma régua das luzes. */
export const FORCA_DO_EFEITO: FaixaDoEfeito = { minimo: FORCA_DAS_LUZES.minima, maximo: FORCA_DAS_LUZES.maxima, padrao: FORCA_DAS_LUZES.padrao }

/** A água e a nuvem nascem inteiras: a barra só as deixa mais ralas. */
export const OPACIDADE_DO_EFEITO: FaixaDoEfeito = { minimo: FORCA_DAS_LUZES.minima, maximo: 1, padrao: 1 }

/** O calor não tem força: tem ALCANCE, em casas além da beira da peça, até onde ele derrete a neve (`regras/calor/derrete.ts`). */
export const ALCANCE_DO_CALOR: FaixaDoEfeito = { minimo: 2, maximo: 30, padrao: 5 }

export const CORES_DA_FUMACA: readonly CorDaFumaca[] = ['escura', 'cinza', 'branca']

/** Os dois efeitos que o vento leva. */
export const ehFumaca = (nome: NomeDoEfeito): nome is 'vapor' | 'fumaca' => nome === 'vapor' || nome === 'fumaca'

export const faixaDoEfeito = (nome: NomeDoEfeito): FaixaDoEfeito => (nome === 'giro' ? VELOCIDADE_DO_GIRO : nome === 'calor' ? ALCANCE_DO_CALOR : nome === 'agua' || nome === 'nuvem' ? OPACIDADE_DO_EFEITO : FORCA_DO_EFEITO)

type PecaComEfeito = Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'efeitos'>

/** O tipo tem efeito em alguma versão. */
export function temEfeitos(tipo: TipoMobilia | undefined): boolean {
  return tipo !== undefined && EFEITOS_DA_PECA[tipo] !== undefined
}

/** Os efeitos da versão em vigor; `null` = ela não tem nenhum (a quebrada, a parada). */
export function efeitosDaVersao(tipo: TipoMobilia | undefined, versao: string | undefined): EfeitosDaVersao | null {
  const emVigor = versaoEmVigor(tipo, versao)
  return tipo === undefined || emVigor === undefined ? null : (EFEITOS_DA_PECA[tipo]?.[emVigor] ?? null)
}

export interface EfeitoEmVigor {
  readonly nome: NomeDoEfeito
  readonly doEfeito: DoEfeito
  readonly ligado: boolean
  readonly valor: number
  /** Só o giro anda ao contrário. */
  readonly aoContrario: boolean
}

/** O que vale de um efeito agora; `null` = a versão em vigor não o tem. */
export function efeitoEmVigor(prop: PecaComEfeito, nome: NomeDoEfeito): EfeitoEmVigor | null {
  const doEfeito = efeitosDaVersao(prop.mobilia, prop.mobiliaVersao)?.[nome]
  if (doEfeito === undefined) return null
  const mudado = prop.efeitos?.[nome]
  return { nome, doEfeito, ligado: doEfeito.nasceDesligado === true ? mudado?.ligado === true : mudado?.desligado !== true, valor: mudado?.valor ?? doEfeito.forca ?? faixaDoEfeito(nome).padrao, aoContrario: nome === 'giro' && prop.efeitos?.giro?.aoContrario === true }
}

/** Os efeitos que a ficha mostra agora, na ordem dela. */
export function efeitosEmVigor(prop: PecaComEfeito): readonly EfeitoEmVigor[] {
  return NOMES_DOS_EFEITOS.map((nome) => efeitoEmVigor(prop, nome)).filter((e) => e !== null)
}

/** Quantas vezes a velocidade de fábrica a peça anda: negativa ao contrário, 0 desligada; `null` = a versão não gira. */
export function vezesDoGiro(prop: PecaComEfeito): number | null {
  const giro = efeitoEmVigor(prop, 'giro')
  if (giro === null) return null
  return giro.ligado ? giro.valor * (giro.aoContrario ? -1 : 1) : 0
}

/** A força do efeito como o olho a vê, em partes da de fábrica: 1 = como nasce, 0 = desligado ou a versão não o tem. */
export function parteDoEfeito(prop: PecaComEfeito, nome: Exclude<NomeDoEfeito, 'giro'>): number {
  const efeito = efeitoEmVigor(prop, nome)
  return efeito === null || !efeito.ligado ? 0 : forcaQueSeVe(efeito.valor) / faixaDoEfeito(nome).padrao
}

/** A cor que o mestre pôs na fumaça desta versão; `null` = a de fábrica (ou o gás, que só tem a dele). */
export function corMudadaDaFumaca(prop: PecaComEfeito, nome: 'vapor' | 'fumaca'): CorDaFumaca | null {
  const deFabrica = efeitosDaVersao(prop.mobilia, prop.mobiliaVersao)?.[nome]?.cor
  const mudada = prop.efeitos?.[nome]?.cor
  return deFabrica === undefined || mudada === undefined || mudada === deFabrica ? null : mudada
}

/** A peça é pintada apagada: a chave de um efeito que faz parte do desenho dela está desligada. */
export const desenhoApagado = (prop: PecaComEfeito): boolean => prop.efeitos !== undefined && efeitosEmVigor(prop).some(({ doEfeito, ligado }) => doEfeito.pintado === true && !ligado)

/** Os efeitos que podem clarear a sala. */
const QUE_CLAREIAM = ['fornalha', 'janela', 'faisca', 'fogo', 'agua'] as const

/**
 * Quanto a máquina ilumina agora, em partes da luz de fábrica: vale o mais forte dos efeitos que clareiam. `null` = a versão em vigor não
 * tem luz com chave, e a luz dela (se houver) é a de sempre.
 */
export function luzDosEfeitos(prop: PecaComEfeito): number | null {
  const daVersao = efeitosDaVersao(prop.mobilia, prop.mobiliaVersao)
  const clareiam = QUE_CLAREIAM.filter((nome) => daVersao?.[nome]?.ilumina === true)
  return clareiam.length === 0 ? null : Math.min(1, Math.max(...clareiam.map((nome) => parteDoEfeito(prop, nome))))
}

/** A força da luz desta peça é a barra de um efeito dela (a fornalha, os vidros, a faísca, a água que brilha). */
export const clareiaPeloEfeito = (tipo: TipoMobilia | undefined): boolean =>
  tipo !== undefined && Object.values(EFEITOS_DA_PECA[tipo] ?? {}).some((daVersao) => QUE_CLAREIAM.some((nome) => daVersao[nome]?.ilumina === true))

/** `fica`: alguma versão nasce com outra força, e a de sempre também é uma escolha. */
function lerValor(nome: NomeDoEfeito, valor: unknown, fica: boolean): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  const { minimo, maximo, padrao } = faixaDoEfeito(nome)
  const numero = Math.round(Math.min(maximo, Math.max(minimo, valor)) * 100) / 100
  return numero === padrao && !fica ? undefined : numero
}

/** A cor que é a de fábrica em toda versão não se grava; se alguma nasce com outra, ela também é uma escolha. */
function lerFumaca(valor: object, nasVersoes: readonly DoEfeito[]): Pick<EfeitoDaPeca, 'cor' | 'vento'> {
  const deFabrica = nasVersoes.flatMap(({ cor }) => cor ?? [])
  const pedida: CorDaFumaca | undefined = 'cor' in valor ? CORES_DA_FUMACA.find((c) => c === valor.cor) : undefined
  const vento: DirecaoDoVento | undefined = 'vento' in valor ? DIRECOES_DO_VENTO.find((d) => d === valor.vento) : undefined
  return { cor: deFabrica.length === 0 || deFabrica.every((c) => c === pedida) ? undefined : pedida, vento }
}

/** Um efeito lido do disco, da rede ou do painel; nada diferente de como nasce = `undefined`. */
function lerUm(nome: NomeDoEfeito, valor: unknown, nasVersoes: readonly DoEfeito[]): EfeitoDaPeca | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const numero = 'valor' in valor ? lerValor(nome, valor.valor, nasVersoes.some(({ forca }) => forca !== undefined)) : undefined
  const apagadoDeFabrica = nasVersoes.every(({ nasceDesligado }) => nasceDesligado === true)
  const pedido = 'desligado' in valor && typeof valor.desligado === 'boolean' ? valor.desligado : null
  const ligado = apagadoDeFabrica && (pedido === false || (pedido === null && 'ligado' in valor && valor.ligado === true))
  const desligado = !apagadoDeFabrica && pedido === true
  const aoContrario = nome === 'giro' && 'aoContrario' in valor && valor.aoContrario === true
  const { cor, vento } = ehFumaca(nome) ? lerFumaca(valor, nasVersoes) : {}
  if (numero === undefined && !desligado && !ligado && !aoContrario && cor === undefined && vento === undefined) return undefined
  return {
    ...(desligado ? { desligado } : {}), ...(ligado ? { ligado } : {}), ...(numero === undefined ? {} : { valor: numero }), ...(aoContrario ? { aoContrario } : {}),
    ...(cor === undefined ? {} : { cor }), ...(vento === undefined ? {} : { vento }),
  }
}

/** O efeito em cada versão deste tipo; vazio = em nenhuma. A escolha fica guardada enquanto a versão muda: a caldeira apagada acende de novo apagada. */
const doTipo = (tipo: TipoMobilia, nome: NomeDoEfeito): DoEfeito[] => Object.values(EFEITOS_DA_PECA[tipo] ?? {}).flatMap((daVersao) => daVersao[nome] ?? [])

/** O que vale do campo inteiro; o torto, o desconhecido e o igual ao de fábrica não se gravam. */
export function lerEfeitos(tipo: TipoMobilia | undefined, valor: unknown): EfeitosDaPeca | undefined {
  if (tipo === undefined || !temEfeitos(tipo) || typeof valor !== 'object' || valor === null) return undefined
  const bruto = new Map<string, unknown>(Object.entries(valor))
  const lidos: EfeitosDaPeca = {}
  for (const nome of NOMES_DOS_EFEITOS) {
    const nasVersoes = doTipo(tipo, nome)
    const um = nasVersoes.length === 0 ? undefined : lerUm(nome, bruto.get(nome), nasVersoes)
    if (um !== undefined) lidos[nome] = um
  }
  return Object.keys(lidos).length === 0 ? undefined : lidos
}

const mesmoEfeito = (a: EfeitoDaPeca | undefined, b: EfeitoDaPeca | undefined): boolean =>
  a?.desligado === b?.desligado && a?.ligado === b?.ligado && a?.valor === b?.valor && a?.aoContrario === b?.aoContrario && a?.cor === b?.cor && a?.vento === b?.vento && Object.keys(a ?? {}).length === Object.keys(b ?? {}).length

/** O objeto com o campo lido (ou sem ele). Nada a mudar: o mesmo objeto. */
export function comEfeitos(prop: Prop, valor: unknown): Prop {
  const efeitos = lerEfeitos(prop.mobilia, valor)
  if (efeitos === undefined) {
    if (!('efeitos' in prop)) return prop
    const { efeitos: _efeitos, ...sem } = prop
    return sem
  }
  const antes = prop.efeitos
  const igual = antes !== undefined && Object.keys(antes).length === Object.keys(efeitos).length && NOMES_DOS_EFEITOS.every((nome) => mesmoEfeito(antes[nome], efeitos[nome]))
  return igual ? prop : { ...prop, efeitos }
}

/** O que a ficha muda: de cada efeito, só o que mudou. `desligado: false` liga de novo; `vento: null` volta ao da cena. */
export type MudancaDosEfeitos = { readonly [K in NomeDoEfeito]?: { readonly desligado?: boolean; readonly valor?: number; readonly aoContrario?: boolean; readonly cor?: CorDaFumaca; readonly vento?: DirecaoDoVento | null } }

/** O campo depois do pedido da ficha: o resto do efeito e os outros efeitos ficam como estavam. */
export function efeitosComAMudanca(antes: EfeitosDaPeca | undefined, mudanca: MudancaDosEfeitos): Record<string, unknown> {
  const depois: Record<string, unknown> = { ...antes }
  for (const nome of NOMES_DOS_EFEITOS) if (mudanca[nome] !== undefined) depois[nome] = { ...antes?.[nome], ...mudanca[nome] }
  return depois
}
