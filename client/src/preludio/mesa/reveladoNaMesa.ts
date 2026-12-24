import { LUGAR_INTEIRO, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import { decodeExploration, isPointExplored } from '../../lib/exploration'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { nomesSemLinkNasCampanhas } from '../../lib/preparo/pacoteDoJogador'
import { pinosQueLiam } from '../../lib/preparo/pinosQueLiam'
import { sceneMemoryId } from '../../net/memoriaNoHost'
import { aoGravarExplorado, lerExploradoDaMesa } from '../../stores/mesaDaSalaNoApp'
import { frasesDosCitados, mostrarOsNomes } from '../revelar/citados'
import { campanhaDaMesa, campanhaDoVerbeteNaMesa, montarPreludioDaMesa, mudancasParaRevelar, retratosDaMesa } from '../../lib/preparo/preludioDaMesa'
import { revelacoesPorAlvo } from '../../lib/preparo/revelado'
import { TEXTO_INDISPONIVEL } from '../../lib/fonteNoPreludio'
import { buildTokenPhotoData, isTokenPhotoData } from '../../lib/tokenPhoto'
import { sceneMaps, subscribeToOpenings, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { useToastStore } from '../../stores/toastStore'
import type { FonteNoPreludio, MapData, Pin } from '../../types/map'
import { usePreludio } from '../estado/preludio'
import { blobDaMidia } from '../janela/verbeteNaMesa'
import { useMapaNaTela } from './mapaNaTela'
import { porNomesEmDia } from './nomesEmDia'

/**
 * O QUE CADA JOGADORA PODE LER, NA JANELA DO MAPA (24/12/2026): a cada mudança
 * nos verbetes, nas revelações ou no mapa aberto, publica um `PreludioDaMesa`
 * novo na `preludioNaMesaStore`, e a troca avisa as pontes (`useAvisosAsPontes`).
 * Revelar e ocultar saem na hora; texto digitado espera um instante.
 *
 * Também cuida dos PINOS DE ANTES: até 24/12/2026 o texto de um pino ligado
 * chegava aos jogadores mesmo com o verbete oculto. Ao abrir um mapa com pinos
 * assim, nada muda no arquivo; o mestre vê quantos são e escolhe.
 */

const TEXTO_ASSENTA_MS = 300
const CHAVE_DO_AVISO = 'pinos-do-preludio-ocultos'

/** Os retratos já lidos do disco: `null` = não deu, ou não serve. */
const retratos = new Map<string, string | null>()
const lendo = new Set<string>()

async function lerRetrato(midia: string): Promise<string | null> {
  try {
    const blob = await blobDaMidia(midia)
    const foto = blob === null ? null : await buildTokenPhotoData(blob)
    return isTokenPhotoData(foto) ? foto : null
  } catch {
    return null
  }
}

function lerRetratos(midias: readonly string[]): void {
  const faltam = midias.filter((midia) => !retratos.has(midia) && !lendo.has(midia))
  if (faltam.length === 0) return
  for (const midia of faltam) lendo.add(midia)
  void Promise.all(
    faltam.map(async (midia) => {
      retratos.set(midia, await lerRetrato(midia))
      lendo.delete(midia)
    }),
  ).then(publicar)
}

function publicar(): void {
  const { carga, verbetes, revelados, campanhas, emJogo } = usePreludio.getState()
  // Lendo de novo: vale o que já se sabia. Não abriu: ninguém lê nada do Prelúdio.
  if (carga.t !== 'pronta') {
    if (carga.t === 'falhou') usePreludioNaMesa.setState({ mesa: null, campanhaId: null, revelar: null })
    return
  }
  const pastaId = useAdventureStore.getState().pasta?.pastaId ?? null
  const campanhaId = campanhaDaMesa(pastaId, emJogo === null ? null : (verbetes.get(emJogo) ?? null), campanhas)
  lerRetratos(retratosDaMesa(campanhaId, verbetes, revelados))
  const mesa = montarPreludioDaMesa({ campanhaId, verbetes, revelados, imagemDe: (midia) => retratos.get(midia) })
  // Antes de avisar as pontes: ocultar tira o nome do mapa na mesma mensagem que oculta o resto.
  porNomesEmDia(mesa)
  usePreludioNaMesa.setState({ campanhaId, mesa, revelar: revelarFontes })
  avisarPinosDeAntes()
}

const SEM_CAMPANHA = 'O verbete não está em nenhuma campanha: marque uma no Prelúdio para poder revelar.'
const QUAL_CAMPANHA = 'O verbete está em mais de uma campanha, e este mapa não está na pasta de nenhuma delas: ponha o mapa na pasta da campanha.'
const NAO_GRAVA = 'As revelações desta campanha não abriram para gravar. Abra o Prelúdio para ver o motivo.'

/** Revela a todos o verbete, a forma e a seção de cada fonte. */
async function revelarFontes(fontes: readonly LigacaoComVerbete[]): Promise<string | null> {
  const { verbetes, revelados, travado, revelar } = usePreludio.getState()
  const { campanhaId: daMesa } = usePreludioNaMesa.getState()
  const porCampanha = new Map<string, LigacaoComVerbete[]>()
  let motivo: string | null = null
  for (const fonte of fontes) {
    const verbete = verbetes.get(fonte.verbeteId)
    const campanha = campanhaDoVerbeteNaMesa(verbete, daMesa)
    if (campanha === null) motivo = (verbete?.campanhas.length ?? 0) > 1 ? QUAL_CAMPANHA : SEM_CAMPANHA
    else porCampanha.set(campanha, [...(porCampanha.get(campanha) ?? []), fonte])
  }
  for (const [campanha, dela] of porCampanha) {
    const atual = revelados.get(campanha)
    if (travado || atual === undefined || atual.revelado === null || atual.soLeitura !== null) {
      motivo = NAO_GRAVA
      continue
    }
    await revelar(campanha, mudancasParaRevelar(dela, revelacoesPorAlvo(atual.revelado)))
  }
  avisarCitados(fontes)
  return motivo
}

/** O que acabou de ser revelado pelo mapa cita quem os jogadores não conhecem: o mesmo aviso da página do verbete. */
function avisarCitados(fontes: readonly LigacaoComVerbete[]): void {
  const { campanhas, revelados, verbetes } = usePreludio.getState()
  const doPacote = campanhas.map((uma) => ({ campanhaId: uma.id, revelado: revelados.get(uma.id)?.revelado ?? null }))
  const nomes = nomesSemLinkNasCampanhas(doPacote, verbetes.values(), new Set(fontes.map((fonte) => fonte.verbeteId))).filter((nome) =>
    fontes.some((fonte) => fonte.verbeteId === nome.verbeteId && fonte.formaId === nome.formaId && (fonte.secaoId === LUGAR_INTEIRO || fonte.secaoId === nome.secaoId)),
  )
  const { semNome } = frasesDosCitados(nomes)
  if (semNome === null) return
  useToastStore.getState().push('info', semNome, null, { chave: 'citados-sem-nome', actions: [{ label: 'Mostrar os nomes', run: () => mostrarOsNomes(nomes) }] })
}

// ─── Os pinos de antes ───────────────────────────────────────────────────────

/** Um texto que os jogadores liam antes da regra e que agora ninguém lê. Posto depois dela, a fonte tem `soRevelado`. */
function escondido(fonte: FonteNoPreludio | undefined, texto: string): fonte is FonteNoPreludio {
  if (fonte === undefined || fonte.soRevelado === true || texto.trim() === '' || texto === TEXTO_INDISPONIVEL) return false
  const quem = usePreludioNaMesa.getState().mesa?.quemLe(fonte)
  return quem === 'ninguem' || quem === 'sem-campanha'
}

/** O verbete ainda existe: do apagado (de vez ou na Lixeira) nada volta à vista por aqui. */
function existe({ verbeteId }: LigacaoComVerbete): boolean {
  const verbete = usePreludio.getState().verbetes.get(verbeteId)
  return verbete !== undefined && !estaNaLixeira(verbete)
}

/** As fontes deste pino que sumiram da vista dos jogadores. Entrada do "?" que não é livre nunca esteve à vista sozinha. */
function fontesEscondidas(pin: Pin): LigacaoComVerbete[] {
  return fontesOcultas(pin).filter(existe)
}

function fontesOcultas(pin: Pin): LigacaoComVerbete[] {
  if (pin.hidden === true || pin.secret === true) return []
  const doPino = escondido(pin.fonte, pin.description) ? [pin.fonte] : []
  return [...doPino, ...(pin.falas ?? []).flatMap((fala) => (fala.livre === true && escondido(fala.fonte, fala.texto) ? [fala.fonte] : []))]
}

/** A chave da mesa que está aberta: a da aventura, ou a do mapa solto. */
function mesaAberta(): string {
  return useAdventureStore.getState().adventure?.id ?? useMapStore.getState().map.id
}

/** Os pinos do mapa que os jogadores já liam e que a regra escondeu. */
function pinosQueSumiram(map: MapData): Pin[] {
  const nuncaLidos = new Set(lerExploradoDaMesa(mesaAberta())?.nuncaLidos)
  return osQueLiam(map, map.pins.filter((pin) => !nuncaLidos.has(pin.id) && fontesEscondidas(pin).length > 0))
}

/** Dos `candidatos`, os que alguém já alcançou, pelo explorado guardado. É a conta cara: sem candidato, nem começa. */
function osQueLiam(map: MapData, candidatos: Pin[]): Pin[] {
  if (candidatos.length === 0) return []
  const explorados = (lerExploradoDaMesa(mesaAberta())?.seats ?? []).flatMap((lugar) =>
    lugar.scenes.flatMap((cena) => {
      const exp = decodeExploration(cena.explored)
      return exp === null ? [] : [{ mapId: cena.mapId, exp }]
    }),
  )
  const liam = pinosQueLiam({ ...map, pins: candidatos }, (piso, ponto) => explorados.some(({ mapId, exp }) => mapId === sceneMemoryId(map, piso) && isPointExplored(exp, ponto)))
  return candidatos.filter((pin) => liam.has(pin.id))
}

/**
 * O pino com o que os jogadores já liam como texto DELE: chega a quem já o via, e
 * a mais ninguém. Revelar o verbete daria o título, o retrato e o cartão, e a
 * todos da campanha, também a quem ainda espera personagem.
 */
function desligado(pin: Pin): Pin {
  const soltas = fontesEscondidas(pin)
  if (soltas.length === 0) return pin
  const novo: Pin = { ...pin }
  if (pin.fonte !== undefined && soltas.includes(pin.fonte)) delete novo.fonte
  if (pin.falas !== undefined) {
    novo.falas = pin.falas.map((fala) => {
      if (fala.fonte === undefined || !soltas.includes(fala.fonte)) return fala
      const solta = { ...fala }
      delete solta.fonte
      return solta
    })
  }
  return novo
}

function mapasAbertos(): [string, MapData][] {
  return [...sceneMaps(useAdventureStore.getState(), useMapStore.getState().map)]
}

/** Troca os pinos de todas as cenas abertas, fora do Ctrl+Z (é a resposta a uma pergunta, não uma edição do mapa). */
function trocarPinos(trocar: (pin: Pin) => Pin): void {
  const noMapa = (map: MapData): MapData => {
    const pins = map.pins.map(trocar)
    return pins.some((pin, indice) => pin !== map.pins[indice]) ? { ...map, pins } : map
  }
  const aventura = useAdventureStore.getState()
  useMapStore.getState().applyPlayerChange(noMapa)
  for (const [sceneId, slot] of Object.entries(aventura.cache)) {
    if (sceneId !== aventura.activeSceneId && slot.status === 'ok') aventura.applyPlayerChangeToBackgroundScene(sceneId, noMapa)
  }
}

/** O pino passa a seguir a regra sem perguntar de novo: o mestre já respondeu. */
function marcado(pin: Pin): Pin {
  if (fontesEscondidas(pin).length === 0) return pin
  const novo: Pin = { ...pin }
  if (pin.fonte !== undefined) novo.fonte = { ...pin.fonte, soRevelado: true }
  if (pin.falas !== undefined) novo.falas = pin.falas.map((fala) => (fala.fonte === undefined ? fala : { ...fala, fonte: { ...fala.fonte, soRevelado: true } }))
  return novo
}

/** O pino tem alguma ligação posta antes da regra. */
function ligadoAntesDaRegra(pin: Pin): boolean {
  return [pin.fonte, ...(pin.falas ?? []).map((fala) => fala.fonte)].some((fonte) => fonte !== undefined && fonte.soRevelado !== true)
}

/** Os que a conta de baixo já achou lidos nesta abertura: quem leu, leu, e a gravação do explorado é a cada passo. */
const jaLidos = new Set<string>()

/**
 * O que os jogadores exploram DAQUI EM DIANTE eles já veem sem o texto. Antes de o explorado novo entrar, separa os pinos
 * de antes que ninguém tinha alcançado: sem isto, a pergunta os contaria depois como lidos, e "Manter" entregaria um texto
 * que ninguém leu.
 */
function pinosNuncaLidos(tableId: string): readonly string[] {
  const guardados = lerExploradoDaMesa(tableId)?.nuncaLidos ?? []
  // A sala pode seguir numa aventura que o mestre já trocou: os mapas abertos não são os dela.
  if (tableId !== mesaAberta()) return guardados
  const nunca = new Set(guardados)
  for (const [, map] of mapasAbertos()) {
    const candidatos = map.pins.filter((pin) => !nunca.has(pin.id) && !jaLidos.has(pin.id) && ligadoAntesDaRegra(pin))
    for (const pin of osQueLiam(map, candidatos)) jaLidos.add(pin.id)
    for (const pin of candidatos) if (!jaLidos.has(pin.id)) nunca.add(pin.id)
  }
  return [...nunca]
}

let respondido = false
let avisoId: string | null = null

function avisarPinosDeAntes(): void {
  const escondidas = respondido || !useMapaNaTela.getState().editor ? [] : mapasAbertos().flatMap(([, map]) => pinosQueSumiram(map))
  const { push, dismiss } = useToastStore.getState()
  if (escondidas.length === 0) {
    if (avisoId !== null) dismiss(avisoId)
    avisoId = null
    return
  }
  const liam = new Set(escondidas.map((pin) => pin.id))
  const quantos = escondidas.length === 1 ? '1 pino deste mapa mostrava aos jogadores um texto do Prelúdio que está oculto' : `${escondidas.length} pinos deste mapa mostravam aos jogadores textos do Prelúdio que estão ocultos`
  avisoId = push('info', `${quantos}. Agora só vai o que foi revelado. Manter deixa em cada pino só o que já se lia nele, para quem já o via: ele passa a ter texto próprio e deixa de seguir o verbete.`, null, {
    chave: CHAVE_DO_AVISO,
    actions: [
      {
        label: 'Manter o que já se lia',
        run: () => {
          respondido = true
          avisoId = null
          trocarPinos((pin) => (liam.has(pin.id) ? desligado(pin) : pin))
        },
      },
      {
        label: 'Deixar ocultos',
        run: () => {
          trocarPinos(marcado)
          respondido = true
          avisoId = null
        },
      },
    ],
  })
}

// ─── A ligação ───────────────────────────────────────────────────────────────

let relogio: ReturnType<typeof setTimeout> | null = null
let agendado = false

function publicarJa(): void {
  if (agendado) return
  agendado = true
  queueMicrotask(() => {
    agendado = false
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    publicar()
  })
}

let nomesAgendados = false
/** Item ou token do Prelúdio que entrou no mapa (posto, aberto, trazido de outra cena, desfeito): o nome fica como o verbete manda. */
function nomesJa(): void {
  if (nomesAgendados) return
  nomesAgendados = true
  queueMicrotask(() => {
    nomesAgendados = false
    porNomesEmDia(usePreludioNaMesa.getState().mesa)
  })
}

let ligado = false
/** Liga uma vez por janela e vale enquanto ela viver. Quem lê o Prelúdio do disco é `pinosLigados.ts`. */
export function ligarReveladoNaMesa(): void {
  if (ligado) return
  ligado = true
  usePreludio.subscribe((estado, antes) => {
    if (estado.revelados !== antes.revelados || estado.carga !== antes.carga || estado.campanhas !== antes.campanhas || estado.emJogo !== antes.emJogo) publicarJa()
    else if (estado.verbetes !== antes.verbetes) relogio ??= setTimeout(publicarJa, TEXTO_ASSENTA_MS)
  })
  useAdventureStore.subscribe((estado, antes) => {
    if (estado.pasta !== antes.pasta) publicarJa()
    else if (estado.cache !== antes.cache && usePreludioNaMesa.getState().mesa !== null) avisarPinosDeAntes()
  })
  aoGravarExplorado(pinosNuncaLidos)
  subscribeToOpenings(() => {
    respondido = false
    jaLidos.clear()
    publicarJa()
  })
  useMapStore.subscribe((estado, antes) => {
    if (estado.map.pins !== antes.map.pins || estado.map.props !== antes.map.props || estado.map.tokens !== antes.map.tokens) nomesJa()
  })
  useMapaNaTela.subscribe((estado, antes) => {
    if (estado.editor !== antes.editor) avisarPinosDeAntes()
  })
  publicarJa()
}
