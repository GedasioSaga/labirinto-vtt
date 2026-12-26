/**
 * OBJETO QUE BRILHA E FAZ SOM (0.6.41, `docs/planos/imersao/C1-ATMOSFERA.md`; pedido do dono: "Objetos que fazem isso
 * que emitem som e pulsam em vermelho"). Mora aqui a leitura tolerante dos dois campos (`Prop.brilho` e `Prop.som`), o
 * modelo "Alarme" e o que o jogador recebe. Puro: sem DOM, sem store, sem Pixi.
 *
 * O BRILHO não vira luz gravada: nasce na leitura, como o item que ilumina (`luzesDosItens`, `lib/luzDoItem.ts`), e por
 * isso obedece ao recorte das luzes. O SOM vai no próprio objeto: quem não recebe o objeto não ouve nada.
 */

import type { BrilhoDoObjeto, Prop, SomDoObjeto } from '../types/map'
import { ehMobiliaDeDestrocos } from './conteudoDoObjeto'
import { ehRefDeAudio } from './midia'
import { ehLuminoso } from './mobilia/luminosos'
import { versaoSemLuz } from './mobilia/versoes'
import { lerRitmoDaLuz } from './ritmoDaLuz'
import { PREFIXO_DO_SOM_PRONTO, ehSomPronto } from './sons/sonsDosObjetos/listaDosProntos'
import { videoDaFonte } from './sons/youtube/refDoYoutube'

export const ALCANCE_DO_BRILHO = { min: 0.5, max: 20 } as const
export const FORCA_DO_BRILHO = { min: 0.1, max: 1 } as const
/** Quanto o objeto toma a cor do brilho no pico. */
export const TINGE_DO_OBJETO = { min: 0.1, max: 1 } as const
export const ALCANCE_DO_SOM = { min: 1, max: 40 } as const
/** O intervalo do "de vez em quando", em segundos. */
export const INTERVALO_DO_SOM = { min: 1, max: 600 } as const
/** Arquivo maior que isto não entra num objeto: ele fica inteiro na memória de cada tela, aberto. */
export const SOM_DO_OBJETO_MAX_BYTES = 3 * 1024 * 1024
const NOME_MAX = 40

/**
 * O que cada chave liga na primeira vez: o alarme que o dono pediu, que pulsa em vermelho também de dia. No vale o
 * brilho apaga de todo (mínimo 0) e no pico o próprio objeto fica vermelho (`tinge`): de dia, o halo sozinho era só um
 * rosado no chão (conselho de 14/12).
 */
export const BRILHO_PADRAO: BrilhoDoObjeto = { cor: '#ff3b30', alcance: 4, forca: 1, ritmo: { tipo: 'pulsa', minimo: 0 }, tinge: 0.8 }
export const SOM_PADRAO: SomDoObjeto = { fonte: `${PREFIXO_DO_SOM_PRONTO}alarme`, volume: 0.7, alcance: 10 }

const FORMA_DA_COR = /^#[0-9a-f]{6}$/i

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function preso(valor: unknown, { min, max }: { min: number; max: number }): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : null
}

/** O brilho lido do arquivo ou do painel; forma torta volta ausente (o objeto só deixa de brilhar). */
export function lerBrilhoDoObjeto(valor: unknown): BrilhoDoObjeto | undefined {
  if (!isRecord(valor) || typeof valor.cor !== 'string' || !FORMA_DA_COR.test(valor.cor)) return undefined
  const alcance = preso(valor.alcance, ALCANCE_DO_BRILHO)
  const forca = preso(valor.forca, FORCA_DO_BRILHO)
  if (alcance === null || forca === null) return undefined
  const ritmo = lerRitmoDaLuz(valor.ritmo)
  const tinge = preso(valor.tinge, TINGE_DO_OBJETO)
  return {
    cor: valor.cor.toLowerCase(),
    alcance,
    forca,
    ...(ritmo === undefined ? {} : { ritmo }),
    ...(tinge === null ? {} : { tinge }),
    ...(valor.desligado === true ? { desligado: true as const } : {}),
  }
}

/** A fonte é um som pronto do programa, um arquivo guardado na biblioteca de sons ou um vídeo do YouTube dela. */
export function ehFonteDeSom(valor: unknown): valor is string {
  return ehSomPronto(valor) || ehDaBiblioteca(valor)
}

/** Só o som da biblioteca do mestre tem nome próprio. */
function ehDaBiblioteca(valor: unknown): boolean {
  return ehRefDeAudio(valor) || videoDaFonte(valor) !== null
}

function lerCorte(valor: unknown): SomDoObjeto['corte'] {
  if (!isRecord(valor)) return undefined
  const { inicioS, fimS } = valor
  if (typeof inicioS !== 'number' || !Number.isFinite(inicioS) || inicioS < 0) return undefined
  if (fimS === undefined) return inicioS === 0 ? undefined : { inicioS }
  return typeof fimS === 'number' && Number.isFinite(fimS) && fimS > inicioS ? { inicioS, fimS } : undefined
}

function lerACada(valor: unknown): SomDoObjeto['aCada'] {
  if (!isRecord(valor)) return undefined
  const de = preso(valor.min, INTERVALO_DO_SOM)
  const ate = preso(valor.max, INTERVALO_DO_SOM)
  return de === null || ate === null ? undefined : { min: Math.min(de, ate), max: Math.max(de, ate) }
}

/** O som lido do arquivo, da rede ou do painel; fonte desconhecida ou número torto volta ausente (o objeto só cala). */
export function lerSomDoObjeto(valor: unknown): SomDoObjeto | undefined {
  if (!isRecord(valor) || !ehFonteDeSom(valor.fonte)) return undefined
  const volume = preso(valor.volume, { min: 0, max: 1 })
  const alcance = preso(valor.alcance, ALCANCE_DO_SOM)
  if (volume === null || alcance === null) return undefined
  const som: SomDoObjeto = { fonte: valor.fonte, volume, alcance }
  const aCada = lerACada(valor.aCada)
  if (aCada !== undefined) som.aCada = aCada
  const corte = lerCorte(valor.corte)
  if (corte !== undefined) som.corte = corte
  if (typeof valor.nome === 'string' && valor.nome.trim() !== '' && ehDaBiblioteca(valor.fonte)) som.nome = valor.nome.trim().slice(0, NOME_MAX)
  if (valor.desligado === true) som.desligado = true
  return som
}

/** Troca os dois campos de um objeto; `undefined` tira o campo. */
function comCampos(prop: Prop, brilho: BrilhoDoObjeto | undefined, som: SomDoObjeto | undefined): Prop {
  const { brilho: _brilho, som: _som, ...resto } = prop
  return { ...resto, ...(brilho === undefined ? {} : { brilho }), ...(som === undefined ? {} : { som }) }
}

/** Leitura do disco: só o que vale fica. Sem nenhum dos dois campos, o mesmo objeto. */
export function lerBrilhoESom(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'brilho') && !Object.hasOwn(prop, 'som')) return prop
  return comCampos(prop, lerBrilhoDoObjeto(prop.brilho), lerSomDoObjeto(prop.som))
}

/**
 * O brilho aceso agora, ou nada: sem brilho, desligado, objeto escondido no editor ou quebrado (virou destroço). O letreiro
 * de néon apagado também não ilumina: a luz dele é a das lâmpadas (`mobilia/luminosos.ts`).
 */
export function brilhoAceso(prop: Pick<Prop, 'brilho' | 'hidden' | 'mobilia' | 'mobiliaVersao'>): BrilhoDoObjeto | undefined {
  if (ehLuminoso(prop.mobilia) && versaoSemLuz(prop.mobilia, prop.mobiliaVersao)) return undefined
  return prop.brilho === undefined || prop.brilho.desligado === true || prop.hidden === true || ehMobiliaDeDestrocos(prop.mobilia) ? undefined : prop.brilho
}

/** O som tocando agora, ou nada: o objeto quebrado cala, como o escondido. */
export function somLigado(prop: Pick<Prop, 'som' | 'hidden' | 'mobilia'>): SomDoObjeto | undefined {
  return prop.som === undefined || prop.som.desligado === true || prop.hidden === true || ehMobiliaDeDestrocos(prop.mobilia) ? undefined : prop.som
}

/**
 * O som que vai ao jogador JUNTO do objeto que ele já recebe: de onde tocar, quanto e até onde. O nome do arquivo e o
 * som desligado ficam com o mestre.
 */
export function somParaJogador(prop: Pick<Prop, 'som' | 'hidden' | 'mobilia'>): SomDoObjeto | undefined {
  const som = lerSomDoObjeto(somLigado(prop))
  if (som === undefined) return undefined
  const { nome: _nome, ...semNome } = som
  return semNome
}

type ComObjetos = { props: readonly Prop[] }

function noObjeto<M extends ComObjetos>(map: M, id: string, mudar: (prop: Prop) => Prop): M {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined) return map
  const depois = mudar(antes)
  return JSON.stringify(depois) === JSON.stringify(antes) ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
}

export function comBrilhoNoMapa<M extends ComObjetos>(map: M, id: string, brilho: BrilhoDoObjeto | undefined): M {
  return noObjeto(map, id, (prop) => comCampos(prop, lerBrilhoDoObjeto(brilho), prop.som))
}

export function comSomNoMapa<M extends ComObjetos>(map: M, id: string, som: SomDoObjeto | undefined): M {
  return noObjeto(map, id, (prop) => comCampos(prop, prop.brilho, lerSomDoObjeto(som)))
}

/** O modelo "Alarme": brilha e soa em vermelho, os dois no mesmo compasso, num clique. */
export function comAlarmeNoMapa<M extends ComObjetos>(map: M, id: string): M {
  return noObjeto(map, id, (prop) => comCampos(prop, BRILHO_PADRAO, SOM_PADRAO))
}
