import { useEffect, useRef } from 'react'
import { criarSomDoTrem, maquinaDoCarro, type SomDoTrem, type TremQueSeOuve, volumePelaDistancia } from '../../lib/sons/trem/somDoTrem'
import type { PortasAbertas } from '../../regras/ferrovia/estacao'
import type { PreferenciaDeSom } from '../../stores/somStore'
import type { MapData } from '../../types/map'
import type { ApitoNaPagina, AvisoDoTremNaPagina, TrensNaPagina } from '../conexao/tremNaConexao'

/**
 * O SOM DO TREM na tela da jogadora (28/12/2026): sem desenho. Ela ouve da ficha dela, e só os vagões que vê. Do apito do mestre em trem que
 * ela não vê chega só a força, em três degraus: nem de que lado, nem de quão longe. O aviso de quem está no trilho apita do lado de onde o
 * trem vem. Na TV da mesa os ouvidos são as fichas do grupo.
 */
const APITO_SEM_VER = { 1: 0.12, 2: 0.24, 3: 0.4 } as const

interface Props {
  readonly trens: TrensNaPagina | undefined
  readonly apito: ApitoNaPagina | undefined
  readonly aviso: AvisoDoTremNaPagina | undefined
  readonly map: MapData | undefined
  readonly minhasFichas: readonly string[]
  /** O volume fixo da TV; ausente = o que ela escolheu nesta página. */
  readonly volumeFixo?: PreferenciaDeSom
}

/** O vagão que mais importa ao ouvido dela: o mais perto que anda, ou o mais perto. */
function oQueElaOuve(trens: TrensNaPagina, map: MapData, minhas: readonly string[]): TremQueSeOuve | null {
  const [antes, agora] = trens.quadros().slice(-2)
  const ultimo = agora ?? antes
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const ouvidos = [...ultimo.vagoes].map(([n, vagao]) => {
    const la = agora === undefined ? undefined : antes.vagoes.get(n)
    const v = la === undefined || !vagao.andando ? 0 : Math.hypot(vagao.x - la.x, vagao.y - la.y) / Math.max(0.05, (ultimo.t - antes.t) / 1000)
    const cara = trens.cara(n)
    const longe = Math.min(...fichas.map((f) => Math.max(0, Math.hypot(f.x / map.grid - vagao.x, f.y / map.grid - vagao.y) - (cara?.comprimento ?? 0) / 2)))
    return { longe, v, forca: cara?.som ?? 0, maquina: maquinaDoCarro(cara?.tipo ?? 'diesel') }
  })
  const andando = ouvidos.filter((o) => o.v > 0)
  return (andando.length > 0 ? andando : ouvidos).sort((a, b) => a.longe - b.longe)[0] ?? null
}

/** As portas do vagão mais perto que mudaram entre `antes` e o quadro de agora; `null` = nenhuma. O vagão que apareceu agora não conta. */
function portasQueMudaram(trens: TrensNaPagina, antes: ReadonlyMap<number, PortasAbertas>, map: MapData, minhas: readonly string[]): { abrindo: boolean; volume: number } | null {
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const mudaram = [...(trens.quadros().at(-1)?.vagoes ?? [])].flatMap(([n, { x, y, portas }]) => {
    const eram = antes.get(n)
    if (eram === undefined || (eram === 0) === (portas === 0)) return []
    const cara = trens.cara(n)
    const longe = Math.min(...fichas.map((f) => Math.max(0, Math.hypot(f.x / map.grid - x, f.y / map.grid - y) - (cara?.comprimento ?? 0) / 2)))
    return [{ abrindo: portas !== 0, volume: volumePelaDistancia(longe) * ((cara?.som ?? 0) / 100) }]
  })
  return mudaram.sort((a, b) => b.volume - a.volume)[0] ?? null
}

export function SomDoTremDela({ trens, apito, aviso, map, minhasFichas, volumeFixo }: Props) {
  const som = useRef<SomDoTrem | null>(null)
  const agora = useRef({ trens, map, minhasFichas })
  agora.current = { trens, map, minhasFichas }
  useEffect(() => {
    const novo = criarSomDoTrem(volumeFixo)
    som.current = novo
    return () => {
      som.current = null
      novo.destruir()
    }
  }, [volumeFixo])
  useEffect(() => {
    if (trens === undefined) {
      som.current?.atualizar(null)
      return
    }
    const portasDeAgora = (): Map<number, PortasAbertas> => new Map([...(trens.quadros().at(-1)?.vagoes ?? [])].map(([n, v]) => [n, v.portas]))
    let portas = portasDeAgora()
    return trens.ouvir(() => {
      const { map: daVez, minhasFichas: minhas } = agora.current
      som.current?.atualizar(daVez === undefined ? null : oQueElaOuve(trens, daVez, minhas))
      const mudou = daVez === undefined ? null : portasQueMudaram(trens, portas, daVez, minhas)
      if (mudou !== null) som.current?.mexerNasPortas(mudou.abrindo, mudou.volume)
      portas = portasDeAgora()
    })
  }, [trens])
  // A vez do apito que já estava aqui ao abrir a tela: esse já soou.
  const soou = useRef(apito?.vez)
  useEffect(() => {
    if (apito === undefined || apito.vez === soou.current) return
    soou.current = apito.vez
    if ('forca' in apito) {
      som.current?.apitar(APITO_SEM_VER[apito.forca])
      return
    }
    const { trens: vistos, map: daVez, minhasFichas: minhas } = agora.current
    const vagao = vistos?.quadros().at(-1)?.vagoes.get(apito.n)
    if (vistos === undefined || vagao === undefined || daVez === undefined) return
    const longe = Math.min(...daVez.tokens.filter((t) => minhas.includes(t.id)).map((f) => Math.hypot(f.x / daVez.grid - vagao.x, f.y / daVez.grid - vagao.y)))
    som.current?.apitar(Math.max(APITO_SEM_VER[1], volumePelaDistancia(longe)) * ((vistos.cara(apito.n)?.apito ?? 0) / 100))
  }, [apito])
  const avisou = useRef(aviso?.vez)
  useEffect(() => {
    if (aviso === undefined || aviso.vez === avisou.current) return
    avisou.current = aviso.vez
    som.current?.apitar(aviso.apito / 100, aviso.lado)
  }, [aviso])
  return null
}
