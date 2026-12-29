import { readFile } from '@tauri-apps/plugin-fs'
import { chaveDoNome } from '../../lib/contasDosJogadores'
import { pointInRing } from '../../lib/floorContour'
import { nomeDaFonte } from '../../lib/fonteNoPreludio'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { bytesDoRetrato } from '../../lib/ia/retratos'
import { bytesDaDataUrl } from '../../lib/midia'
import { fichasNaCamadaDoJogador } from '../../lib/nevoa/escondidoDosJogadores'
import { playerHiddenRings } from '../../lib/nevoa/salaSecreta'
import type { Personagem } from '../../lib/personagem'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { gravarVerbete } from '../../lib/preparo/disco'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { fichasDoBoneco, verbeteDoBoneco } from '../../lib/preparo/fichaDoVerbete'
import { prepararRetrato } from '../../lib/preparo/imagemDoRetrato'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { gravarMidiaDoQuadro } from '../../lib/preparo/quadros'
import { alvoDoVerbete, mudancaDoNome, revelacoesPorAlvo } from '../../lib/preparo/revelado'
import type { LigaFicha, Verbete } from '../../lib/preparo/tipos'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { pastaQueManda } from '../../stores/donoDasFichas'
import { useMapStore } from '../../stores/mapStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { MapData, Token } from '../../types/map'
import { mandarParaALixeira } from '../enciclopedia/lixeiraDoPreludio'
import { usePreludio } from '../estado/preludio'
import { avisarMudanca } from '../janela/mudancas'
import { rumoDoNome } from './nomesEmDia'
import { ligarPinosLigados } from './pinosLigados'
import { campanhaDoMapaAberto, emTodasAsCenas } from './reveladoNaMesa'

/**
 * "GUARDAR NO PRELÚDIO" (28/12/2026): o personagem inventado na hora vira página num clique, com o nome, a imagem e a ficha
 * que o boneco já tem, e o boneco passa a dizer de quem é. Só baixa com o clique e roda na janela do mapa.
 *
 * PARA OS JOGADORES NADA MUDA. Boneco ligado pelo nome (`nomeDoVerbete`) a uma página oculta perde o nome na tela deles;
 * então, com o nome público "O mesmo", o nome nasce revelado na página, sem cartão (`semCartao`), e só depois de a mesa
 * responder que todos o leem o boneco se liga por ele. Em qualquer outro caso, e com o boneco escondido dos jogadores, o elo
 * só diz a página (`paginaDoPreludio`), e quem manda no nome continua sendo o mestre.
 */

/** `ok: false` = nada mudou, e dá para tentar de novo. */
export interface Desfeito {
  readonly ok: boolean
  readonly frase: string
}

export type GuardadoNoPreludio =
  | { readonly ok: true; readonly verbeteId: string; readonly frase: string; readonly desfazer: () => Promise<Desfeito> }
  | { readonly ok: false; readonly motivo: string }

const SEM_NOME = 'Personagem sem nome'
const TRAVADO = 'O Prelúdio está gravando uma importação ou uma cópia restaurada. Tente de novo quando terminar.'

/** Espera o Prelúdio lido nesta janela; devolve o aviso quando ele não abriu. Quem o lê é `pinosLigados.ts`. */
function esperarOPreludio(): Promise<string | null> {
  ligarPinosLigados()
  return new Promise((pronto) => {
    let parar = (): void => undefined
    const conferir = (): void => {
      const { carga } = usePreludio.getState()
      if (carga.t !== 'pronta' && carga.t !== 'falhou') return
      parar()
      pronto(carga.t === 'falhou' ? carga.aviso : null)
    }
    parar = usePreludio.subscribe(conferir)
    conferir()
  })
}

function fichaDe(token: Token): Personagem | undefined {
  return token.characterId === null ? undefined : personagensAtivos(useAdventureStore.getState()).find(({ id }) => id === token.characterId)
}

function paginaDe(token: Token): string | null {
  const aventura = useAdventureStore.getState()
  const fichas = fichasDoBoneco(token.characterId, personagensAtivos(aventura))
  return verbeteDoBoneco({ nomeDoVerbete: token.nomeDoVerbete, pagina: token.paginaDoPreludio, pastaId: pastaQueManda(aventura)?.pastaId ?? null, fichas }, usePreludio.getState().verbetes)
}

/**
 * O mestre escondeu este boneco dos jogadores: oculto, secreto, numa camada que eles não veem, na zona oculta ou na sala
 * secreta. Ninguém lê o nome dele, e contá-lo como lido o levaria ao texto que citar a página.
 */
function escondidoDosJogadores(map: MapData, token: Token): boolean {
  if (token.hidden === true || token.secret === true || fichasNaCamadaDoJogador(map, [token]).length === 0) return true
  return playerHiddenRings(mapaDoPiso(map, pisoDe(token))).some((anel) => pointInRing(token, anel))
}

/**
 * A imagem do boneco guardada em `preparo/midia/`: o arquivo escolhido para ele, senão o retrato da ficha, senão a cópia que
 * viaja. A da transformação ligada não: passada a luta, ele volta a esta. `midia: null` = só inicial e cor, ou não abriu.
 */
async function guardarImagem(token: Token, retrato: string | null): Promise<{ readonly midia: string | null; readonly naoAbriu: boolean }> {
  const { image: arquivo, imageData: copia } = token
  const jeitos: (() => Promise<Uint8Array | null>)[] = []
  if (arquivo) jeitos.push(() => readFile(arquivo))
  else if (retrato) jeitos.push(() => bytesDoRetrato(retrato))
  if (copia) jeitos.push(async () => bytesDaDataUrl(copia))
  for (const ler of jeitos) {
    try {
      const bytes = await ler()
      const preparada = bytes === null ? null : await prepararRetrato(new Blob([bytes.slice().buffer]))
      if (preparada?.ok) return { midia: await gravarMidiaDoQuadro(preparada.bytes, preparada.extensao), naoAbriu: false }
    } catch {
      // Este jeito não deu: vale o seguinte, e sem nenhum a página nasce sem retrato e a frase diz.
    }
  }
  return { midia: null, naoAbriu: jeitos.length > 0 }
}

function paginaNova(titulo: string, campanha: string | null, retrato: string | null, ficha: LigaFicha | null): Verbete {
  const nova = verbeteNovo('personagem', titulo, { campanhas: campanha === null ? [] : [campanha] })
  const formas = retrato === null ? nova.formas : nova.formas.map((forma) => ({ ...forma, retrato }))
  return { ...nova, formas, ...(ficha === null ? {} : { liga: { fichas: [ficha], cenas: [] } }) }
}

/** Revela a todos só o nome, sem cartão. `true` = a mesa já responde que todos o leem. */
async function revelarSoONome(campanha: string, verbete: Verbete): Promise<boolean> {
  const { revelados, revelar } = usePreludio.getState()
  await revelar(campanha, [{ ...mudancaDoNome(revelacoesPorAlvo(revelados.get(campanha)?.revelado ?? null), verbete, 'todos'), semCartao: true }])
  const rumo = rumoDoNome(usePreludioNaMesa.getState().mesa, verbete.id)
  return rumo !== 'esconde' && rumo !== 'fica'
}

const ocultarONome = (campanha: string, verbeteId: string): Promise<void> => usePreludio.getState().revelar(campanha, [{ alvo: alvoDoVerbete(verbeteId), para: null }])

const apontaPara = (token: Token, verbeteId: string): boolean => token.nomeDoVerbete === verbeteId || token.paginaDoPreludio === verbeteId

/** Muda os bonecos escolhidos em cada versão do mapa: a ligação não é passo do Ctrl+Z, e desfazer outra coisa não a leva junto. */
const comBonecos =
  (serve: (token: Token) => boolean, mudar: (token: Token) => Token) =>
  (map: MapData): MapData =>
    map.tokens.some(serve) ? { ...map, tokens: map.tokens.map((token) => (serve(token) ? mudar(token) : token)) } : map

/** O boneco sem os campos da ligação. O "Nome para os jogadores" não muda. */
function solto(token: Token): Token {
  const { nomeDoVerbete: _dono, tituloCopiado: _copia, paginaDoPreludio: _pagina, ...resto } = token
  return resto
}

export async function guardarNoPreludio(tokenId: string): Promise<GuardadoNoPreludio> {
  const naoAbriu = await esperarOPreludio()
  if (naoAbriu !== null) return { ok: false, motivo: naoAbriu }
  if (usePreludio.getState().travado) return { ok: false, motivo: TRAVADO }
  const { id: mapaId, tokens } = useMapStore.getState().map
  const token = tokens.find(({ id }) => id === tokenId)
  if (token === undefined) return { ok: false, motivo: 'O boneco não está mais no mapa aberto.' }
  if (paginaDe(token) !== null) return { ok: false, motivo: 'Este boneco já tem página no Prelúdio.' }

  const ficha = fichaDe(token)
  const doBoneco = nomeDaFonte(token.name)
  const titulo = doBoneco || nomeDaFonte(ficha?.nome) || SEM_NOME
  const { campanhas, verbetes } = usePreludio.getState()
  const campanha = campanhaDoMapaAberto()
  const pasta = pastaQueManda(useAdventureStore.getState())
  const ligada: LigaFicha | null = pasta === null || token.characterId === null ? null : { pastaId: pasta.pastaId, personagemId: token.characterId }
  const outraIgual = [...verbetes.values()].some((outro) => outro.tipo === 'personagem' && !estaNaLixeira(outro) && chaveDoNome(outro.titulo) === chaveDoNome(titulo))

  const imagem = await guardarImagem(token, ficha?.retrato ?? null)
  const nova = paginaNova(titulo, campanha, imagem.midia, ligada)
  try {
    // O disco primeiro: se ele recusar, nem a memória nem o boneco ficam com uma página que não existe.
    await gravarVerbete(nova)
  } catch (erro) {
    return { ok: false, motivo: `Não deu para gravar a página: ${motivoDaFalhaDeDisco(erro)}.` }
  }
  await usePreludio.getState().relerDoDisco({ o: 'verbete', id: nova.id })
  avisarMudanca({ o: 'verbete', id: nova.id })
  const verbete = usePreludio.getState().verbetes.get(nova.id) ?? nova
  const nasceu = JSON.stringify(verbete)

  /** Lido de novo a cada vez: o mestre pode trocar o nome, ou esconder o boneco, enquanto a página nasce. */
  const leemONome = (): boolean => {
    const { map } = useMapStore.getState()
    const um = map.tokens.find(({ id }) => id === tokenId)
    return doBoneco !== '' && um !== undefined && um.publicName === undefined && um.name === token.name && !escondidoDosJogadores(map, um)
  }
  const revelado = leemONome() && campanha !== null && (await revelarSoONome(campanha, verbete))
  const peloNome = revelado && leemONome()
  if (useMapStore.getState().map.id === mapaId) {
    useMapStore.getState().applyPlayerChange(
      comBonecos(
        // A ligação com uma página apagada de vez não conta; com uma que existe, o boneco já é de alguém.
        (um) => um.id === tokenId && ![um.nomeDoVerbete, um.paginaDoPreludio].some((id) => id !== undefined && verbetes.has(id)),
        // Nas versões do Ctrl+Z o nome pode ser outro: aí o mestre manda nele, e a página só diz de quem é.
        (um) => (peloNome && um.publicName === undefined && um.name === token.name ? { ...solto(um), nomeDoVerbete: nova.id, tituloCopiado: titulo } : { ...solto(um), paginaDoPreludio: nova.id }),
      ),
    )
  }
  const agora = useMapStore.getState().map.tokens.find((um) => um.id === tokenId && apontaPara(um, nova.id))
  // Revelado para o boneco, e o boneco não o usa: o nome volta a ser só do mestre.
  if (revelado && campanha !== null && agora?.nomeDoVerbete !== nova.id) await ocultarONome(campanha, nova.id)

  const nomeDaCampanha = campanhas.find(({ id }) => id === campanha)?.nome
  const frase = [
    `Página criada em Personagens${nomeDaCampanha ? `, na campanha ${nomeDaCampanha}` : ''}. Para os jogadores nada mudou.`,
    campanha === null ? 'Falta marcar uma campanha na página para poder mostrar algo dela.' : '',
    agora === undefined ? 'O boneco saiu do mapa aberto antes de ela ficar pronta, e não se ligou a ela.' : '',
    pasta === null && token.characterId !== null ? 'A ficha é só deste mapa, e não foi ligada à página.' : '',
    imagem.naoAbriu ? 'A imagem dele não abriu: a página ficou sem retrato.' : '',
    outraIgual ? 'Já havia outra página com esse nome.' : '',
  ]
  return { ok: true, verbeteId: nova.id, frase: frase.filter(Boolean).join(' '), desfazer: () => desfazer({ tokenId, verbeteId: nova.id, nasceu, ficha: ligada }) }
}

/** Alguma coisa da página já foi mostrada a alguém, além do nome que se lê no boneco? */
function jaMostrada(verbeteId: string): boolean {
  return [...usePreludio.getState().revelados.values()].some(({ revelado }) => revelado?.revelacoes.some(({ alvo, semCartao }) => (alvo.verbeteId ?? alvo.id) === verbeteId && semCartao !== true) === true)
}

interface OQueNasceu {
  readonly tokenId: string
  readonly verbeteId: string
  /** A página como foi ao disco, para saber se alguém mexeu nela. */
  readonly nasceu: string
  readonly ficha: LigaFicha | null
}

/** Solta o boneco. A página como nasceu vai para a Lixeira; a que o mestre já mexeu, ou já mostrou, fica onde está. */
async function desfazer({ tokenId, verbeteId, nasceu, ficha }: OQueNasceu): Promise<Desfeito> {
  if (usePreludio.getState().travado) return { ok: false, frase: TRAVADO }
  // Pela outra janela ele pode ter escrito nela agora mesmo.
  await usePreludio.getState().relerDoDisco({ o: 'verbete', id: verbeteId })
  const { verbetes, revelados, mudarVerbete, salvarPendentes } = usePreludio.getState()
  const verbete = verbetes.get(verbeteId)
  const mostrada = jaMostrada(verbeteId)
  const intocada = JSON.stringify(verbete) === nasceu && !mostrada
  // Os bonecos antes da página: ligados pelo nome, eles o perderiam na tela dos jogadores quando ela se ocultasse. Se ela sai,
  // as cópias também se soltam; se ela fica e o nome dela se oculta, as cópias continuam dizendo a página, com o nome que têm.
  emTodasAsCenas(
    comBonecos(
      (um) => apontaPara(um, verbeteId) && (um.id === tokenId || !mostrada),
      (um) => (intocada || um.id === tokenId ? solto(um) : { ...solto(um), paginaDoPreludio: verbeteId }),
    ),
  )
  if (verbete === undefined) return { ok: true, frase: 'O boneco foi solto. A página já não estava no Prelúdio.' }
  // Pela ficha o boneco ainda acharia a página.
  if (ficha !== null) {
    const outra = (uma: LigaFicha) => uma.pastaId !== ficha.pastaId || uma.personagemId !== ficha.personagemId
    mudarVerbete(verbeteId, (atual) => (atual.liga === undefined ? atual : { ...atual, liga: { ...atual.liga, fichas: atual.liga.fichas.filter(outra) } }))
  }
  if (intocada) mandarParaALixeira([verbeteId])
  await salvarPendentes()
  if (!mostrada) for (const campanha of revelados.keys()) await ocultarONome(campanha, verbeteId)
  return { ok: true, frase: intocada ? 'Desfeito: o boneco foi solto, e a página foi para a Lixeira do Prelúdio.' : 'O boneco foi solto. A página continua em Personagens, porque você já mexeu nela.' }
}
