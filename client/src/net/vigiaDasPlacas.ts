/**
 * QUEM VIGIA AS PLACAS DE PRESSÃO (29/12/2026; regra em `regras/placa/`), um só para os dois donos do mundo: o app do mestre
 * (`doApp/placaNoApp.ts`) e a Visão de jogador (`visaoDeTeste/placasDeTeste.ts`, que grava só na camada de teste). Quando alguém pisa, a
 * placa afunda e roda a lista "Ao acionar" dela pelo mesmo motor da alavanca, fora do Ctrl+Z: é o mundo que anda.
 *
 * - Quem passa correndo conta: a placa afunda por um instante e volta.
 * - Com duas placas "enquanto há peso" na mesma porta, quem sai de uma não fecha o que a outra segura (`regras/placa/seguram.ts`).
 * - A escondida aparece quando o pé de um jogador a afunda, salvo se o mestre mandou continuar escondida.
 * - O aviso traz "Desfazer" enquanto o que ela fez está de pé; quando o peso sai, vira um relato curto e some.
 */
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import { emperraAgora } from '../regras/automacao/condicao'
import { ecoDaPeca } from '../regras/ecoDoMecanismo'
import { comPlaca, ehPlaca, modoDaPlaca, placaApertada, placaGasta, placaLigada } from '../regras/placa/estado'
import { passaramPelaPlaca, pesosNaPlaca, type PesoNaPlaca } from '../regras/placa/pesos'
import type { ToastAction, ToastKind } from '../stores/toastStore'
import type { MapData, Prop, Token } from '../types/map'
import type { ToastSink } from './avisosDaPonte'
import type { AoRodar, MotorDaAutomacao, OndeAcionar } from './motorDaAutomacao'
import { mudam, mudaram, type AutomacaoFeita } from './ponte/automacaoNaPonte'

/** O dono do mundo das placas: de onde a vigia lê e para onde ela grava e fala. */
export interface DonoDasPlacas {
  /** O mapa da cena (`sceneId` ausente = a aberta); `null` = fora do mundo. */
  mapaDaCena(sceneId: string | undefined): MapData | null
  /** Onde este mapa está agora (o mestre pode ter trocado de cena no meio); `null` = fora do mundo. */
  cenaDoMapa(mapaId: string): Pick<OndeAcionar, 'sceneId'> | null
  /** O mapa em que se mede quem pesa: o mesmo, sem o que o mestre ainda leva na mão. */
  paraPesar(map: MapData): MapData
  gravar(sceneId: string | undefined, transform: (map: MapData) => MapData): void
  motor: Pick<MotorDaAutomacao, 'apertar' | 'soltar' | 'rodar'>
  /** As fichas que a rotina de um estado trocado não leva ao posto. */
  fixas(): ReadonlySet<string>
  /** Leva cada rodada da lista à sala; `quemPisou` recebe o "a quem tocou". */
  entregar(quemPisou?: string): AoRodar
  estados(): readonly EstadoDoMundo[]
  /** Quem conta como jogador, lido uma vez por conferência. */
  ehJogador(): (ficha: Token) => boolean
  /** Quem joga com esta ficha. */
  donoDaFicha(tokenId: string): string | undefined
  /** O recado só dela; sem dono, ninguém lê. */
  recado(playerId: string | undefined, texto: string): void
  avisos: Pick<ToastSink, 'push' | 'dismiss'>
  /** Roda `rodar` daqui a `ms`; devolve o cancelar. */
  esperar(ms: number, rodar: () => void): () => void
}

export interface VigiaDasPlacas {
  /** Relê a cena: quem pisou, quem saiu e a placa que o mestre desligou. */
  conferir(sceneId: string | undefined): void
  /** Esquece onde cada um estava neste mapa: na próxima conferência só conta quem está em cima, nunca quem passou. */
  esquecer(mapaId: string): void
  parar(): void
}

/** Quanto a placa fica afundada quando alguém só passou por cima. */
const PASSADA_MS = 700
/** Uma placa pode mexer no que outra pesa: relê a cena até assentar, e para aqui se não assentar. */
const VOLTAS_MAX = 8
const MS_POR_S = 1000
const PRAZO_DO_RELATO_MS = 6_000
/** Quanto a pergunta ainda espera o mestre depois que o peso saiu. */
const PRAZO_DA_PERGUNTA_MS = 10_000
const GRUPO = 'Placas de pressão'
const CEDEU = 'O chão cedeu sob os seus pés.'

/** As placas ligadas da cena, lembradas pela lista de objetos: a cena sem placa sai logo. */
const placasPorLista = new WeakMap<readonly Prop[], readonly string[]>()
function placasLigadas({ props }: MapData): readonly string[] {
  const lembradas = placasPorLista.get(props)
  if (lembradas !== undefined) return lembradas
  const ids = props.filter(placaLigada).map((p) => p.id)
  placasPorLista.set(props, ids)
  return ids
}

const comNome = ({ tipo, nome }: PesoNaPlaca): string => (nome !== '' ? nome.charAt(0).toUpperCase() + nome.slice(1) : tipo === 'jogador' || tipo === 'npc' ? 'Alguém' : 'Algo')

/** "Bia pisou na placa" e "Barril em cima da placa". */
const oQueHouve = (quem: PesoNaPlaca, placa: string): string => `${comNome(quem)} ${quem.tipo === 'jogador' || quem.tipo === 'npc' ? 'pisou na' : 'em cima da'} ${placa}`

/** O aviso da placa que ainda está afundada; `passou` = ninguém parou em cima. */
type NaTela = { tipo: 'feito'; id: string; quem: PesoNaPlaca; placa: string; passou: boolean } | { tipo: 'pergunta'; texto: string; botoes: readonly ToastAction[] }

export function criarVigiaDasPlacas(dono: DonoDasPlacas): VigiaDasPlacas {
  /** O último mapa conferido de cada cena, como veio e como se pesou nele. */
  const visto = new Map<string, { map: MapData; pesado: MapData }>()
  /** As placas que funcionavam na última conferência: a que saiu daqui foi o mestre que desligou. */
  const ligadas = new Map<string, readonly string[]>()
  const passando = new Map<string, () => void>()
  const rodouEm = new Map<string, number>()
  const naTela = new Map<string, NaTela>()
  const sujas = new Set<string | undefined>()
  let rodando = false

  const mudarAPlaca = (sceneId: string | undefined, id: string, mudar: (prop: Prop) => Prop): void =>
    dono.gravar(sceneId, (map) => {
      const antes = map.props.find((p) => p.id === id)
      const depois = antes === undefined ? undefined : mudar(antes)
      return depois === undefined || antes === depois ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
    })

  const mostrar = (chave: string, tipo: ToastKind, texto: string, prazo: number | null, botoes: readonly ToastAction[] = []): string => {
    const tirar = (): void => {
      naTela.delete(chave)
    }
    const actions = botoes.map((botao): ToastAction => ({ ...botao, run: () => { tirar(); botao.run() } }))
    return dono.avisos.push(tipo, texto, prazo, { actions, grupo: GRUPO, sempreEmCaixa: true, chave: `placa:${chave}`, onDismiss: tirar })
  }

  /** O peso saiu: o que estava na tela vira relato curto, e a pergunta sem resposta ainda espera um pouco. */
  const contarASaida = (chave: string, voltaram: number): void => {
    const aviso = naTela.get(chave)
    naTela.delete(chave)
    if (aviso === undefined) return
    if (aviso.tipo === 'pergunta') {
      mostrar(chave, 'instrucao', aviso.texto, PRAZO_DA_PERGUNTA_MS, aviso.botoes)
      return
    }
    const { id, quem, placa, passou } = aviso
    if (passou) {
      const feito = voltaram === 0 ? '' : voltaram === 1 ? ': 1 coisa mudou e voltou' : `: ${voltaram} coisas mudaram e voltaram`
      mostrar(chave, 'info', `${comNome(quem)} passou pela ${placa}${feito}.`, PRAZO_DO_RELATO_MS)
    } else if (voltaram > 0) mostrar(chave, 'info', `A ${placa} subiu: ${voltaram === 1 ? '1 coisa voltou' : `${voltaram} coisas voltaram`}.`, PRAZO_DO_RELATO_MS)
    else dono.avisos.dismiss(id)
  }

  /** Afundada por quem não está em cima: sobe sozinha daqui a um instante. */
  const subirLogo = (mapaId: string, chave: string): void => {
    passando.get(chave)?.()
    passando.set(chave, dono.esperar(PASSADA_MS, () => {
      passando.delete(chave)
      reconferir(mapaId)
    }))
  }

  const rodar = (sceneId: string | undefined, mapaId: string, placa: Prop, chave: string, quem: PesoNaPlaca, passou: boolean): void => {
    const { automacao } = placa
    if (automacao === undefined || automacao.quem === 'mestre' || automacao.efeitos.length === 0) return
    const enquanto = modoDaPlaca(placa) === 'enquanto'
    const ultima = rodouEm.get(chave)
    if (!enquanto && ultima !== undefined && Date.now() - ultima < automacao.travaS * MS_POR_S) return
    const quemPisou = quem.tipo === 'jogador' ? dono.donoDaFicha(quem.id) : undefined
    const { emperrada } = automacao
    // Só por estado: a mochila de quem pisou não chega aqui.
    if (emperrada?.quando.tipo === 'estado' && emperraAgora(emperrada, dono.estados(), [])) {
      if (emperrada.fraseAoJogador) dono.recado(quemPisou, emperrada.frase)
      return
    }
    const agir = (cena: Pick<OndeAcionar, 'sceneId'>, soPassou: boolean): void => {
      rodouEm.set(chave, Date.now())
      const onde: OndeAcionar = { ...cena, acionavel: { tipo: 'objeto', id: placa.id } }
      const map = dono.mapaDaCena(onde.sceneId)
      const frase = map === null ? undefined : ecoDaPeca(map, onde.acionavel)?.frase
      const feita: AutomacaoFeita | null = enquanto ? dono.motor.apertar(onde, dono.fixas(), dono.entregar(quemPisou)) : dono.motor.rodar(onde, 'jogador', dono.fixas(), dono.entregar(quemPisou))
      if (feita === null) return
      if (frase !== undefined) dono.recado(quemPisou, frase)
      const id = mostrar(chave, 'info', `${oQueHouve(quem, feita.nome)}: ${mudaram(feita.quantas)}.`, null, [{ label: 'Desfazer', run: feita.desfazer }])
      naTela.set(chave, { tipo: 'feito', id, quem, placa: feita.nome, passou: soPassou })
    }
    if (automacao.quem !== 'aprova') {
      agir(sceneId === undefined ? {} : { sceneId }, passou)
      return
    }
    const deixar = (): void => {
      // Enquanto o mestre pensava, a cena pode ter mudado de lugar, a placa pode ter sido desligada e o peso pode ter saído.
      const cena = dono.cenaDoMapa(mapaId)
      const agora = cena === null ? undefined : dono.mapaDaCena(cena.sceneId)?.props.find((p) => p.id === placa.id)
      if (cena === null || agora === undefined || !placaLigada(agora)) return
      const jaSaiu = enquanto && !placaApertada(agora)
      if (jaSaiu) {
        subirLogo(mapaId, chave)
        mudarAPlaca(cena.sceneId, placa.id, (p) => comPlaca(p, true))
      }
      agir(cena, jaSaiu)
    }
    const texto = `${oQueHouve(quem, 'placa de pressão')}. Deixar? ${mudam(automacao.efeitos.filter(({ ligado }) => ligado).length)}.`
    const botoes: readonly ToastAction[] = [{ label: 'Deixar', run: deixar }, { label: 'Recusar', run: () => {} }]
    mostrar(chave, 'instrucao', texto, null, botoes)
    naTela.set(chave, { tipo: 'pergunta', texto, botoes })
  }

  const afundar = (sceneId: string | undefined, mapaId: string, placa: Prop, chave: string, pesos: readonly PesoNaPlaca[], passaram: readonly PesoNaPlaca[]): void => {
    const todos = [...pesos, ...passaram]
    const jogador = todos.find(({ tipo }) => tipo === 'jogador')
    const quem = jogador ?? todos[0]
    if (quem === undefined) return
    const revela = placa.secret === true && placa.placa?.naoAparece !== true && jogador !== undefined
    if (pesos.length === 0) subirLogo(mapaId, chave)
    mudarAPlaca(sceneId, placa.id, (p) => {
      if (!revela) return comPlaca(p, true)
      const { secret: _escondida, ...aVista } = comPlaca(p, true)
      return aVista
    })
    if (revela) dono.recado(dono.donoDaFicha(jogador.id), CEDEU)
    rodar(sceneId, mapaId, placa, chave, quem, pesos.length === 0)
  }

  const soltar = (sceneId: string | undefined, placa: Prop, chave: string): void => {
    mudarAPlaca(sceneId, placa.id, (p) => comPlaca(p, false))
    if (modoDaPlaca(placa) !== 'enquanto' || placa.automacao?.quem === 'mestre') return
    contarASaida(chave, dono.motor.soltar({ acionavel: { tipo: 'objeto', id: placa.id }, ...(sceneId === undefined ? {} : { sceneId }) }, dono.fixas(), dono.entregar()))
  }

  /** O mestre desligou a placa com alguém em cima: ela sobe agora, porque depois ninguém mais olha para ela. */
  const soltarAsDesligadas = (sceneId: string | undefined, map: MapData): void => {
    const [eram, sao] = [ligadas.get(map.id) ?? [], placasLigadas(map)]
    ligadas.set(map.id, sao)
    for (const id of eram) {
      const placa = sao.includes(id) ? undefined : map.props.find((p) => p.id === id)
      if (placa !== undefined && ehPlaca(placa) && placaApertada(placa) && !placaGasta(placa)) soltar(sceneId, placa, `${map.id}|${id}`)
    }
  }

  const conferirCena = (sceneId: string | undefined): void => {
    const map = dono.mapaDaCena(sceneId)
    if (map === null) return
    const antes = visto.get(map.id)
    if (antes?.map === map) return
    const pesado = dono.paraPesar(map)
    visto.set(map.id, { map, pesado })
    soltarAsDesligadas(sceneId, map)
    const era = antes?.pesado
    if (era !== undefined && era.tokens === pesado.tokens && era.props === pesado.props && era.trens === pesado.trens) return
    const ehJogador = dono.ehJogador()
    for (const id of placasLigadas(map)) {
      // A de agora: a placa anterior desta mesma volta pode ter mexido nela.
      const vivo = dono.mapaDaCena(sceneId)
      const agora = vivo === null ? null : dono.paraPesar(vivo)
      const placa = agora?.props.find((p) => p.id === id)
      if (agora === null || placa === undefined || !placaLigada(placa)) continue
      const chave = `${map.id}|${id}`
      const pesos = pesosNaPlaca(agora, placa, ehJogador)
      if (!placaApertada(placa)) afundar(sceneId, map.id, placa, chave, pesos, era === undefined ? [] : passaramPelaPlaca(era, pesado, placa, ehJogador))
      else if (pesos.length === 0 && !passando.has(chave) && !placaGasta(placa)) soltar(sceneId, placa, chave)
    }
  }

  function conferir(sceneId: string | undefined): void {
    sujas.add(sceneId)
    if (rodando) return
    rodando = true
    try {
      for (let volta = 0; volta < VOLTAS_MAX && sujas.size > 0; volta += 1) {
        const destaVolta = [...sujas]
        sujas.clear()
        for (const cena of destaVolta) conferirCena(cena)
      }
    } finally {
      sujas.clear()
      rodando = false
    }
  }

  const esquecer = (mapaId: string): void => {
    visto.delete(mapaId)
  }

  /** Confere de novo a cena deste mapa, onde ela estiver agora. */
  function reconferir(mapaId: string): void {
    esquecer(mapaId)
    const cena = dono.cenaDoMapa(mapaId)
    if (cena !== null) conferir(cena.sceneId)
  }

  return {
    conferir,
    esquecer,
    parar() {
      for (const cancelar of passando.values()) cancelar()
      passando.clear()
    },
  }
}
