/**
 * O QUE O BARCO MOSTRA (25/12/2026): da vista e dos passos do gesto sai a pilha de imagens, de trás para a frente. Puro: o
 * painel, o editor e a miniatura desenham o mesmo barco. Cada conserto e cada melhoria entra no lugar dela, parte por parte.
 */
import type { AvariaDoBarco, BarcoNaVista, MelhoriaDoBarco, ObraDoBarco } from '../tipos'
import { GESTO_DA_OBRA } from './barco'
import { partesDaCarga, partesPostas, velaIcada } from './carga'
import { andado, LEME_SOLTO, medidasDo, TOMBO_DO_MASTRO } from './geometria'
import type { MedidasDoBarco } from './medidas'

export type NomeDaCamada = keyof MedidasDoBarco['camadas']

export interface CamadaNoBarco {
  nome: NomeDaCamada
  /** O eixo do giro ou da ida, quando a camada se mexe com o gesto. */
  eixo?: 'mastro' | 'leme'
  giro?: number
  dx?: number
  dy?: number
  /** Quanto da camada já se vê, de 0 a 1, e de que lado ela nasce. */
  mostra?: { de: 'baixo' | 'esquerda'; quanto: number }
  /** O contorno leve do que vai nascer ali, enquanto se trabalha. */
  sombra?: true
  /** A parte da camada que a mão leva (o caixote, um remo): a conta dela e o recorte. */
  parte?: number
  janela?: string
  /** Presa na alça do gancho, esperando a mão. */
  alca?: { largura: number; topo: number }
  /** A lanterna antes de acender. */
  apagada?: true
}

const NASCE_DE: Readonly<Partial<Record<MelhoriaDoBarco, 'baixo' | 'esquerda'>>> = { reforco: 'esquerda' }
const CAMADA_DA_MELHORIA: Readonly<Record<MelhoriaDoBarco, NomeDaCamada>> = { reforco: 'reforco', velaMaior: 'vela-maior', remos: 'remos', porao: 'porao', cabine: 'cabine', canhao: 'canhao', lanterna: 'lanterna', figura: 'figura' }

/** Os materiais estão todos lá? O que não se lê ("?") ainda falta. */
export const comMaterial = (materiais: BarcoNaVista['obras'][number]['materiais']): boolean => materiais.every(({ quantidade, posto }) => quantidade !== null && posto >= quantidade)

export function camadasDoBarco(vista: Pick<BarcoNaVista, 'barco' | 'obras'>, passosDe: (obra: ObraDoBarco) => number): CamadaNoBarco[] {
  const obra = (id: ObraDoBarco) => vista.obras.find((o) => o.id === id)
  const quebrada = (id: AvariaDoBarco): boolean => obra(id) !== undefined && obra(id)?.por === undefined
  const consertada = (id: AvariaDoBarco): boolean => obra(id)?.por !== undefined
  const temMaterial = (id: ObraDoBarco): boolean => {
    const daLista = obra(id)
    return daLista !== undefined && comMaterial(daLista.materiais)
  }
  const pronto = (id: ObraDoBarco): number => andado(passosDe(id), GESTO_DA_OBRA[id].passos)

  const pilha: CamadaNoBarco[] = [{ nome: 'toco' }]
  const mastro = quebrada('mastro') ? { eixo: 'mastro' as const, giro: TOMBO_DO_MASTRO * (1 - pronto('mastro')) } : {}
  pilha.push({ nome: 'mastro', ...mastro }, { nome: quebrada('vela') ? 'vela-rasgada' : 'vela', ...mastro })
  if (consertada('vela')) pilha.push({ nome: 'pano', ...mastro })
  if (medidasDo(vista.barco).camadas.outros !== undefined) pilha.push({ nome: 'outros' })
  if (!quebrada('mastro')) pilha.push({ nome: 'cordame' })

  const melhoria = (id: MelhoriaDoBarco): void => {
    const daLista = obra(id)
    if (daLista === undefined) return
    const nome = CAMADA_DA_MELHORIA[id]
    const feita = daLista.por !== undefined
    if (!feita && !temMaterial(id)) return
    if (!feita) pilha.push({ nome, sombra: true })
    const partes = partesDaCarga(vista.barco, id)
    if (partes.length > 0) {
      // Uma chega de cada vez; as de depois ainda não estão no gancho. Pronta, as mesmas partes ficam onde estão.
      const passos = feita ? GESTO_DA_OBRA[id].passos : passosDe(id)
      const postas = partesPostas(id, passos)
      partes.slice(0, postas + 1).forEach(({ janela, espera, pendurada }, parte) => {
        const esperando = parte === postas
        pilha.push({ nome, parte, dx: esperando ? espera.dx : 0, dy: esperando ? espera.dy : 0, ...(janela === undefined ? {} : { janela }), ...(esperando && passos % 2 === 0 && pendurada !== undefined ? { alca: pendurada } : {}), ...(id === 'lanterna' && !feita ? { apagada: true as const } : {}) })
      })
      return
    }
    if (feita) {
      pilha.push({ nome })
      return
    }
    if (id === 'canhao') pilha.push({ nome, dx: -170 * (1 - pronto(id)), dy: -26 * (1 - pronto(id)) })
    else pilha.push({ nome, mostra: { de: NASCE_DE[id] ?? 'baixo', quanto: id === 'velaMaior' ? velaIcada(passosDe(id)) : passosDe(id) / GESTO_DA_OBRA[id].passos } })
  }
  melhoria('cabine')
  melhoria('porao')
  pilha.push({ nome: 'casco' })
  if (quebrada('casco')) pilha.push({ nome: 'buraco' })
  // As tábuas encostam assim que chegam, tortas; pregadas, ficam direitas.
  if (obra('casco') !== undefined && (consertada('casco') || temMaterial('casco'))) pilha.push({ nome: 'remendo', ...(quebrada('casco') && passosDe('casco') < 2 ? { giro: -2.4 } : {}) })
  if (quebrada('conves')) pilha.push({ nome: 'conves-quebrado' })
  if (obra('conves') !== undefined && (consertada('conves') || temMaterial('conves'))) pilha.push({ nome: 'conves-novo' })
  const falta = quebrada('leme') ? 1 - pronto('leme') : 0
  pilha.push({ nome: 'leme', ...(quebrada('leme') ? { eixo: 'leme' as const, giro: LEME_SOLTO.giro * falta, dx: LEME_SOLTO.dx * falta, dy: LEME_SOLTO.dy * falta } : {}) })
  if (!quebrada('leme')) pilha.push({ nome: 'ferragem' })
  pilha.push({ nome: quebrada('amarras') ? 'amarra-cortada' : consertada('amarras') ? 'amarra-nova' : 'amarra' })
  if (consertada('mastro')) pilha.push({ nome: 'tala' })
  for (const id of ['reforco', 'velaMaior', 'remos', 'canhao', 'figura', 'lanterna'] as const) melhoria(id)
  return pilha
}
