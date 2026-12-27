/**
 * "FALO COM AQUELE ALI" (rotina de NPC, R1.2): o mestre arma no painel da gente e clica num figurante do mapa. O
 * figurante mais perto do clique (até 2 casas) vira ficha no mesmo lugar, na cor da roupa dele, com nome e o dia de
 * Morador (`lib/vida/gente/virarFicha.ts`, um passo do Ctrl+Z) e sai da multidão. O desfazer tira a ficha; o
 * figurante não volta (outro nasce fora da vista).
 *
 * O MORADOR COM MEMÓRIA (População, fatia 3, 27/12/2026): quem mora numa casa também vira ficha (`moradorViraFicha.ts`), e os dois saem do
 * censo: nome, ofício, casa e o que lembram do grupo (`PessoaDaFicha.tsx`). A consulta é um passo do desfazer da população, a ficha é um do mapa.
 */
import { lerAparencia } from '../../lib/vida/gente/aparencia'
import { figuranteMaisPerto } from '../../lib/vida/gente/aVista'
import { desenhoDasAreas } from '../../lib/vida/gente/lugar'
import { nomeDoFigurante } from '../../lib/vida/gente/virarFicha'
import { aparenciaDoFigurante } from '../../lib/nevoa/genteParaJogador'
import { corDaRoupa } from '../../pixi/gente/desenhoDoBoneco'
import { zonasDaCampanha } from '../../regras/populacao/efetivo'
import { useAdventureStore } from '../../stores/adventureStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { cenaAbertaDaVida, useVidaStore } from '../../stores/vidaStore'
import { selectionOfItem } from '../../lib/selectionModel'
import type { Figurante } from '../../lib/vida/tipos'
import { chaveDoMorador, temMoradores } from '../../regras/moradia/quemMoraOnde'
import { moradorDaVaga, type PessoaDoCenso } from '../../regras/populacao/censo'
import { MORADOR_COM_MEMORIA } from '../../regras/populacao/chaveDaMemoria'
import { censoDasCasas, SEMENTE_SEM_CIDADE } from '../../regras/populacao/quemE'
import type { MapData } from '../../types/map'
import type { CensoDaFicha } from '../../types/populacao'
import { CENSO_CHEIO, NINGUEM_ALI as NINGUEM_DE_NENHUM_JEITO, virouPessoa } from '../populacao/pessoa/rotulosDaPessoa'
import { NINGUEM_ALI_SO_MORADOR } from '../populacao/rotulosDaMoradia'
import { NINGUEM_ALI, viraramFicha } from './rotulosDaGente'

/** Até onde o clique alcança um figurante, em casas: o boneco na tela desliza uns 400 ms atrás de onde ele já está. */
const ALCANCE_DO_CLIQUE_CASAS = 2
export const DONO_DO_FALO = 'gente:falo'

/** O id da ficha nova: o mesmo molde das fichas do mapa (`token_` + tempo + sorte). */
function idDaFichaNova(): string {
  return `token_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** Quem ele é no censo, já consultado: a zona da área dele, ou a das casas da cena. `null` = o censo não guarda mais ninguém. */
function pessoaDoFigurante(map: MapData, f: Figurante): { pessoa: PessoaDoCenso; censo: CensoDaFicha } | null {
  // O mapa solto vira aventura na consulta, e a cena dele nasce com o id do mapa (`aventuraDoMapaSolto`).
  const sceneId = useAdventureStore.getState().activeSceneId ?? map.id
  const populacao = useAdventureStore.getState().adventure?.populacao
  const casas = censoDasCasas(map, sceneId, populacao)
  const idDaZona = (map.gente ?? []).find((a) => a.id === f.area)?.zona
  const daZona = f.morador !== undefined || idDaZona === undefined ? undefined : populacao?.cidades.find((c) => c.zonas.some((z) => z.id === idDaZona))
  const cidade = daZona ?? casas.cidade
  const zona = daZona?.zonas.find((z) => z.id === idDaZona && z.moradores > 0) ?? casas.zona
  let n = f.morador === undefined ? moradorDaVaga(cidade?.semente ?? SEMENTE_SEM_CIDADE, zona, f.area, f.id) : (casas.numeros.get(chaveDoMorador(f.morador)) ?? 0)
  // A gente de fundo não toma o número de quem já é ficha nem o de quem mora numa casa.
  if (f.morador === undefined) {
    const usados = new Set([...map.tokens.flatMap((t) => (t.censo?.zona === zona.id ? [t.censo.n] : [])), ...(zona.id === casas.zona.id ? casas.numeros.values() : [])])
    for (let k = 0; k < zona.moradores && usados.has(n); k += 1) n = (n + 1) % zona.moradores
  }
  const r = useAdventureStore.getState().consultarNaCena({ cidadeId: cidade?.id ?? null, nova: { id: `cid_${crypto.randomUUID()}`, nome: map.name.trim() || 'Vila' }, zona, n, sceneId })
  return r.ok ? { pessoa: r.pessoa, censo: { semente: r.semente, zona: r.endereco.zona, n: r.endereco.n } } : null
}

/** A ficha nasce de quem está mais perto do ponto. Devolve o aviso para o mestre, ou `null` se não havia ninguém ali. */
export function faloComQuemEsta(ponto: { x: number; y: number }): string | null {
  const map = useMapStore.getState().map
  // Lida antes da consulta: o mapa solto que vira aventura muda a chave da cena, e a multidão ainda está na de antes.
  const cenaDaGente = cenaAbertaDaVida()
  const quem = figuranteMaisPerto(useVidaStore.getState().gente.get(cenaDaGente) ?? [], ponto, ALCANCE_DO_CLIQUE_CASAS * map.grid)
  if (quem === null) return null
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  const { cara, lugar, padrao } = lerAparencia(aparenciaDoFigurante(quem.id, desenhoDasAreas(map, zonas).get(quem.area)))
  const cor = corDaRoupa(lugar, cara, padrao)
  const achada = pessoaDoFigurante(map, quem)
  if (achada === null) return CENSO_CHEIO
  const { pessoa, censo } = achada
  const { morador } = quem
  const tokenId = idDaFichaNova()
  const loja = useMapStore.getState()
  const nasceu = morador === undefined
    ? loja.faloComAqueleAli({ figurante: quem, tokenId, cor, pessoa: { nome: pessoa.nome, censo } })
    : loja.faloComOMorador({ morador, ponto: { x: quem.x, y: quem.y, piso: morador.piso }, tokenId, cor, nome: pessoa.nome, censo })
  if (!nasceu) return null
  useVidaStore.getState().tirarFigurante(quem.id, cenaDaGente)
  // Selecionada: o painel já mostra quem ela é e o que lembra.
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'token', id: tokenId }))
  return virouPessoa(pessoa.nome, pessoa.oficio)
}

/** A ficha nasce do figurante mais perto do ponto. Devolve o nome dela, ou `null` se não havia ninguém ali. */
export function faloComOFiguranteEm(ponto: { x: number; y: number }): string | null {
  const map = useMapStore.getState().map
  const sceneId = cenaAbertaDaVida()
  // Sem o morador com memória, quem mora numa casa não vira ficha: tem cama e hora próprias (`regras/moradia/`).
  const figurantes = (useVidaStore.getState().gente.get(sceneId) ?? []).filter((f) => f.morador === undefined)
  const figurante = figuranteMaisPerto(figurantes, ponto, ALCANCE_DO_CLIQUE_CASAS * map.grid)
  if (figurante === null) return null
  // Com as zonas da campanha: a ficha nasce na cor da roupa que o mestre vê, a do padrão da zona (Cidade viva, B4 e
  // parte 6, fatia e).
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  const { cara, lugar, padrao } = lerAparencia(aparenciaDoFigurante(figurante.id, desenhoDasAreas(map, zonas).get(figurante.area)))
  const cor = corDaRoupa(lugar, cara, padrao)
  const nome = nomeDoFigurante(map)
  if (!useMapStore.getState().faloComAqueleAli({ figurante, tokenId: idDaFichaNova(), cor })) return null
  useVidaStore.getState().tirarFigurante(figurante.id, sceneId)
  return nome
}

/** Arma o clique no mapa; o clique faz a ficha e desarma (se errou, avisa e continua armado). */
export function armarOFalo(): void {
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DO_FALO,
    aoEscolher: (ponto) => {
      if (MORADOR_COM_MEMORIA) {
        const aviso = faloComQuemEsta(ponto)
        if (aviso !== null) useEscolhaNoMapaStore.getState().desarmar()
        useToastStore.getState().push('info', aviso ?? NINGUEM_DE_NENHUM_JEITO)
        return
      }
      const nome = faloComOFiguranteEm(ponto)
      if (nome === null) {
        useToastStore.getState().push('info', temMoradores(useMapStore.getState().map) ? NINGUEM_ALI_SO_MORADOR : NINGUEM_ALI)
        return
      }
      useEscolhaNoMapaStore.getState().desarmar()
      useToastStore.getState().push('info', viraramFicha(nome))
    },
  })
}
