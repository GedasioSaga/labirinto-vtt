import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { PAGINA_DA_JANELA_DO_PRELUDIO, SESSAO_DA_JANELA_VALIDA } from '../../lib/janelaDoPreludio'
import { abrirCanalDoNavegador, type Canal } from '../../net/visaoDeTeste/canal'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { receberDaJanela } from '../aoLado/estado'
import { registrarSalvarNaJanela } from '../aoFechar'
import type { OndeEsta } from '../estado/lugar'
import { usePreludio } from '../estado/preludio'
import { definirAvisoDeMudanca } from './mudancas'
import { marcarJanelaDoPreludio, type DepsDaMesa, type FocoNoPreludio } from './portaDaJanela'
import { definirFimDaColocacao, terminarColocacao, useColocacaoDoPreludio } from '../../stores/colocacaoDoPreludio'
import { sceneMaps } from '../../stores/adventureStore'
import { useImagemAosJogadores, type JogadorNaMesa } from '../../stores/imagemAosJogadoresStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { mapaNaMemoriaAgora } from '../mesa/catalogo'
import { abrirFichaNaCena } from '../mesa/irParaAMesa'
import { temEndereco, useMapaNaTela } from '../mesa/mapaNaTela'
import { mostrarImagemNaMesa } from '../mesa/mostrarImagem'
import { porSecaoNaMesa, porVerbeteNaMesa } from './porNaMesa'
import { lerCenarioAgora, type FimDoLerAgora } from '../../stores/mesaDoPino'
import type { LigaCena } from '../../lib/preparo/tipos'
import type { Pin } from '../../types/map'
import { fazerMapa } from './mapaQueNasce'
import { relerOQueMudou } from './relerOQueMudou'
import { haBonecoNaTela, usarRetratoNoBoneco } from './retratoNoBoneco'
import { gravarFichaPelaMesa } from './verbeteNaMesa'
import {
  idDoMapaParaOFio,
  JOGADORES_NO_FIO_MAX,
  lerPedidoDoPreludio,
  lerSecaoParaOMapa,
  motivoParaOFio,
  NA_MESA_MAX,
  nomeDoCanal,
  nomeParaOFio,
  recadoDaMesa,
  type CorpoDoRecado,
  type EstadoDaMesa,
  type ItemNaMesa,
  type PedidoDoPreludio,
  type SecaoParaOMapa,
} from './protocolo'

/**
 * O FIO, VISTO DA MESA (a janela principal). Baixa no primeiro "Abrir o
 * Prelúdio" e vive enquanto a principal viver.
 *
 * - Abre a janela pelo Rust (`abrir_janela_preludio`), ou um popup no navegador.
 * - Confere cada pedido do Prelúdio (`lerPedidoDoPreludio`) e só então aplica:
 *   o `ir-a-mesa` passa pela mesma porta dos links do Livro do mestre.
 * - Conta ao Prelúdio o mapa, a cena e o pino selecionado, só quando mudam.
 * - Repassa o que a principal gravou em preparo/ (o Revelar do Livro), e relê
 *   o que o Prelúdio gravou.
 * - Fechar a principal pede à janela que grave antes (`aoFechar.ts`); o Rust
 *   derruba a janela depois.
 */

const CHAVE_DA_SESSAO = 'lb-preludio:sessao-da-janela'
const NOME_DO_POPUP = 'labirinto-preludio'
const EVENTO_FECHADA = 'preludio-janela:fechada'
/** O estado vai no máximo a cada tanto (arrastar a câmera mexe nas lojas o tempo todo). */
const ESTADO_A_CADA_MS = 150
/** Sem `ping` por isto, a janela conta como sumida (fechou no navegador, travou). */
const VIVA_MS = 6000
/** O prazo para a janela gravar ao fechar a principal (o `aoFechar` tem 5 s no total). */
const ESPERA_DA_GRAVACAO_MS = 4500
const VIGIA_DO_POPUP_MS = 500

const FALTA_GRAVAR = 'O Prelúdio não gravou a última mudança, e a janela abriria com o texto de antes. Veja se há espaço no disco e abra de novo: ele tenta gravar outra vez.'
const NAO_RESPONDEU = 'A janela do Prelúdio não respondeu a tempo: o que ela ainda não gravou pode se perder.'

interface Mesa {
  abrir(foco: FocoNoPreludio | null): Promise<void>
  /** A janela grava e fecha, porque o Prelúdio vai para o lado do mapa. `null` = fechou; senão, o motivo (a janela fica aberta). */
  fechar(): Promise<string | null>
}

let unica: Mesa | null = null
let depsAtuais: DepsDaMesa | null = null

/** A mesa desta janela principal (uma só); `deps` = sempre a mais nova (o App redesenha). */
export function mesaDoPreludio(deps: DepsDaMesa): Mesa {
  depsAtuais = deps
  unica ??= criarMesa(sessaoDaMesa(window.sessionStorage), abrirCanalDoNavegador)
  return unica
}

/** A sessão sobrevive a recarregar a principal: a janela aberta continua no mesmo canal. */
export function sessaoDaMesa(armazenamento: Pick<Storage, 'getItem' | 'setItem'> | null): string {
  try {
    const guardada = armazenamento?.getItem(CHAVE_DA_SESSAO) ?? null
    if (guardada !== null && SESSAO_DA_JANELA_VALIDA.test(guardada)) return guardada
  } catch {
    // Sem armazenamento: uma sessão nova a cada abertura da principal.
  }
  const nova = crypto.randomUUID()
  try {
    armazenamento?.setItem(CHAVE_DA_SESSAO, nova)
  } catch {
    // Idem.
  }
  return nova
}

function nomeDoPino(nome: string | undefined, tipo: string): string {
  const limpo = nome?.trim() ?? ''
  if (limpo !== '') return limpo
  return tipo === 'interrogacao' ? 'Pino ?' : tipo === 'exclamacao' ? 'Pino !' : 'Pino sem nome'
}

const SEM_MAPA: EstadoDaMesa = { mapa: null, cena: null, pino: null }

/** A chave do mapa que está na tela, se um link pode achá-lo depois; `null` = nenhum mapa, ou um que não mora na pasta dos mapas. */
function chaveNaTela(): string | null {
  const { editor, caminho } = useMapaNaTela.getState()
  const chave = editor ? idDoMapaParaOFio(mapaNaMemoriaAgora()?.chave) : null
  return chave !== null && temEndereco(caminho, chave) ? chave : null
}

/** O que está em jogo na mesa agora, no tamanho do fio. Fora do editor não há mapa aberto, mesmo com o último ainda na memória. */
export function estadoDaMesaAgora(): EstadoDaMesa {
  const { sala, campanhaId } = usePreludioNaMesa.getState()
  const estado = oQueEstaNaTela()
  return sala ? { ...estado, sala: { campanhaId, jogadores: jogadoresParaOFio() } } : estado
}

function jogadoresParaOFio(): JogadorNaMesa[] {
  const cabem = useImagemAosJogadores.getState().jogadores.filter(({ id }) => idDoMapaParaOFio(id) !== null)
  return cabem.slice(0, JOGADORES_NO_FIO_MAX).map(({ id, nome, agora }) => ({ id, nome: nomeParaOFio(nome), agora }))
}

function oQueEstaNaTela(): EstadoDaMesa {
  if (!useMapaNaTela.getState().editor) return SEM_MAPA
  const { map, selection, selectedPinId } = useMapStore.getState()
  const { adventure, activeSceneId, pasta } = useAdventureStore.getState()
  const agenda = adventure?.agenda
  const cena = adventure?.scenes.find((uma) => uma.id === activeSceneId)
  // O pino aberto no painel (`selectedPinId`: clique, "ir ao pino") ou o único item da seleção, se for pino.
  const unico = selection.length === 1 ? selection[0] : undefined
  const pinoId = selectedPinId ?? (unico?.kind === 'pin' ? unico.id : null)
  const pino = pinoId === null ? undefined : map.pins.find((um) => um.id === pinoId)
  return {
    mapa: { nome: nomeParaOFio(map.name.trim() || 'Mapa sem nome'), chave: chaveNaTela() },
    cena: cena === undefined ? null : { id: cena.id, nome: nomeParaOFio(cena.name.trim() || 'Cena sem nome') },
    pino: pino === undefined ? null : { id: pino.id, nome: nomeParaOFio(nomeDoPino(pino.nome, pino.kind)) },
    ...(agenda === undefined ? {} : { hoje: { dia: agenda.agora.dia, calendario: agenda.calendario ?? null, pastaId: pasta?.pastaId ?? null } }),
  }
}

/** As seções do Prelúdio que um pino usa: a dele (P3) e as das entradas do "?" (P5), sem repetir, no tamanho do fio. */
function secoesDoPino(pin: Pin): SecaoParaOMapa[] {
  const secoes: SecaoParaOMapa[] = []
  const vistas = new Set<string>()
  for (const fonte of [pin.fonte, ...(pin.falas ?? []).map((fala) => fala.fonte)]) {
    const noFio = fonte === undefined ? null : lerSecaoParaOMapa(fonte)
    if (noFio === null) continue
    const chave = `${noFio.verbeteId}\n${noFio.formaId}\n${noFio.secaoId}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    secoes.push(noFio)
  }
  return secoes
}

/**
 * "NA MESA" (P3): os pinos ligados a uma seção do Prelúdio, no mapa aberto e
 * nas cenas dele que estão na memória, no tamanho do fio. O "?" com entradas
 * ligadas (P5) aparece uma vez por seção. Pino com id que não cabe no fio fica
 * de fora (a lista inteira seria recusada do outro lado).
 */
export function itensNaMesaAgora(): ItemNaMesa[] {
  const chave = chaveNaTela()
  if (chave === null) return []
  const aventura = useAdventureStore.getState()
  const nomeDaCena = (sceneId: string) => aventura.adventure?.scenes.find((cena) => cena.id === sceneId)?.name ?? ''
  const itens: ItemNaMesa[] = []
  for (const [sceneId, mapa] of sceneMaps(aventura, useMapStore.getState().map)) {
    for (const pin of mapa.pins) {
      // A cena vai como está ('' = mapa sem cenas): id torto não vai, senão o link não acharia a cena.
      if (idDoMapaParaOFio(pin.id) === null || (sceneId !== '' && idDoMapaParaOFio(sceneId) === null)) continue
      for (const fonteNoFio of secoesDoPino(pin)) {
        itens.push({
          pinoId: pin.id,
          nome: nomeParaOFio(nomeDoPino(pin.nome, pin.kind)),
          kind: pin.kind === 'exclamacao' || pin.kind === 'interrogacao' ? pin.kind : 'outro',
          chave,
          sceneId,
          cena: nomeParaOFio(nomeDaCena(sceneId)),
          ...fonteNoFio,
        })
        if (itens.length >= NA_MESA_MAX) return itens
      }
    }
  }
  return itens
}

/**
 * "LER AGORA" pedido pelo Prelúdio (P4): só um "!" do mapa ABERTO (a mesma
 * chave), achado pela cena e pelo id. O texto é o do pino (a cópia em dia da
 * seção), nunca o que viesse pelo fio; quem confere a cena de cada jogador é o host.
 */
export function lerAgoraPeloPreludio(alvo: LigaCena): FimDoLerAgora {
  const chave = chaveNaTela()
  if (chave === null || chave !== alvo.chave) return { ok: false, motivo: 'Este pino não está no mapa aberto. Use Mostrar no mapa antes.' }
  let pin: Pin | undefined
  for (const [sceneId, mapa] of sceneMaps(useAdventureStore.getState(), useMapStore.getState().map)) {
    if (sceneId === alvo.sceneId) pin = mapa.pins.find((um) => um.id === alvo.pinoId)
  }
  if (pin === undefined) return { ok: false, motivo: 'O pino não está mais no mapa.' }
  if (pin.kind !== 'exclamacao') return { ok: false, motivo: 'Ler agora é do ! (cenário).' }
  return lerCenarioAgora(pin, null)
}

/** O mestre clicou na janela do Prelúdio, e o resultado (o mapa aberto, a ferramenta na mão) está nesta: ela vem para a frente. */
function trazerParaAFrente(): void {
  if (!isTauri()) return
  const janela = getCurrentWindow()
  // Sem a permissão do sistema a janela só não vem sozinha; o que ela mostra está certo do mesmo jeito.
  void janela.unminimize().then(() => janela.setFocus()).catch(() => undefined)
}

function criarMesa(sessao: string, abrirCanal: (nome: string) => Canal): Mesa {
  const canal = abrirCanal(nomeDoCanal(sessao))
  let aberta = false
  let ultimoSinal = Number.NEGATIVE_INFINITY
  let focoPendente: FocoNoPreludio | null = null
  /** Onde a janela disse que está; `null` = ela ainda não abriu o Prelúdio. */
  let ondeElaEsta: OndeEsta | null = null
  let ultimoEstado = ''
  let relogioDoEstado: ReturnType<typeof setTimeout> | null = null
  let gravacoes = 0
  /** As releituras do que a janela gravou, e quantas vezes ela já trocou de mão (abriu, fechou): `aJanelaSaiu`. */
  let relida: Promise<void> = Promise.resolve()
  let trocas = 0
  const esperandoGravacao = new Map<number, (motivo: string | null) => void>()
  let popup: Window | null = null
  let vigiaDoPopup: ReturnType<typeof setInterval> | null = null

  const enviar = (corpo: CorpoDoRecado) => canal.enviar(recadoDaMesa(sessao, corpo))
  const viva = () => Date.now() - ultimoSinal < VIVA_MS

  let ultimosNaMesa = ''
  const mandarEstado = (sempre: boolean) => {
    const estado = estadoDaMesaAgora()
    const texto = JSON.stringify(estado)
    if (sempre || texto !== ultimoEstado) {
      ultimoEstado = texto
      enviar({ tipo: 'estado', estado })
    }
    // "Na mesa" (P3): os pinos ligados do mapa aberto, só quando mudam.
    const itens = itensNaMesaAgora()
    const textoDosItens = JSON.stringify(itens)
    if (!sempre && textoDosItens === ultimosNaMesa) return
    ultimosNaMesa = textoDosItens
    enviar({ tipo: 'na-mesa', itens })
  }
  const agendarEstado = () => {
    if (!aberta || relogioDoEstado !== null) return
    relogioDoEstado = setTimeout(() => {
      relogioDoEstado = null
      mandarEstado(false)
    }, ESTADO_A_CADA_MS)
  }
  const mandarFoco = () => {
    if (focoPendente === null) return
    if ('lugar' in focoPendente) enviar({ tipo: 'abrir-lugar', onde: focoPendente })
    else if ('quadroId' in focoPendente) enviar({ tipo: 'abrir-quadro', quadroId: focoPendente.quadroId, formaId: focoPendente.formaId })
    else enviar({ tipo: 'abrir-verbete', verbeteId: focoPendente.verbeteId, aba: focoPendente.aba, secaoId: focoPendente.secaoId ?? null })
    focoPendente = null
  }

  /**
   * A janela grava tudo e responde. A que está calada há muito tempo pode só estar minimizada (o navegador segura os
   * relógios dela): pergunta do mesmo jeito, e só sem resposta vale como sumida, que não tem o que gravar.
   */
  const salvarNaJanela = (): Promise<string | null> => {
    if (!aberta) return Promise.resolve(null)
    const semResposta = viva() ? NAO_RESPONDEU : null
    gravacoes += 1
    const pedido = gravacoes
    return new Promise((resolver) => {
      const relogio = setTimeout(() => {
        esperandoGravacao.delete(pedido)
        resolver(semResposta)
      }, ESPERA_DA_GRAVACAO_MS)
      esperandoGravacao.set(pedido, (motivo) => {
        clearTimeout(relogio)
        resolver(motivo)
      })
      enviar({ tipo: 'salvar-agora', pedido })
    })
  }

  const marcarAberta = (estado: boolean) => {
    aberta = estado
    marcarJanelaDoPreludio(estado)
    registrarSalvarNaJanela(estado ? salvarNaJanela : null)
    if (!estado) {
      ultimoSinal = Number.NEGATIVE_INFINITY
      for (const responder of esperandoGravacao.values()) responder(null)
      esperandoGravacao.clear()
    }
  }

  /**
   * A janela fechou. O que ela gravou é relido ANTES de o painel ao lado do mapa poder abrir: com a memória de antes, a
   * primeira tecla nele gravava o texto velho por cima do novo.
   */
  const aJanelaSaiu = async () => {
    trocas += 1
    const minha = trocas
    ultimoSinal = Number.NEGATIVE_INFINITY
    await relida
    await usePreludio.getState().salvarPendentes()
    // Outra janela abriu nesse meio: ela continua valendo.
    if (minha !== trocas) return
    // Antes de o painel aparecer, e uma vez só: o aviso de fechada que chega depois não o tira de onde o mestre já foi.
    if (ondeElaEsta !== null) receberDaJanela(ondeElaEsta)
    ondeElaEsta = null
    marcarAberta(false)
  }

  /** A janela apareceu (abriu, recarregou, ou a principal recarregou com ela aberta). */
  const conectou = () => {
    const nova = !viva()
    ultimoSinal = Date.now()
    if (!aberta) marcarAberta(true)
    if (nova) {
      mandarEstado(true)
      mandarFoco()
    }
  }

  const atender = (pedido: PedidoDoPreludio) => {
    switch (pedido.tipo) {
      case 'ola':
        trocas += 1
        ultimoSinal = Number.NEGATIVE_INFINITY
        ondeElaEsta = null
        conectou()
        return
      case 'estou-em':
        ondeElaEsta = pedido.onde
        return
      case 'ping':
        conectou()
        enviar({ tipo: 'pong', n: pedido.n })
        return
      case 'ir-a-mesa': {
        const deps = depsAtuais
        if (deps === null) {
          enviar({ tipo: 'resposta', pedido: pedido.pedido, ok: false, motivo: 'A mesa ainda não está pronta.' })
          return
        }
        // A mesma porta dos links do Livro. O trabalho não salvo volta como pergunta: quem clicou está na outra janela.
        const numero = pedido.pedido
        void deps.abrirNaMesa(pedido.alvo, pedido.naoSalvo ?? 'devolver').then((abertura) => {
          if (abertura.t === 'decidir') {
            enviar({ tipo: 'precisa-decidir', pedido: numero, mapa: nomeParaOFio(abertura.mapa) })
            return
          }
          if (abertura.t === 'abriu') trazerParaAFrente()
          enviar({ tipo: 'resposta', pedido: numero, ok: abertura.t === 'abriu', motivo: abertura.t === 'falhou' ? motivoParaOFio(abertura.motivo) : null })
        })
        return
      }
      case 'ir-a-ficha': {
        const motivo = useMapaNaTela.getState().editor ? abrirFichaNaCena({ tipo: 'ficha', ...pedido.ficha }, pedido.nome) : 'Nenhum mapa aberto na janela principal.'
        if (motivo === null) trazerParaAFrente()
        enviar({ tipo: 'resposta', pedido: pedido.pedido, ok: motivo === null, motivo })
        return
      }
      case 'mudou':
        // Não deu para ler: a memória fica como está, e a próxima gravação junta as duas mudanças.
        // Junto com as de antes: a do quadro não entra na fila da loja, e o painel abriria sem esperar o texto que veio antes dela.
        relida = Promise.all([relida, relerOQueMudou(pedido.mudanca).catch(() => undefined)]).then(() => undefined)
        return
      case 'gravou':
        esperandoGravacao.get(pedido.pedido)?.(pedido.motivo)
        esperandoGravacao.delete(pedido.pedido)
        return
      case 'por-no-mapa':
        void porSecaoNaMesa(pedido.pedido, pedido.fonte, pedido.kind).then((motivo) => contarOPor(pedido.pedido, motivo))
        return
      case 'cancelar-por':
        if (useColocacaoDoPreludio.getState().pendente?.pedido === pedido.pedido) terminarColocacao('cancelado')
        return
      case 'ler-agora': {
        const fim = lerAgoraPeloPreludio(pedido.alvo)
        enviar({ tipo: 'resposta', pedido: pedido.pedido, ok: fim.ok, motivo: fim.ok ? null : motivoParaOFio(fim.motivo) })
        return
      }
      case 'por-verbete':
        void porVerbeteNaMesa(pedido.pedido, pedido.fonte, pedido.como, pedido.ficha).then((motivo) => contarOPor(pedido.pedido, motivo))
        return
      case 'gravar-ficha':
        void gravarFichaPelaMesa(pedido.pastaId, pedido.personagem).then((motivo) => responder(pedido.pedido, motivo))
        return
      case 'fazer-mapa':
        void fazerMapa(pedido.mapa).then((motivo) => responder(pedido.pedido, motivo))
        return
      case 'retrato-no-boneco':
        void (pedido.conferir ? haBonecoNaTela(pedido.fonte) : usarRetratoNoBoneco(pedido.fonte)).then((motivo) => responder(pedido.pedido, motivo))
        return
      case 'mostrar-imagem':
        void mostrarImagemNaMesa(pedido.imagem).then((motivo) => responder(pedido.pedido, motivo))
        return
    }
  }

  /** O que a mesa gravou a pedido do Prelúdio, ou o motivo de não gravar. */
  const responder = (pedido: number, motivo: string | null) => enviar({ tipo: 'resposta', pedido, ok: motivo === null, motivo: motivo === null ? null : motivoParaOFio(motivo) })

  /** O "Pôr no mapa" preparado (`porNaMesa.ts`): esperando o clique do mestre, ou o motivo da recusa. */
  const contarOPor = (pedido: number, motivo: string | null) => {
    if (motivo === null) trazerParaAFrente()
    enviar({ tipo: 'pondo', pedido, andamento: motivo === null ? 'esperando' : 'recusado', motivo: motivo === null ? null : motivoParaOFio(motivo) })
  }
  definirFimDaColocacao((pedido, fim) => {
    if (aberta) enviar({ tipo: 'pondo', pedido, andamento: fim, motivo: null })
  })

  canal.ouvir((dado) => {
    const pedido = lerPedidoDoPreludio(dado, sessao)
    if (pedido !== null) atender(pedido)
  })

  // O Revelar do Livro do mestre (e o resto que a principal grava em preparo/) vai à janela.
  definirAvisoDeMudanca((mudanca) => {
    if (aberta) enviar({ tipo: 'mudou', mudanca })
  })

  // Só mexe no fio quando o que a faixa mostra pode ter mudado (arrastar token troca o mapa, não os pinos).
  let referencias: readonly unknown[] = []
  const conferirLojas = () => {
    if (!aberta) return
    const { map, selection, selectedPinId } = useMapStore.getState()
    const { adventure, activeSceneId, pasta, dir, cache } = useAdventureStore.getState()
    // `map.id`, a pasta e o diretório dão a chave do mapa (a faixa "Ligar a cena aberta" da sessão);
    // o `cache` traz os pinos ligados das cenas de fundo ("Na mesa").
    const agora = [map.id, map.name, map.pins, selection, selectedPinId, adventure, activeSceneId, pasta, dir, cache]
    if (agora.length === referencias.length && agora.every((valor, indice) => valor === referencias[indice])) return
    referencias = agora
    agendarEstado()
  }
  useMapStore.subscribe(conferirLojas)
  useAdventureStore.subscribe(conferirLojas)
  // Voltar ao menu não mexe nas lojas do mapa: é a tela que diz que ele fechou.
  useMapaNaTela.subscribe(agendarEstado)
  usePreludioNaMesa.subscribe((estado, antes) => {
    if (estado.sala !== antes.sala || estado.campanhaId !== antes.campanhaId) agendarEstado()
  })
  useImagemAosJogadores.subscribe((estado, antes) => {
    if (estado.jogadores !== antes.jogadores) agendarEstado()
  })

  const pararDeVigiarPopup = () => {
    if (vigiaDoPopup !== null) clearInterval(vigiaDoPopup)
    vigiaDoPopup = null
  }

  if (isTauri()) {
    // O X do sistema na janela do Prelúdio. Se uma janela nova abrir logo depois, o `ola` dela marca de novo.
    listen(EVENTO_FECHADA, () => void aJanelaSaiu()).catch(() => {
      // Sem o evento, a faixa e o aviso ao fechar só param pelo prazo do ping.
    })
  }

  const abrirNoNavegador = () => {
    const aberto = window.open(`${PAGINA_DA_JANELA_DO_PRELUDIO}?sessao=${encodeURIComponent(sessao)}`, NOME_DO_POPUP, 'popup,width=1280,height=820')
    if (aberto === null) throw new Error('o navegador bloqueou a janela nova')
    aberto.focus()
    popup = aberto
    pararDeVigiarPopup()
    vigiaDoPopup = setInterval(() => {
      if (popup !== aberto || !aberto.closed) return
      pararDeVigiarPopup()
      popup = null
      void aJanelaSaiu()
    }, VIGIA_DO_POPUP_MS)
  }

  return {
    async abrir(foco) {
      if (foco !== null) focoPendente = foco
      // A janela que nasce lê o disco: o que esta ainda não gravou (a tela cheia que acabou de fechar, o painel que saiu) vai antes.
      if (!aberta && !(await usePreludio.getState().salvarPendentes())) {
        depsAtuais?.avisar(FALTA_GRAVAR)
        return
      }
      let nasceu = false
      try {
        if (isTauri()) nasceu = await invoke<boolean>('abrir_janela_preludio', { sessao })
        else if (popup === null || popup.closed) {
          abrirNoNavegador()
          nasceu = true
        } else popup.focus()
      } catch (erro) {
        depsAtuais?.avisar(`O Prelúdio não abriu em janela: ${erro instanceof Error ? erro.message : String(erro)}`)
        return
      }
      trocas += 1
      marcarAberta(true)
      // Janela já conversando: o foco vai já. Janela nascendo: vai no `ola` dela, e o último sinal ainda é o da que fechou.
      if (nasceu) ultimoSinal = Number.NEGATIVE_INFINITY
      else if (viva()) mandarFoco()
    },
    async fechar() {
      const motivo = await salvarNaJanela()
      if (motivo !== null) return motivo
      try {
        if (isTauri()) await invoke('fechar_janela_preludio')
        else {
          pararDeVigiarPopup()
          popup?.close()
          popup = null
        }
      } catch (erro) {
        return `A janela do Prelúdio não fechou: ${erro instanceof Error ? erro.message : String(erro)}`
      }
      await aJanelaSaiu()
      return null
    },
  }
}
