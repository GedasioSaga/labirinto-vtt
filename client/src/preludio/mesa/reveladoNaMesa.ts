import { donoDoNome, LUGAR_INTEIRO, soONome, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import { decodeExploration, isPointExplored } from '../../lib/exploration'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { semOsNomesOcultos } from '../../lib/preparo/nomesNoTexto'
import { nomesSemLinkNasCampanhas } from '../../lib/preparo/pacoteDoJogador'
import { situacaoDaFonte } from '../../lib/preparo/pinoLigado'
import { pinosQueLiam } from '../../lib/preparo/pinosQueLiam'
import { sceneMemoryId } from '../../net/memoriaNoHost'
import { aoGravarExplorado, gravarExploradoDaMesa, lerExploradoDaMesa } from '../../stores/mesaDaSalaNoApp'
import { frasesDosCitados, mostrarOsNomes } from '../revelar/citados'
import { oQueVaiATodos } from '../../lib/preparo/mostrarOVerbete'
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

/** A campanha do mapa aberto agora, com o Prelúdio já lido (`campanhaDaMesa`). */
export function campanhaDoMapaAberto(): string | null {
  const { verbetes, campanhas, emJogo } = usePreludio.getState()
  const pastaId = useAdventureStore.getState().pasta?.pastaId ?? null
  return campanhaDaMesa(pastaId, emJogo === null ? null : (verbetes.get(emJogo) ?? null), campanhas)
}

function publicar(): void {
  const { carga, verbetes, revelados } = usePreludio.getState()
  // Lendo de novo: vale o que já se sabia. Não abriu: ninguém lê nada do Prelúdio.
  if (carga.t !== 'pronta') {
    if (carga.t === 'falhou') usePreludioNaMesa.setState({ mesa: null, campanhaId: null, revelar: null, oQueVai: null })
    return
  }
  const campanhaId = campanhaDoMapaAberto()
  lerRetratos(retratosDaMesa(campanhaId, verbetes, revelados))
  const mesa = montarPreludioDaMesa({ campanhaId, verbetes, revelados, imagemDe: (midia) => retratos.get(midia) })
  // Antes de avisar as pontes: ocultar tira o nome do mapa na mesma mensagem que oculta o resto.
  porNomesEmDia(mesa)
  usePreludioNaMesa.setState({ campanhaId, mesa, revelar: revelarFontes, oQueVai })
  avisarPinosDeAntes()
}

const SEM_CAMPANHA = 'O verbete não está em nenhuma campanha: marque uma no Prelúdio para poder revelar.'
const QUAL_CAMPANHA = 'O verbete está em mais de uma campanha, e este mapa não está na pasta de nenhuma delas: ponha o mapa na pasta da campanha.'
const NAO_GRAVA = 'As revelações desta campanha não abriram para gravar. Abra o Prelúdio para ver o motivo.'

/** A linha do que os jogadores passam a ler com o "Revelar" destas fontes, na campanha em que cada uma se revela. */
function oQueVai(fontes: readonly LigacaoComVerbete[]): string {
  const { verbetes, revelados } = usePreludio.getState()
  const { campanhaId } = usePreludioNaMesa.getState()
  return oQueVaiATodos(
    fontes,
    (verbete) => {
      const campanha = campanhaDoVerbeteNaMesa(verbete, campanhaId)
      return campanha === null ? null : revelacoesPorAlvo(revelados.get(campanha)?.revelado ?? null)
    },
    verbetes,
  )
}

/** Revela a todos o que cada fonte pede, e só isso (`mudancasParaRevelar`). */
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
    await revelar(campanha, mudancasParaRevelar(dela, revelacoesPorAlvo(atual.revelado), verbetes))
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

/**
 * Um texto do Prelúdio que os jogadores liam antes da regra e que agora ninguém lê. `guardado`: o pino tem o texto que eles
 * liam (`textoDeAntes`; sem ele, o do pino ainda é o de antes). `sem-texto`: só há o que o verbete diz agora, que eles
 * nunca leram. `segredo`: a seção virou segredo, e segredo não volta à vista por aqui.
 */
type DeAntes = 'guardado' | 'sem-texto' | 'segredo'

const temTexto = (texto: string): boolean => texto.trim() !== '' && texto !== TEXTO_INDISPONIVEL

/** `null` = não é um texto de antes escondido: posto depois da regra (`soRevelado`), revelado a alguém, ou de verbete apagado. */
function deAntes(fonte: FonteNoPreludio | undefined, texto: string): DeAntes | null {
  if (fonte === undefined || fonte.soRevelado === true || !existe(fonte)) return null
  const quem = usePreludioNaMesa.getState().mesa?.quemLe(fonte)
  if (quem !== 'ninguem' && quem !== 'sem-campanha') return null
  const lia = temTexto(fonte.textoDeAntes ?? texto)
  const agora = situacaoDaFonte(fonte, usePreludio.getState().verbetes)
  if (agora.t === 'segredo') return lia ? 'segredo' : null
  if (lia) return 'guardado'
  return agora.t === 'ok' && temTexto(agora.texto) ? 'sem-texto' : null
}

/** O verbete ainda existe: do apagado (de vez ou na Lixeira) nada volta à vista por aqui. */
function existe({ verbeteId }: LigacaoComVerbete): boolean {
  const verbete = usePreludio.getState().verbetes.get(verbeteId)
  return verbete !== undefined && !estaNaLixeira(verbete)
}

/** O que sumiu da vista dos jogadores neste pino. Entrada do "?" que não é livre nunca esteve à vista sozinha. */
function sumiuNoPino(pin: Pin): DeAntes[] {
  if (pin.hidden === true || pin.secret === true) return []
  const doPino = deAntes(pin.fonte, pin.description)
  const dasFalas = (pin.falas ?? []).map((fala) => (fala.livre === true ? deAntes(fala.fonte, fala.texto) : null))
  return [doPino, ...dasFalas].filter((um): um is DeAntes => um !== null)
}

/** A chave da mesa que está aberta: a da aventura, ou a do mapa solto. */
function mesaAberta(): string {
  return useAdventureStore.getState().adventure?.id ?? useMapStore.getState().map.id
}

/** Os pinos do mapa que os jogadores já liam e que a regra escondeu. */
function pinosQueSumiram(map: MapData): Pin[] {
  const candidatos = map.pins.filter((pin) => sumiuNoPino(pin).length > 0)
  if (candidatos.length === 0) return []
  const nuncaLidos = new Set(lerExploradoDaMesa(mesaAberta())?.nuncaLidos)
  const lidos = lidosAoAbrir(map)
  return candidatos.filter((pin) => lidos.has(pin.id) && !nuncaLidos.has(pin.id))
}

/** Por mapa, os pinos de antes que alguém já tinha alcançado quando ele apareceu nesta abertura. */
const lidosPorMapa = new Map<string, ReadonlySet<string>>()

/** Quem leu, leu até ali: arrastar ou colar um pino onde elas já andaram não faz ninguém ter lido. */
function lidosAoAbrir(map: MapData): ReadonlySet<string> {
  const prontos = lidosPorMapa.get(map.id)
  if (prontos !== undefined) return prontos
  const lidos = new Set(osQueLiam(map, map.pins.filter(ligadoAntesDaRegra)).map((pin) => pin.id))
  lidosPorMapa.set(map.id, lidos)
  return lidos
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
 *
 * Vai o texto de ANTES, nunca o que o verbete diz agora, e sem o nome de quem
 * continua oculto. O título trocado que nenhum pino nem menção guardou não se
 * reconhece no texto puro: o aviso manda conferir. O que não tem o que devolver
 * segue a regra, como em `marcado`.
 */
function mantido(bruto: Pin): Pin {
  const pin = marcado(bruto)
  if (pin === bruto) return bruto
  const novo: Pin = { ...pin }
  // O nome do pino era do verbete: sem a ligação, passaria por nome dado pelo mestre, e iria aos jogadores.
  const dono = donoDoNome(bruto)
  if (dono !== null && pin.nome !== undefined) {
    novo.nomeDoVerbete = dono.verbeteId
    novo.tituloCopiado = dono.copia
  }
  if (deAntes(bruto.fonte, bruto.description) === 'guardado') {
    novo.description = comoSeLia(bruto.fonte, bruto.description)
    delete novo.fonte
  }
  if (bruto.falas === undefined) return novo
  novo.falas = bruto.falas.map((fala, indice) => {
    if (fala.livre !== true || deAntes(fala.fonte, fala.texto) !== 'guardado') return pin.falas?.[indice] ?? fala
    const solta = { ...fala, texto: comoSeLia(fala.fonte, fala.texto) }
    delete solta.fonte
    return solta
  })
  return novo
}

/** O texto que o pino guardava, com o nome de cada oculto trocado; o que o mestre mandou mostrar naquela seção fica. */
function comoSeLia(fonte: FonteNoPreludio | undefined, texto: string): string {
  const { verbetes } = usePreludio.getState()
  const { mesa } = usePreludioNaMesa.getState()
  const secao = verbetes.get(fonte?.verbeteId ?? '')?.formas.find((uma) => uma.id === fonte?.formaId)?.secoes.find((uma) => uma.id === fonte?.secaoId)
  return semOsNomesOcultos(fonte?.textoDeAntes ?? texto, verbetes, (id) => secao?.nomesMostrados?.includes(id) === true || mesa?.quemLe(soONome(id)) === 'todos', titulosDeAntes())
}

/** De cada verbete, os títulos que os pinos abertos copiaram antes de ele trocar: nenhuma menção os guarda. */
function titulosDeAntes(): Map<string, string[]> {
  const titulos = new Map<string, string[]>()
  for (const [, map] of mapasAbertos()) {
    for (const pin of map.pins) {
      for (const fonte of [pin.fonte, ...(pin.falas ?? []).map((fala) => fala.fonte)]) {
        if (fonte?.verbeteDeAntes !== undefined) titulos.set(fonte.verbeteId, [...(titulos.get(fonte.verbeteId) ?? []), fonte.verbeteDeAntes])
      }
    }
  }
  return titulos
}

function mapasAbertos(): [string, MapData][] {
  return [...sceneMaps(useAdventureStore.getState(), useMapStore.getState().map)]
}

/** Muda o mapa aberto e as cenas de fundo já lidas, fora do Ctrl+Z. `noMapa` devolve o mesmo mapa quando não há o que mudar. */
export function emTodasAsCenas(noMapa: (map: MapData) => MapData): void {
  const aventura = useAdventureStore.getState()
  useMapStore.getState().applyPlayerChange(noMapa)
  for (const [sceneId, slot] of Object.entries(aventura.cache)) {
    if (sceneId !== aventura.activeSceneId && slot.status === 'ok') aventura.applyPlayerChangeToBackgroundScene(sceneId, noMapa)
  }
}

/** Troca os pinos de todas as cenas abertas: é a resposta a uma pergunta, e não uma edição do mapa. */
function trocarPinos(trocar: (pin: Pin) => Pin): void {
  emTodasAsCenas((map) => {
    const pins = map.pins.map(trocar)
    return pins.some((pin, indice) => pin !== map.pins[indice]) ? { ...map, pins } : map
  })
}

/** O pino passa a seguir a regra sem perguntar de novo: o mestre já respondeu, e o texto de antes não serve mais. */
function marcado(pin: Pin): Pin {
  if (sumiuNoPino(pin).length === 0) return pin
  const comRegra = ({ textoDeAntes: _antes, verbeteDeAntes: _titulo, ...fonte }: FonteNoPreludio): FonteNoPreludio => ({ ...fonte, soRevelado: true })
  const novo: Pin = { ...pin }
  if (pin.fonte !== undefined) novo.fonte = comRegra(pin.fonte)
  if (pin.falas !== undefined) novo.falas = pin.falas.map((fala) => (fala.fonte === undefined ? fala : { ...fala, fonte: comRegra(fala.fonte) }))
  return novo
}

/** O pino tem alguma ligação posta antes da regra. */
function ligadoAntesDaRegra(pin: Pin): boolean {
  return [pin.fonte, ...(pin.falas ?? []).map((fala) => fala.fonte)].some((fonte) => fonte !== undefined && fonte.soRevelado !== true)
}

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
    const lidos = lidosAoAbrir(map)
    for (const pin of map.pins) if (!lidos.has(pin.id) && ligadoAntesDaRegra(pin)) nunca.add(pin.id)
  }
  return [...nunca]
}

/** Os que a mesa já guardou como nunca lidos nesta abertura: arrastar de novo não relê a mesa. */
const nuncaGuardados = new Set<string>()
/** Outro mapa vem aí (ou o mesmo, do disco): a troca que ele faz nos pinos não é o mestre mexendo. O aviso de abertura sai antes de ele entrar. */
let mapaChegando = false

/**
 * O pino de antes que ninguém leu foi arrastado, ou colado, talvez para onde elas já andaram. O mapa salvo só guarda o
 * lugar novo, e a próxima abertura o contaria como lido: a mesa guarda agora que ninguém o leu.
 */
function guardarMexidos(map: MapData, antes: MapData): void {
  if (map.id !== antes.id) return
  const onde = new Map(antes.pins.map((pin) => [pin.id, pin]))
  const mexidos = map.pins.filter((pin) => {
    const era = onde.get(pin.id)
    return (era === undefined || era.x !== pin.x || era.y !== pin.y) && !nuncaGuardados.has(pin.id) && ligadoAntesDaRegra(pin)
  })
  if (mexidos.length === 0) return
  const lidos = lidosAoAbrir(antes)
  const nunca = mexidos.filter((pin) => !lidos.has(pin.id))
  const explorado = nunca.length === 0 ? null : lerExploradoDaMesa(mesaAberta())
  // Sem explorado guardado ninguém andou: a primeira gravação dele conta estes pinos (`pinosNuncaLidos`).
  if (explorado === null) return
  for (const pin of nunca) nuncaGuardados.add(pin.id)
  gravarExploradoDaMesa(mesaAberta(), explorado)
}

let respondido = false
let avisoId: string | null = null

const DE_FORA: Readonly<Record<Exclude<DeAntes, 'guardado'>, readonly [um: string, varios: string]>> = {
  'sem-texto': ['1 não guardava texto nenhum que eles tivessem lido', ' não guardavam texto nenhum que eles tivessem lido'],
  segredo: ['1 é de uma seção que virou segredo', ' são de seções que viraram segredo'],
}

/** Por que cada pino sem o que devolver fica de fora: "1 não guardava texto nenhum que eles tivessem lido". */
function porQueFicamDeFora(deFora: readonly Pin[]): string {
  const frases = (['sem-texto', 'segredo'] as const).flatMap((motivo) => {
    const quantos = deFora.filter((pin) => sumiuNoPino(pin)[0] === motivo).length
    const [um, varios] = DE_FORA[motivo]
    return quantos === 0 ? [] : [quantos === 1 ? um : `${quantos}${varios}`]
  })
  return frases.join('; ')
}

function avisarPinosDeAntes(): void {
  const escondidos = respondido || !useMapaNaTela.getState().editor ? [] : mapasAbertos().flatMap(([, map]) => pinosQueSumiram(map))
  const { push, dismiss } = useToastStore.getState()
  if (escondidos.length === 0) {
    if (avisoId !== null) dismiss(avisoId)
    avisoId = null
    return
  }
  const ids = new Set(escondidos.map((pin) => pin.id))
  const temOQueManter = (pin: Pin): boolean => sumiuNoPino(pin).includes('guardado')
  const manter = escondidos.filter(temOQueManter)
  const deFora = escondidos.filter((pin) => !temOQueManter(pin))
  const responder = (trocar: (pin: Pin) => Pin): void => {
    respondido = true
    avisoId = null
    trocarPinos(trocar)
  }
  const deixarOcultos = { label: 'Deixar ocultos', run: () => responder(marcado) }
  if (manter.length === 0) {
    const quais = deFora.length === 1 ? '1 pino deste mapa está ligado a um texto do Prelúdio que está oculto' : `${deFora.length} pinos deste mapa estão ligados a textos do Prelúdio que estão ocultos`
    avisoId = push('info', `${quais}, e não há texto de antes para manter: ${porQueFicamDeFora(deFora)}.`, null, { chave: CHAVE_DO_AVISO, actions: [deixarOcultos] })
    return
  }
  const quantos = manter.length === 1 ? '1 pino deste mapa mostrava aos jogadores um texto do Prelúdio que está oculto' : `${manter.length} pinos deste mapa mostravam aos jogadores textos do Prelúdio que estão ocultos`
  const fora = deFora.length === 0 ? '' : ` ${deFora.length === 1 ? '1 fica' : `${deFora.length} ficam`} de fora: ${porQueFicamDeFora(deFora)}.`
  avisoId = push('info', `${quantos}. Agora só vai o que foi revelado. Manter devolve a cada pino o texto que se lia nele, para quem já o via: ele passa a ter texto próprio e deixa de seguir o verbete. O nome de quem está oculto sai, menos o que já mudou no Prelúdio e o programa não reconhece: confira o texto depois.${fora}`, null, {
    chave: CHAVE_DO_AVISO,
    actions: [
      {
        label: 'Manter o que já se lia',
        run: () => {
          // A frase antes da troca: depois dela os pinos já não dizem por que ficaram de fora.
          const mantidos = manter.length === 1 ? '1 pino' : `${manter.length} pinos`
          const sobrou = deFora.length === 0 ? '' : ` ${deFora.length === 1 ? '1 ficou oculto' : `${deFora.length} ficaram ocultos`}: ${porQueFicamDeFora(deFora)}.`
          responder((pin) => (ids.has(pin.id) ? mantido(pin) : pin))
          useToastStore.getState().push('info', `Mantido em ${mantidos} o texto que já se lia.${sobrou}`)
        },
      },
      deixarOcultos,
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
    else if (estado.cache !== antes.cache && usePreludioNaMesa.getState().mesa !== null) {
      nomesJa()
      avisarPinosDeAntes()
    }
  })
  aoGravarExplorado(pinosNuncaLidos)
  subscribeToOpenings(() => {
    respondido = false
    lidosPorMapa.clear()
    nuncaGuardados.clear()
    mapaChegando = true
    publicarJa()
  })
  useMapStore.subscribe((estado, antes) => {
    if (estado.map !== antes.map && mapaChegando) mapaChegando = false
    else if (estado.map.pins !== antes.map.pins) guardarMexidos(estado.map, antes.map)
    if (estado.map.pins !== antes.map.pins || estado.map.props !== antes.map.props || estado.map.tokens !== antes.map.tokens) nomesJa()
  })
  useMapaNaTela.subscribe((estado, antes) => {
    if (estado.editor !== antes.editor) avisarPinosDeAntes()
  })
  publicarJa()
}
