/**
 * "FALO COM AQUELE ALI" (rotina de NPC, R1.2): o mestre arma no painel da gente e clica num figurante do mapa. O
 * figurante mais perto do clique (até 2 casas) vira ficha no mesmo lugar, na cor da roupa dele, com nome e o dia de
 * Morador (`lib/vida/gente/virarFicha.ts`, um passo do Ctrl+Z) e sai da multidão. O desfazer tira a ficha; o
 * figurante não volta (outro nasce fora da vista).
 *
 * O MORADOR COM MEMÓRIA (População, fatia 3, 27/12/2026): quem mora numa casa também vira ficha (`moradorViraFicha.ts`), e os dois saem do
 * censo: nome, ofício, casa e o que lembram do grupo (`PessoaDaFicha.tsx`). A consulta é um passo do desfazer da população, a ficha é um do mapa.
 * Quem JÁ é ficha não vira outra: o clique nela marca que falaram de novo nesta sessão. Só vale quem está no piso aberto.
 */
import { lerAparencia } from '../../lib/vida/gente/aparencia'
import { pisoDe } from '../../lib/pisoDaEntidade'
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
import { lembrancas, moradorDaVaga, type PessoaDoCenso } from '../../regras/populacao/censo'
import { MORADOR_COM_MEMORIA } from '../../regras/populacao/chaveDaMemoria'
import { OFICIO_NA_LOJA } from '../../regras/populacao/consultaDoMorador'
import { oficioNaTela } from '../../regras/populacao/oficioNoGenero'
import { censoDasCasas, cidadeDaPessoa, sementeSemCidade } from '../../regras/populacao/quemE'
import type { MapData } from '../../types/map'
import type { CensoDaFicha } from '../../types/populacao'
import { CENSO_CHEIO, NINGUEM_ALI as NINGUEM_DE_NENHUM_JEITO, reencontrou, virouPessoa } from '../populacao/pessoa/rotulosDaPessoa'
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
  let n = f.morador === undefined ? moradorDaVaga(cidade?.semente ?? sementeSemCidade(casas.epoca), zona, f.area, f.id) : (casas.numeros.get(chaveDoMorador(f.morador)) ?? 0)
  // A gente de fundo não toma o número de quem já é ficha nem o de quem mora numa casa.
  if (f.morador === undefined) {
    const usados = new Set([...map.tokens.flatMap((t) => (t.censo?.zona === zona.id ? [t.censo.n] : [])), ...(zona.id === casas.zona.id ? casas.numeros.values() : [])])
    for (let k = 0; k < zona.moradores && usados.has(n); k += 1) n = (n + 1) % zona.moradores
  }
  const papel = f.morador?.naLoja?.papel ?? 'fila'
  const r = useAdventureStore.getState().consultarNaCena({
    cidadeId: cidade?.id ?? null,
    nova: { id: `cid_${crypto.randomUUID()}`, nome: map.name.trim() || 'Vila' },
    epoca: casas.epoca,
    zona,
    n,
    sceneId,
    ...(papel === 'fila' ? {} : { oficio: OFICIO_NA_LOJA[papel] }),
  })
  return r.ok ? { pessoa: r.pessoa, censo: { semente: r.semente, zona: r.endereco.zona, n: r.endereco.n } } : null
}

/** Quem está no piso aberto: o morador no andar em que ele anda, a gente de fundo no da sala ou da rua dela. */
function doPisoAberto(map: MapData, gente: readonly Figurante[], piso: number): Figurante[] {
  const areas = new Map((map.gente ?? []).map((a) => [a.id, a]))
  return gente.filter((f) => {
    if (f.morador !== undefined) return f.morador.piso === piso
    const area = areas.get(f.area)
    const lugar = area?.mancha ?? map.regions.find((r) => r.id === area?.sala)
    return lugar === undefined || pisoDe(lugar) === piso
  })
}

interface QuemJaEFicha {
  readonly tokenId: string
  readonly censo: CensoDaFicha
  readonly cidadeId: string
  readonly longe: number
}

/** A ficha com pessoa do censo mais perto do ponto. A de uma cidade que saiu da campanha não conta: ninguém guarda o que ela lembra. */
function fichaMaisPerto(map: MapData, ponto: { x: number; y: number }, piso: number): QuemJaEFicha | null {
  const populacao = useAdventureStore.getState().adventure?.populacao
  let melhor: QuemJaEFicha | null = null
  for (const token of map.tokens) {
    const { id, censo } = token
    const longe = Math.hypot(token.x - ponto.x, token.y - ponto.y)
    if (censo === undefined || pisoDe(token) !== piso || longe > (melhor?.longe ?? ALCANCE_DO_CLIQUE_CASAS * map.grid)) continue
    const onde = cidadeDaPessoa(populacao, censo)
    if (onde !== null && censo.n < onde.zona.moradores) melhor = { tokenId: id, censo, cidadeId: onde.cidade.id, longe }
  }
  return melhor
}

/** O grupo fala de novo com quem já é ficha: a conversa conta nesta sessão e o cartão dela abre. */
function falarDeNovo(map: MapData, { tokenId, censo, cidadeId }: QuemJaEFicha): string {
  const endereco = { zona: censo.zona, n: censo.n }
  const cuidaDaLoja = map.moradia?.lojas?.some((l) => l.ficha === tokenId) === true
  const r = useAdventureStore.getState().consultarPessoa(cidadeId, endereco, cuidaDaLoja ? OFICIO_NA_LOJA.atende : undefined)
  if (r === null || !r.ok) return CENSO_CHEIO
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'token', id: tokenId }))
  return reencontrou(r.pessoa.nome, lembrancas(r.cidade, endereco, useAdventureStore.getState().adventure?.populacao?.sessao ?? 1).length > 0)
}

/** A ficha nasce de quem está mais perto do ponto; quem já é ficha fala de novo. Devolve o aviso para o mestre, ou `null` se não havia ninguém ali. */
export function faloComQuemEsta(ponto: { x: number; y: number }): string | null {
  const { map, pisoAtivo } = useMapStore.getState()
  // Lida antes da consulta: o mapa solto que vira aventura muda a chave da cena, e a multidão ainda está na de antes.
  const cenaDaGente = cenaAbertaDaVida()
  const quem = figuranteMaisPerto(doPisoAberto(map, useVidaStore.getState().gente.get(cenaDaGente) ?? [], pisoAtivo), ponto, ALCANCE_DO_CLIQUE_CASAS * map.grid)
  const jaEFicha = fichaMaisPerto(map, ponto, pisoAtivo)
  if (jaEFicha !== null && (quem === null || jaEFicha.longe <= Math.hypot(quem.x - ponto.x, quem.y - ponto.y))) return falarDeNovo(map, jaEFicha)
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
    : loja.faloComOMorador({ morador, ponto: { x: quem.x, y: quem.y, piso: morador.piso, ...(quem.ponte?.nela === true ? { naPonte: quem.ponte.id } : {}) }, tokenId, cor, nome: pessoa.nome, censo })
  if (!nasceu) return null
  useVidaStore.getState().tirarFigurante(quem.id, cenaDaGente)
  // Selecionada: o painel já mostra quem ela é e o que lembra.
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'token', id: tokenId }))
  return virouPessoa(pessoa.nome, oficioNaTela(pessoa))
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
