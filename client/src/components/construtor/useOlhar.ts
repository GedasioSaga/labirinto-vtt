import { useEffect, useMemo, useRef } from 'react'
import { soOsQueExistem } from '../../regras/construtor/escolha'
import { olharDe, type Olhar } from '../../regras/construtor/olhar'
import { plantasDoLugar } from '../../regras/construtor/pegarDoLugar'
import type { Escolhido } from '../../regras/construtor/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { acordarOConstrutor, dadosDoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { useMaoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'

/** A cidade de agora, arrumada para ler; `null` enquanto o worker lê o mapa. */
export function useOlhar(): Olhar | null {
  const map = useMapStore((s) => s.map)
  // A leitura chega sem o mapa mudar: é a fila que avisa.
  useConstrutorStore((s) => s.abrindo)
  useConstrutorStore((s) => s.esperando)
  const dados = dadosDoConstrutor(map)
  return dados === null ? null : olharDe(dados, plantasDoLugar(map.cidade, map))
}

/** O que está escolhido e ainda existe: um Ctrl+Z pode ter levado parte. */
export function useEscolhidos(olhar: Olhar | null): readonly Escolhido[] {
  const itens = useConstrutorStore((s) => s.selecao.itens)
  return useMemo(() => (olhar === null ? itens : soOsQueExistem(olhar, itens)), [olhar, itens])
}

/** Lê a cidade ao abrir a ferramenta, e de novo quando outra parte do programa mexeu nela. Uma vez para cada mapa: se não der, não insiste. */
export function useCidadeAberta(): void {
  const map = useMapStore((s) => s.map)
  const parado = useConstrutorStore((s) => !s.abrindo && s.esperando.length === 0)
  const pedido = useRef<MapData | null>(null)
  useEffect(() => {
    if (!parado || pedido.current === map || dadosDoConstrutor(map) !== null) return
    pedido.current = map
    acordarOConstrutor(useAdventureStore.getState().adventure?.populacao?.cidades.flatMap((c) => c.zonas) ?? [])
  }, [map, parado])
  // Quem mandou refazer um quarteirão continua nele quando a conta volta.
  const voltarAo = useMaoDoConstrutor((s) => s.voltarAo)
  useEffect(() => {
    if (!parado || voltarAo === null) return
    useMaoDoConstrutor.setState({ voltarAo: null })
    useConstrutorStore.getState().escolherQuarteirao(voltarAo)
  }, [parado, voltarAo])
}
