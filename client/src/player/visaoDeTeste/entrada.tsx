// Sempre o primeiro import: liga os erros em arquivo antes de o resto da página carregar.
import '../../lib/ligarRegistroDeErros'
import '../../lib/ligarAnimacoes'
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ImagemDaMesa } from '../../components/ImagemDaMesa'
import { resolverComBase, resolverSoEmbutida } from '../../lib/midia'
import type { AjustesDaTelaDaDanca } from '../../minigames/danca/tela/DancaOverlay'
import { fontesLocais } from '../../minigames/danca/tela/musicaImportada'
import type { AjustesDaTelaDaPesca } from '../../minigames/pesca/tela/PescaOverlay'
import { abrirCanalDoNavegador, type Canal } from '../../net/visaoDeTeste/canal'
import { lerMensagemDoHost, SESSAO_VALIDA, type MensagemDaJanela } from '../../net/visaoDeTeste/protocoloDoCanal'
import type { FichaParaTeste, ModoDoTeste, PedidoDoTeste } from '../../net/visaoDeTeste/tipos'
import { Session, welcomeName } from '../main'
import { createPlayerConnection, type PlayerConnection, type StorageLike } from '../playerConnection'
import { instalarSonsDoJogador } from '../sonsDoJogador'
import { instalarSonsDosObjetos } from '../sonsDosObjetosDoJogador'
import { BarraDoTeste } from './BarraDoTeste'
import { criarBloqueioDoOlhar, instalarGuardaDeTeclado } from './bloqueioDeEntrada'
import { NoTeste, type InfoDoTeste } from './noTeste'
import { PedidosDoTeste } from './PedidosDoTeste'
import { RecadoDoOlhar } from './RecadoDoOlhar'
import { criarSocketDoCanal } from './socketDoCanal'

// JANELA DA VISÃO DE JOGADOR (`visao-jogador.html`): a tela do jogador de
// verdade (`Session`), ligada ao host de teste da janela principal pelo canal.
// Esta página não tem estado de jogo nem disco: tudo vem do host de teste
// (`net/visaoDeTeste/visaoDeTeste.ts`), e o que a tela guardaria no aparelho
// (ajustes, notas, nomes de lugares) fica em memória e some ao fechar.
//
// OLHAR x JOGAR: o modo é desta página e vale até ela fechar (trocar de ficha
// não o muda). Quem diz o modo da página nova é o host, no `config`: o painel
// abre no Jogar (o padrão, pedido do mestre em 12/11) e o "Ver tela" do Grupo
// no Olhar. No Olhar, o bloqueio da tela e a guarda do socket barram o que
// seria ação do jogador (menos a dança, que o mestre abriu de propósito); no Jogar os dois saem do caminho e tudo chega ao host
// de teste, que grava na camada de teste, nunca no mapa do mestre. Voltar ao
// Olhar liga os dois de novo: eles leem o modo a cada evento e a cada envio.

/** O `url` do cliente nunca é aberto (o socket é o canal): só identifica a origem nos avisos de erro. */
const URL_DO_TESTE = 'teste://visao'

/** A barra no alto e a tela do jogador no resto da janela. */
const RAIZ: CSSProperties = { position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }
/**
 * A tela do jogador abaixo da barra. A tela dele é feita de peças `position:
 * fixed` (mapa, HUD, véu): o `contain` faz desta caixa o ponto de referência
 * delas, e o jogo inteiro cabe embaixo da barra sem nenhuma peça saber.
 */
const TELA: CSSProperties = { position: 'relative', flex: '1 1 auto', minHeight: 0, overflow: 'hidden', contain: 'layout paint' }

/** A sessão desta janela: a que o Rust pôs (`window.__LB_VISAO__`) ou, no navegador, a do endereço (`?sessao=`). */
export function sessaoDaJanela(janela: Window): string | null {
  const doRust: unknown = Reflect.get(janela, '__LB_VISAO__')
  const valor = typeof doRust === 'string' ? doRust : new URLSearchParams(janela.location.search).get('sessao')
  return valor !== null && SESSAO_VALIDA.test(valor) ? valor : null
}

/** O "aparelho" da janela de teste: em memória, para nada do teste ficar no `localStorage` do app. */
export function armazenamentoEmMemoria(): StorageLike {
  const itens = new Map<string, string>()
  return {
    getItem: (chave) => itens.get(chave) ?? null,
    setItem: (chave, valor) => {
      itens.set(chave, valor)
    },
    removeItem: (chave) => {
      itens.delete(chave)
    },
  }
}

/** Quem esta janela é agora; muda a cada geração (ficha trocada, janela recarregada). */
interface Geracao {
  geracao: number
  codigo: string
  /** MÍDIA DA MESA: o começo das URLs das imagens neste computador; ausente = só as embutidas. */
  midia?: string
  nome: string
  ficha: FichaParaTeste
}

interface Lista {
  fichas: readonly FichaParaTeste[]
  fichaSelecionadaId: string | null
}

interface Ativa {
  geracao: number
  connection: PlayerConnection
  storage: StorageLike
}

const LISTA_VAZIA: Lista = { fichas: [], fichaSelecionadaId: null }

/**
 * MINIGAME DE DANÇA nesta janela: a música importada vem da pasta de mídia do
 * mestre (a mesma base das imagens, a `midia` do `config`), porque aqui não há
 * sala nem a rota `/sons/` dela; e a tela da dança entra na caixa da tela do
 * jogador (`tela`), embaixo da barra, que continua à vista e respondendo.
 * Sem base, a música vai pela sala, que esta janela não tem, e falha com a frase dela.
 */
function ajustesDaDanca(midia: string | undefined, tela: HTMLDivElement | null): AjustesDaTelaDaDanca {
  return {
    ...(midia === undefined ? {} : { fontesDaMusica: fontesLocais(midia) }),
    ...(tela === null ? {} : { raiz: tela }),
  }
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <main className="pe-page">
      <div className="pe-card">
        <p role="status" aria-live="polite" className="pe-lead">
          {children}
        </p>
      </div>
    </main>
  )
}

function VisaoDeJogador({ sessao, canal }: { sessao: string; canal: Canal }) {
  const [geracao, setGeracao] = useState<Geracao | null>(null)
  const [lista, setLista] = useState<Lista>(LISTA_VAZIA)
  const [ativa, setAtiva] = useState<Ativa | null>(null)
  const [hostName, setHostName] = useState<string | null>(null)
  const [encerrado, setEncerrado] = useState(false)
  // Jogar é o padrão; o `config` do host pode trocar (o "Ver tela" abre no Olhar).
  const [modo, setModo] = useState<ModoDoTeste>('jogar')
  /** A geração do último `config` aplicado: um `config` velho que chegue atrasado não muda o modo. */
  const ultimaGeracao = useRef(0)
  const [recado, setRecado] = useState(false)
  /** Os pedidos que esperam o mestre, da geração do último `config` (caça J6). */
  const [pedidos, setPedidos] = useState<readonly PedidoDoTeste[]>([])
  /** A caixa da tela do jogador (embaixo da barra): é onde a tela da dança, a da pesca e a do tiro entram. */
  const [tela, setTela] = useState<HTMLDivElement | null>(null)
  const midia = geracao === null ? undefined : geracao.midia
  // Mesma referência enquanto a base e a caixa não mudam: `fontesDaMusica` nova faria a dança baixar a música de novo.
  const danca = useMemo(() => ajustesDaDanca(midia, tela), [midia, tela])
  // Sem a caixa, a pesca (fixed, z-index 10000) iria para o `body` e cobriria a barra do teste.
  const pesca = useMemo<AjustesDaTelaDaPesca>(() => (tela === null ? {} : { raiz: tela }), [tela])
  // O cartão da ficha alheia lê daqui quais fichas seriam de um colega (o recorte não diz quem é NPC).
  const infoDoTeste = useMemo<InfoDoTeste>(() => ({ fichasDeJogador: new Set(lista.fichas.filter((ficha) => !ficha.npc).map((ficha) => ficha.id)) }), [lista.fichas])
  /** O modo lido pelo socket e pelo bloqueio a cada evento, sem recriar nenhum dos dois. */
  const modoRef = useRef(modo)
  modoRef.current = modo
  /** Número da próxima conexão: único na vida da página, através das gerações. */
  const proximaConexao = useRef(1)

  const enviar = useCallback((mensagem: MensagemDaJanela) => canal.enviar(mensagem), [canal])

  // O fio com o host de teste: o `ola` pede (ou repede, depois de recarregar) quem esta janela é.
  useEffect(() => {
    const parar = canal.ouvir((dado) => {
      const mensagem = lerMensagemDoHost(dado, sessao)
      if (mensagem === null) return
      switch (mensagem.tipo) {
        case 'config': {
          const { geracao: numero, codigo, nome, ficha, fichas, fichaSelecionadaId, midia, modo: modoDoHost } = mensagem
          setGeracao((atual) => (atual !== null && atual.geracao >= numero ? atual : { geracao: numero, codigo, nome, ficha, ...(midia !== undefined ? { midia } : {}) }))
          setLista({ fichas, fichaSelecionadaId })
          if (numero > ultimaGeracao.current) {
            ultimaGeracao.current = numero
            if (modoDoHost !== undefined) setModo(modoDoHost)
            // Os pedidos eram da ponte que saiu: a nova manda os dela.
            setPedidos([])
          }
          return
        }
        case 'pedidos':
          // Lista de outra geração (a de antes, ainda fechando) não vale aqui.
          if (mensagem.geracao === ultimaGeracao.current) setPedidos(mensagem.pedidos)
          return
        case 'fichas':
          setLista({ fichas: mensagem.fichas, fichaSelecionadaId: mensagem.fichaSelecionadaId })
          return
        case 'ping':
          // No ouvinte e não num timer: a janela minimizada (timers estrangulados) ainda responde.
          enviar({ de: 'janela', tipo: 'pong', sessao })
          return
        case 'encerrar':
          setEncerrado(true)
          return
        default:
          // `aberto`, `msg` e `derrubar` são do socket da conexão (`socketDoCanal.ts`).
          return
      }
    })
    enviar({ de: 'janela', tipo: 'ola', sessao })
    return parar
  }, [canal, sessao, enviar])

  // Uma conexão por geração. A de antes fecha antes de a nova abrir: o host só aceita a da geração dele.
  useEffect(() => {
    if (geracao === null || encerrado) return
    const storage = armazenamentoEmMemoria()
    const connection = createPlayerConnection({
      url: URL_DO_TESTE,
      code: geracao.codigo,
      name: geracao.nome,
      createSocket: () => {
        const conexao = proximaConexao.current
        proximaConexao.current += 1
        return criarSocketDoCanal({
          canal,
          sessao,
          geracao: geracao.geracao,
          conexao,
          modo: () => modoRef.current,
          observar: (data) => {
            const registrado = welcomeName(data)
            if (registrado !== null) setHostName(registrado)
          },
        })
      },
      storage,
      isHidden: () => document.visibilityState === 'hidden',
      aceitaGzip: false,
      // CUTSCENE EM VÍDEO: sem sala, o vídeo toca do disco do mestre, pela mesma base das imagens. Sem base, não chega.
      ...(geracao.midia === undefined ? {} : { baseDoVideo: geracao.midia }),
    })
    setHostName(null)
    setAtiva({ geracao: geracao.geracao, connection, storage })
    // SONS DE CLIMA: os mesmos do jogador, presos à conexão desta geração.
    const desinstalarSons = instalarSonsDoJogador(connection)
    // SONS DOS OBJETOS (0.6.41): aqui não há sala para baixar arquivo, então tocam os prontos.
    const desinstalarObjetos = instalarSonsDosObjetos(connection, { carregar: () => Promise.reject(new Error('a Visão de jogador não baixa áudio')) })
    return () => {
      desinstalarSons()
      desinstalarObjetos()
      connection.close()
    }
  }, [geracao, encerrado, canal, sessao])

  // Minimizada, a janela avisa o host: o recorte agendado do teste, que roda no thread do editor, para até ela voltar.
  useEffect(() => {
    const avisar = () => enviar({ de: 'janela', tipo: 'visibilidade', sessao, oculta: document.visibilityState === 'hidden' })
    document.addEventListener('visibilitychange', avisar)
    return () => document.removeEventListener('visibilitychange', avisar)
  }, [enviar, sessao])

  // Teclas com nada em foco (atalhos da tela do jogador na `window`): barradas no Olhar.
  useEffect(() => instalarGuardaDeTeclado(window, () => modoRef.current === 'olhar'), [])

  // O título da janela (barra do Windows) diz de quem é a tela.
  useEffect(() => {
    document.title = geracao === null ? 'Visão de jogador' : `Visão de jogador · ${geracao.ficha.nome}`
  }, [geracao])

  const mostrarRecado = useCallback(() => setRecado(true), [])
  const bloqueio = useMemo(() => criarBloqueioDoOlhar(() => modoRef.current === 'olhar', mostrarRecado), [mostrarRecado])
  // "Voltar", "Sair" ou "Reconectar" das telas de fim: o teste recomeça do zero com a mesma ficha.
  const recomecar = useCallback(() => enviar({ de: 'janela', tipo: 'ola', sessao }), [enviar, sessao])

  if (encerrado) return <Aviso>O teste acabou. Pode fechar esta janela.</Aviso>

  return (
    <div style={RAIZ}>
      {geracao !== null && (
        <BarraDoTeste
          ficha={geracao.ficha}
          modo={modo}
          onModo={setModo}
          fichas={lista.fichas}
          fichaSelecionadaId={lista.fichaSelecionadaId}
          onTrocarFicha={(tokenId) => enviar({ de: 'janela', tipo: 'trocar-ficha', sessao, tokenId })}
          // Quem esquece é o host de teste: a névoa nova chega no próximo snapshot, como para o jogador.
          onEsquecerTudo={() => enviar({ de: 'janela', tipo: 'esquecer', sessao })}
          onFechar={() => enviar({ de: 'janela', tipo: 'pedir-fechar', sessao })}
        />
      )}
      <div ref={setTela} style={TELA} {...bloqueio}>
        {ativa !== null && geracao !== null && ativa.geracao === geracao.geracao ? (
          <ImagemDaMesa.Provider key={ativa.geracao} value={geracao.midia === undefined ? resolverSoEmbutida : resolverComBase(geracao.midia)}>
            <NoTeste.Provider value={infoDoTeste}>
              <Session
                key={ativa.geracao}
                connection={ativa.connection}
                code={geracao.codigo}
                typedName={geracao.nome}
                hostName={hostName}
                onLeave={recomecar}
                onQuit={recomecar}
                storage={ativa.storage}
                onAcaoNoOlhar={modo === 'olhar' ? mostrarRecado : undefined}
                ajustesDaDanca={danca}
                ajustesDaPesca={pesca}
                // A barraca de tiro entra na mesma caixa que a pesca (só a raiz muda).
                ajustesDoTiro={pesca}
              />
            </NoTeste.Provider>
          </ImagemDaMesa.Provider>
        ) : (
          <Aviso>Abrindo a tela do jogador…</Aviso>
        )}
      </div>
      {recado && modo === 'olhar' && <RecadoDoOlhar onPassarParaJogar={() => setModo('jogar')} onFechar={() => setRecado(false)} />}
      {/* Fora da tela do jogador: o bloqueio do Olhar não pega a resposta do mestre. */}
      <PedidosDoTeste pedidos={pedidos} onResponder={(id, botao, texto) => enviar({ de: 'janela', tipo: 'responder-pedido', sessao, id, botao, texto })} />
    </div>
  )
}

const raiz = document.getElementById('root')
if (!raiz) throw new Error('visao-jogador.html sem #root')
const sessao = sessaoDaJanela(window)
createRoot(raiz).render(
  <StrictMode>
    {sessao === null ? (
      <Aviso>Esta janela abre pelo botão Visão de jogador, no livro da mesa do editor.</Aviso>
    ) : (
      <VisaoDeJogador sessao={sessao} canal={abrirCanalDoNavegador()} />
    )}
  </StrictMode>,
)
