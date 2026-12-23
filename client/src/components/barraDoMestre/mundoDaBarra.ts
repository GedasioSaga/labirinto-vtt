/**
 * O PROGRAMA COMO A BARRA O LÊ (22/12/2026, item 45): os sons, as cenas, os personagens e os mapas de agora, para
 * `lib/barraDoMestre/alvo.ts` dizer o nome e se o alvo ainda existe. E as listas do "Pôr aqui".
 */
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { alvoDaCasa, NOME_DA_PECA, type AlvoDaBarra, type MundoDaBarra } from '../../lib/barraDoMestre/alvo'
import type { GrupoDeOpcoes, OpcaoDaBarra } from '../../lib/barraDoMestre/opcoes'
import type { CasaDaBarra } from '../../lib/barraDoMestre/tipos'
import { mapObjectsOf, type MapObjectKind } from '../../lib/mapObjects'
import { parteDe } from '../../lib/sons/biblioteca'
import { acionaveisDaCena } from '../../regras/automacao/alavancasDoMapa'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBibliotecaDeSonsStore } from '../../stores/bibliotecaDeSonsStore'
import { personagensAtivos } from '../../stores/donoDasFichas'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'

type EstadoDaAventura = ReturnType<typeof useAdventureStore.getState>
type EstadoDosSons = ReturnType<typeof useBibliotecaDeSonsStore.getState>

function mundoCom(aventura: EstadoDaAventura, sons: EstadoDosSons, mapaAberto: MapData): MundoDaBarra {
  const lista = personagensAtivos(aventura)
  return {
    som: (id) => {
      const efeito = sons.biblioteca.efeitos.find((e) => e.id === id)
      // Sem pasta (a biblioteca não abriu neste computador) o som não sumiu: só não foi lido.
      if (efeito === undefined) return sons.carregando || sons.pasta === null ? undefined : null
      return { nome: efeito.nome, musica: parteDe(efeito) === 'musicas' }
    },
    cena: (id) => {
      const cena = aventura.adventure?.scenes.find((c) => c.id === id)
      return cena === undefined ? null : { nome: cena.name }
    },
    personagem: (id) => lista.find((p) => p.id === id) ?? null,
    mapa: (cenaId) => mapaDaCenaDaBarra(aventura, mapaAberto, cenaId),
  }
}

/** A cena aberta está no `mapStore`; as outras, na cache, se o arquivo delas abriu. */
function mapaDaCenaDaBarra(aventura: EstadoDaAventura, mapaAberto: MapData, cenaId: string): MapData | undefined {
  if (cenaId === aventura.activeSceneId) return mapaAberto
  const guardada = aventura.cache[cenaId]
  return guardada?.status === 'ok' ? guardada.map : undefined
}

export function mundoDeAgora(): MundoDaBarra {
  return mundoCom(useAdventureStore.getState(), useBibliotecaDeSonsStore.getState(), useMapStore.getState().map)
}

export interface AlvoNaTela extends AlvoDaBarra {
  musica: boolean
  /** O retrato do personagem ou da ficha; `null` = as iniciais. `undefined` = o tipo não tem retrato. */
  retrato: string | null | undefined
}

function alvoNaTela(casa: CasaDaBarra, mundo: MundoDaBarra, aventura: EstadoDaAventura): AlvoNaTela {
  const alvo = alvoDaCasa(casa, mundo)
  const { acao } = casa
  const musica = acao.tipo === 'som' && mundo.som(acao.somId)?.musica === true
  if (acao.tipo === 'personagem') return { ...alvo, musica, retrato: personagensAtivos(aventura).find((p) => p.id === acao.personagemId)?.retrato ?? null }
  if (acao.tipo === 'peca' && acao.peca === 'ficha') return { ...alvo, musica, retrato: mundo.mapa(acao.cenaId)?.tokens.find((t) => t.id === acao.id)?.imageData ?? null }
  return { ...alvo, musica, retrato: undefined }
}

/**
 * O alvo de cada casa, na ordem dada. O mapa da cena aberta troca a toda hora (a vida anda): os quatro campos vão num
 * vetor raso, comparado um a um, e a barra só refaz quando um nome, um motivo ou um retrato muda de verdade.
 */
export function useAlvosDasCasas(casas: readonly CasaDaBarra[]): AlvoNaTela[] {
  const aventura = useAdventureStore(useShallow((s) => ({ adventure: s.adventure, activeSceneId: s.activeSceneId, cache: s.cache, pasta: personagensAtivos(s) })))
  const sons = useBibliotecaDeSonsStore(useShallow((s) => ({ biblioteca: s.biblioteca, carregando: s.carregando, pasta: s.pasta })))
  const campos = useMapStore(
    useShallow((s) => {
      const agora = useAdventureStore.getState()
      const mundo = mundoCom(agora, useBibliotecaDeSonsStore.getState(), s.map)
      return casas.flatMap((casa) => {
        const { nome, motivo, musica, retrato } = alvoNaTela(casa, mundo, agora)
        return [nome, motivo, musica, retrato]
      })
    }),
  )
  return useMemo(() => {
    const agora = useAdventureStore.getState()
    const mundo = mundoDeAgora()
    return casas.map((casa) => alvoNaTela(casa, mundo, agora))
    // `campos`, `aventura` e `sons` são o que faz a conta mudar; o valor de agora sai das stores.
  }, [casas, campos, aventura, sons])
}

const PECA_DA_LINHA: Partial<Record<MapObjectKind, 'ficha' | 'objeto' | 'pino'>> = { token: 'ficha', prop: 'objeto', pin: 'pino' }

/** Tudo que cabe numa casa, em grupos: os sons, as cenas, os personagens e o que há na cena aberta. */
export function gruposDoPorAqui(cenaId: string): GrupoDeOpcoes[] {
  const { biblioteca } = useBibliotecaDeSonsStore.getState()
  const aventura = useAdventureStore.getState()
  const { map } = useMapStore.getState()
  const pastas = new Map(biblioteca.pastas.map((p) => [p.id, p.nome]))
  const cenas = aventura.adventure?.scenes ?? []
  const nomeDaCena = new Map(cenas.map((c) => [c.id, c.name]))
  const sons = biblioteca.efeitos.map((e): OpcaoDaBarra => ({ nome: e.nome, detalhe: (e.pastaId === null ? undefined : pastas.get(e.pastaId)) ?? (parteDe(e) === 'musicas' ? 'Música' : 'Efeito'), acao: { tipo: 'som', somId: e.id } }))
  const pecas = mapObjectsOf(map).flatMap((linha): OpcaoDaBarra[] => {
    const peca = PECA_DA_LINHA[linha.kind]
    return peca === undefined ? [] : [{ nome: linha.name, detalhe: NOME_DA_PECA[peca], acao: { tipo: 'peca', cenaId, peca, id: linha.id } }]
  })
  const alavancas = acionaveisDaCena(map).map(
    ({ acionavel, nome, automacao }): OpcaoDaBarra => ({ nome, detalhe: (automacao?.efeitos.length ?? 0) > 0 ? 'Aciona' : 'Sem ligação', acao: { tipo: 'automacao', cenaId, onde: acionavel.tipo, id: acionavel.id } }),
  )
  return [
    { titulo: 'Sons', opcoes: sons },
    { titulo: 'Cenas', opcoes: cenas.map((c): OpcaoDaBarra => ({ nome: c.name, detalhe: (c.parentId === undefined ? undefined : nomeDaCena.get(c.parentId)) ?? '', acao: { tipo: 'cena', cenaId: c.id } })) },
    { titulo: 'Personagens', opcoes: personagensAtivos(aventura).map((p): OpcaoDaBarra => ({ nome: p.nome, detalhe: p.tipo === 'jogador' ? 'Jogador' : 'NPC', acao: { tipo: 'personagem', personagemId: p.id } })) },
    { titulo: 'Alavancas desta cena', opcoes: alavancas },
    { titulo: 'Fichas, objetos e pinos desta cena', opcoes: pecas },
  ]
}
