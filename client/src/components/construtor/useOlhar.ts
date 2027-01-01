import { useEffect, useMemo, useRef } from 'react'
import { soOsQueExistem } from '../../regras/construtor/escolha'
import type { ContaDaGente } from '../../regras/construtor/genteDoMapa'
import { olharDe, type Olhar } from '../../regras/construtor/olhar'
import { plantasDoLugar } from '../../regras/construtor/pegarDoLugar'
import type { Escolhido } from '../../regras/construtor/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { daSetaNoConstrutor } from '../../stores/construtor/abrirNoConstrutor'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { acordarOConstrutor, dadosDoConstrutor, genteDoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { useMaoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { Cidade as CidadeDaPopulacao } from '../../types/populacao'

/** A cidade de agora, arrumada para ler; `null` enquanto o worker lê o mapa. */
export function useOlhar(): Olhar | null {
  const map = useMapStore((s) => s.map)
  // A leitura chega sem o mapa mudar: é a fila que avisa.
  useConstrutorStore((s) => s.abrindo)
  useConstrutorStore((s) => s.esperando)
  const dados = dadosDoConstrutor(map)
  return dados === null ? null : olharDe(dados, plantasDoLugar(map.cidade, map))
}

/** O placar da cidade: quem mora, quem trabalha e o que falta; `null` enquanto o worker conta. */
export function useConta(): ContaDaGente | null {
  const map = useMapStore((s) => s.map)
  useConstrutorStore((s) => s.abrindo)
  useConstrutorStore((s) => s.esperando)
  return genteDoConstrutor(map)
}

const NENHUMA_CIDADE: readonly CidadeDaPopulacao[] = []
/** As cidades da População da aventura aberta. */
export const useCidadesDaPopulacao = (): readonly CidadeDaPopulacao[] => useAdventureStore((s) => s.adventure?.populacao?.cidades ?? NENHUMA_CIDADE)

/** O que está escolhido e ainda existe: um Ctrl+Z pode ter levado parte. */
export function useEscolhidos(olhar: Olhar | null): readonly Escolhido[] {
  const itens = useConstrutorStore((s) => s.selecao.itens)
  return useMemo(() => (olhar === null ? itens : soOsQueExistem(olhar, itens)), [olhar, itens])
}

/** Lê a cidade ao abrir a ferramenta, e de novo quando outra parte do programa mexeu nela. Uma vez para cada mapa: se não der, não insiste. */
export function useCidadeAberta(): void {
  const map = useMapStore((s) => s.map)
  const parado = useConstrutorStore((s) => !s.abrindo && s.esperando.length === 0)
  const cidades = useCidadesDaPopulacao()
  const pedido = useRef<{ readonly map: MapData; readonly cidades: readonly CidadeDaPopulacao[] } | null>(null)
  useEffect(() => {
    const mesmas = pedido.current?.cidades === cidades
    if (!parado || (mesmas && (pedido.current?.map === map || dadosDoConstrutor(map) !== null))) return
    pedido.current = { map, cidades }
    acordarOConstrutor()
  }, [map, cidades, parado])
  // Quem mandou refazer um quarteirão continua nele quando a conta volta.
  const voltarAo = useMaoDoConstrutor((s) => s.voltarAo)
  useEffect(() => {
    if (!parado || voltarAo === null) return
    useMaoDoConstrutor.setState({ voltarAo: null })
    useConstrutorStore.getState().escolherQuarteirao(voltarAo)
  }, [parado, voltarAo])
  // E quem mexeu na costa continua com a terra na mão.
  const voltarATerra = useMaoDoConstrutor((s) => s.voltarATerra)
  useEffect(() => {
    const dados = dadosDoConstrutor(map)
    if (!parado || voltarATerra === null || dados === null) return
    useMaoDoConstrutor.setState({ voltarATerra: null })
    const terra = olharDe(dados, plantasDoLugar(map.cidade, map)).terraPertoDe(voltarATerra)
    if (terra !== null) useConstrutorStore.getState().escolher([{ tabela: 'aguas', id: terra }])
  }, [map, parado, voltarATerra])
  // E o que a Seta mandou abrir fica escolhido assim que a cidade é lida.
  const daSeta = useMaoDoConstrutor((s) => s.daSeta)
  useEffect(() => {
    if (!parado || daSeta === null || dadosDoConstrutor(map) === null) return
    useMaoDoConstrutor.setState({ daSeta: null })
    const item = daSetaNoConstrutor(map, daSeta)
    if (item !== null) useConstrutorStore.getState().escolher([item])
  }, [map, parado, daSeta])
}
