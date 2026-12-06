import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { LivroDaFicha } from '../components/EscolherDoLivro'
import type { QuemEditaAMecanica } from '../components/batalha/MecanicaDaTecnica'
import { FichaDoSistema } from '../components/dbt/registroDeFichas'
import type { AcoesDoPente } from '../components/EquipamentoDaFicha'
import { InventarioDaFicha } from '../components/InventarioDaFicha'
import { UsarItemFora } from '../components/UsarItemFora'
import { LivroDeRegras } from '../components/LivroDeRegras'
import type { ResumoDoLivro } from '../lib/livroDeRegras'
import { cliqueDaTela, comAjustes, valorDaParte, type Ajuste } from '../lib/ajusteDaFicha'
import { abasComCartaoSemNome, avisoDeCartaoSemNome, type Personagem } from '../lib/personagem'
import type { CapituloDoLivro, SistemaDeRpg } from '../lib/sistemaDeRpg'
import type { TokenDoPersonagem } from '../net/protocoloDoPersonagem'
import type { CarriedItem } from '../types/map'
import type { BackpackColleague } from './PlayerBackpack'
import type { AjustePendente, EnvioDePersonagem, LivroDoJogador, SalvarPersonagem } from './playerConnection'
import './PlayerFicha.css'

export interface PlayerFichaProps {
  /** O sistema da aventura; `null`/`undefined` = sem sistema (a tela diz isso, em vez de uma ficha vazia). */
  sistema: SistemaDeRpg | null | undefined
  /** Os personagens das fichas (tokens) dele, como o host mandou. */
  personagens: readonly Personagem[]
  /** As fichas (tokens) dele, com ou sem personagem: a sem personagem ganha "Criar". */
  tokens: readonly TokenDoPersonagem[]
  envio: EnvioDePersonagem | undefined
  /** Aberta pelo teclado: aparece já, sem animação. */
  instant?: boolean
  onCriar: (tokenId: string) => boolean
  onSalvar: (base: Personagem, rascunho: Personagem) => SalvarPersonagem
  /** AJUSTE RÁPIDO fora da edição (−/+, "-50", transformação): `false` = não saiu (fora da mesa). Ausente = sem − e +. */
  onAjustar?: (personagemId: string, ajuste: Ajuste) => boolean
  /**
   * Transformações, rodada 2 (rede-1): os personagens com carta na ordem da batalha que a tela dele vê. Neles, a forma
   * liga e desliga só pelo menu da batalha (o host recusa o pedido da ficha): o cartão sai sem o "Ativar". Ausente = nenhum.
   */
  personagensNaBatalha?: readonly string[]
  /** Os ajustes que a mesa ainda não confirmou: a ficha os mostra por cima da que ela mandou. */
  ajustesPendentes?: readonly AjustePendente[]
  /** O último ajuste não foi confirmado: a ficha voltou ao que a mesa tem. */
  ajusteFalhou?: boolean
  onClose: () => void
  /** Pede uma imagem ao aparelho, já reduzida para viajar; `null` = cancelou. */
  escolherImagem: () => Promise<string | null>
  /** LIVRO DE REGRAS: o resumo que veio com o sistema. Ausente = o sistema não tem livro (sem botão "Livro"). */
  resumoDoLivro?: ResumoDoLivro
  /** O livro que ele pediu ao mestre, como está agora. */
  livroDeRegras?: LivroDoJogador
  /** Pede o livro ao mestre (abrir o "Livro", ou o "Escolher do livro" da edição). */
  onPedirLivro?: () => boolean
  /**
   * INVENTÁRIO do personagem: a mochila do token ligado a ele e os colegas
   * encostados nesse token. `undefined` = o token não está no mapa desta tela.
   */
  inventarioDe?: (personagemId: string) => InventarioDoJogador | undefined
  /**
   * SALA LAN: a ficha que a mesa manda não traz a mochila (`paraOFio`); a do
   * jogador é a do boneco (`inventarioDe`), migrada a aventura ou não. A aba
   * Itens conta esta, e a edição não a troca pela cópia vazia do rascunho. Sem
   * o "Passar para a mochila": o Salvar do jogador não leva mochila
   * (`partesMudadas`), e os cartões sairiam da aba sem chegar a ela. Ausente =
   * a ficha traz a mochila (o site do Lobby).
   */
  mochilaNoBoneco?: boolean
  /** "Dar a…" um colega encostado: o mesmo pedido do "Comigo" (`item.give`). */
  onDarItem?: (itemId: string, toTokenId: string) => void
  /** ITEM QUE ILUMINA: "Acender"/"Apagar" o item da ficha `tokenId` (`item.acender`). */
  onAcenderItem?: (tokenId: string, itemId: string, acesa: boolean) => void
  /** Fase 8: o "Usar" fora da batalha do item com efeito, da ficha `tokenId` na ficha `alvoTokenId` (`item.usar`); o motivo da recusa, ou `null`. */
  onUsarItem?: (tokenId: string, vagaId: string, alvoTokenId: string) => Promise<string | null>
  /**
   * O RECARREGAR da arma equipada, fora da batalha (o cartão do alto da aba "Mochila e equipamento"): a
   * ficha (token) dona da mochila (`InventarioDoJogador.tokenId`; o site do Lobby não tem), a arma e a
   * pilha de bala. Na sala LAN é o pedido `mochila.recarregar`, que o host confere; no site, as mudanças
   * da mochila. O motivo da recusa, ou `null`. Ausente = o cartão só lê.
   */
  onRecarregarArma?: (tokenId: string | undefined, armaVagaId: string, balaVagaId: string) => Promise<string | null>
  /** Por que o Recarregar fica desligado agora (na batalha a recarga é pela vez; sem internet); ausente = pode. */
  motivoDoRecarregar?: string | null
  /**
   * O toque "Arma padrão" na arma equipada (bugs de 28/11/2026): o dono marca qual arma a técnica com "Dano da
   * Arma" usa. Na sala LAN é o pedido `mochila.padrao`, que o host confere; no site, as mudanças da mochila.
   * O motivo da recusa, ou `null`. Ausente = o cartão só mostra qual é a padrão.
   */
  onMarcarArmaPadrao?: (tokenId: string | undefined, vagaId: string, marcar: boolean) => Promise<string | null>
  /**
   * SÓ LER (o site do Lobby, na ficha de um colega): sem "Editar", sem o ajuste
   * rápido (−/+), sem "Criar" e sem "Dar a…". Ausente = como sempre (edita).
   */
  somenteLeitura?: boolean
  /**
   * A edição abriu ("Editar", ou a ficha que acabou de nascer): quem chama
   * guarda o que precisa daquele instante (o site do Lobby guarda a `rev` que
   * vira a `baseRev` das mudanças do "Salvar").
   */
  aoAbrirEdicao?: (personagem: Personagem) => void
  /**
   * Construtor de mecânicas C2: na mesa (LAN), o dono monta a mecânica da
   * técnica e ela vai ao mestre como proposta (`'dono'`). Ausente = só lê o
   * resumo: o site do Lobby ainda não leva a mecânica (sem caminho na nuvem).
   */
  quemEditaAMecanica?: QuemEditaAMecanica
}

/** O inventário da ficha do jogador: o que o token carrega e a quem dá para passar. */
export interface InventarioDoJogador {
  itens: CarriedItem[]
  colegas: BackpackColleague[]
  /** ITEM QUE ILUMINA: a ficha (token) dona da mochila, que o "Acender" pede ao host. Ausente = sem o botão. */
  tokenId?: string
}

/** Sistema só com catálogos: a mesma lista vazia a cada render, para o índice da busca não refazer à toa. */
const SEM_CAPITULOS: readonly CapituloDoLivro[] = []

const FOCAVEIS = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

const ERRO_AO_CRIAR = 'A mesa não criou a ficha. Confira a conexão e tente de novo.'
const ERRO_AO_SALVAR = 'A mesa não confirmou o que você salvou. A ficha continua aberta: salve de novo.'
const ERRO_SEM_CONEXAO = 'Não deu para pedir agora: confira a conexão com a mesa e tente de novo.'
const AVISO_AJUSTE_FALHOU = 'A mesa não confirmou o último ajuste: a ficha mostra o que ela tem.'

const SEM_AJUSTES: readonly AjustePendente[] = []

/** O boneco fora desta tela: na sala LAN não há mochila a mostrar (a da ficha não vem pelo fio). */
const SEM_ITENS: readonly CarriedItem[] = []

/** A ficha em edição: `base` é como ela estava quando a edição abriu (o "Salvar" manda só o que mudou desde ela). */
interface Edicao {
  base: Personagem
  rascunho: Personagem
}

/** O envio que esta tela começou. `antes`: o id do envio que já existia — a resposta dele não é a deste. */
interface Espera {
  tipo: EnvioDePersonagem['tipo']
  antes: number | undefined
}

/**
 * FICHA DE PERSONAGEM do jogador, em tela cheia (o botão "Ficha" da barra).
 * O miolo é a MESMA ficha do mestre (`FichaDePersonagem`): lê por padrão e,
 * em "Editar", cada número e texto vira campo num RASCUNHO até "Salvar" —
 * sem pedir licença ao mestre. Sem "Tipo" (Jogador/NPC é do mestre).
 *
 * O "Salvar" só termina quando a mesa confirma (`envio`): confirmado, a
 * ficha sai da edição já com o que a mesa gravou; recusado (ou a conexão
 * caiu), a ficha continua aberta com o rascunho, e o aviso diz o que houve.
 * A edição do mestre chega ao vivo: fora da edição a ficha muda na hora; em
 * edição, o aviso conta, e o "Salvar" troca só as partes que o jogador mexeu.
 *
 * Fora da edição, o AJUSTE RÁPIDO (−/+ do HP e dos atributos, o "-50", o
 * "Ativar" da transformação) vai na hora, sem Salvar: a ficha mostra o
 * valor já (`ajustesPendentes` por cima da que a mesa mandou) e a conexão o
 * junta com os cliques do mesmo instante num pedido só.
 */
export function PlayerFicha({
  sistema,
  personagens,
  tokens,
  envio,
  instant = false,
  onCriar,
  onSalvar,
  onAjustar,
  personagensNaBatalha,
  ajustesPendentes = SEM_AJUSTES,
  ajusteFalhou = false,
  onClose,
  escolherImagem,
  resumoDoLivro,
  livroDeRegras,
  onPedirLivro,
  inventarioDe,
  mochilaNoBoneco = false,
  onDarItem,
  onUsarItem,
  onAcenderItem,
  onRecarregarArma,
  onMarcarArmaPadrao,
  motivoDoRecarregar = null,
  somenteLeitura = false,
  aoAbrirEdicao,
  quemEditaAMecanica = 'ninguem',
}: PlayerFichaProps) {
  const tituloId = useId()
  const livroTituloId = useId()
  const raizRef = useRef<HTMLDivElement>(null)
  /** O "Livro" aberto no lugar da ficha. A edição (rascunho) continua guardada enquanto ele lê. */
  const [vendoLivro, setVendoLivro] = useState(false)
  const [escolhidoId, setEscolhidoId] = useState<string | null>(null)
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [espera, setEspera] = useState<Espera | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [perguntaDeSaida, setPerguntaDeSaida] = useState(false)

  const idMostrado = edicao === null ? escolhidoId : edicao.base.id
  const mostrado = personagens.find((personagem) => personagem.id === idMostrado) ?? personagens.at(0)
  // Só lendo, não há "Criar": a ficha sem personagem fica como "sem ficha por enquanto".
  const semPersonagem = somenteLeitura ? [] : tokens.filter((token) => token.personagemId === null)
  const mudou = edicao !== null && edicao.rascunho !== edicao.base
  const salvando = espera !== null

  useEffect(() => {
    const quemAbriu = document.activeElement
    raizRef.current?.focus()
    return () => {
      if (quemAbriu instanceof HTMLElement && quemAbriu !== document.body && quemAbriu.isConnected) quemAbriu.focus()
    }
  }, [])

  // A resposta da mesa ao envio desta tela: só quando TODOS os pedidos dele responderam.
  useEffect(() => {
    if (espera === null || envio === undefined || envio.id === espera.antes || envio.pendentes.length > 0) return
    setEspera(null)
    if (envio.falhou) {
      setErro(espera.tipo === 'criar' ? ERRO_AO_CRIAR : ERRO_AO_SALVAR)
      return
    }
    setErro(null)
    if (espera.tipo === 'salvar') {
      setEdicao(null)
      return
    }
    // A ficha que nasceu já chegou (o host a manda antes da resposta): abre em edição, para preencher.
    const nascida = envio.personagemId === null ? undefined : personagens.find((personagem) => personagem.id === envio.personagemId)
    if (nascida === undefined) return
    setEscolhidoId(nascida.id)
    setEdicao({ base: nascida, rascunho: nascida })
    aoAbrirEdicao?.(nascida)
  }, [envio, espera, personagens, aoAbrirEdicao])

  // O mestre tirou a ficha dele (ou apagou o personagem) no meio da edição: não há mais o que salvar.
  const editandoSumiu = edicao !== null && !personagens.some((personagem) => personagem.id === edicao.base.id)
  useEffect(() => {
    if (!editandoSumiu) return
    setEdicao(null)
    setPerguntaDeSaida(false)
    setErro('Esta ficha não está mais com você: a mesa a tirou enquanto você editava.')
  }, [editandoSumiu])

  const criar = (tokenId: string) => {
    const antes = envio?.id
    if (!onCriar(tokenId)) {
      setErro(ERRO_SEM_CONEXAO)
      return
    }
    setErro(null)
    setEspera({ tipo: 'criar', antes })
  }

  const salvar = () => {
    if (edicao === null) return
    // B14: cartão sem nome não vai à mesa (o disco do mestre o gravaria "Sem nome").
    const faltaNome = avisoDeCartaoSemNome(abasComCartaoSemNome(edicao.rascunho), sistema ?? undefined)
    if (faltaNome !== null) {
      setPerguntaDeSaida(false)
      setErro(faltaNome)
      return
    }
    const antes = envio?.id
    const resultado = onSalvar(edicao.base, edicao.rascunho)
    setPerguntaDeSaida(false)
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    setErro(null)
    if (resultado.nada) setEdicao(null)
    else setEspera({ tipo: 'salvar', antes })
  }

  const cancelar = () => {
    setEdicao(null)
    setErro(null)
    setPerguntaDeSaida(false)
  }

  const sistemaPronto = sistema === null || sistema === undefined ? null : sistema
  // A ficha otimista: os ajustes que a mesa ainda não confirmou, por cima da que ela mandou — o "−" responde na hora.
  const mostradoComAjustes = useMemo(() => {
    if (mostrado === undefined || sistemaPronto === null) return mostrado
    const deste = ajustesPendentes.filter((ajuste) => ajuste.personagemId === mostrado.id)
    return deste.length === 0 ? mostrado : comAjustes(mostrado, sistemaPronto, deste)
  }, [mostrado, sistemaPronto, ajustesPendentes])
  const inventario = mostrado === undefined ? undefined : inventarioDe?.(mostrado.id)
  // O Recarregar do cartão da arma equipada: só o dono, na mochila que esta tela mostra.
  const penteDoEquipado: AcoesDoPente | undefined =
    onRecarregarArma === undefined || somenteLeitura || inventario === undefined
      ? undefined
      : {
          recarregar: (arma, balaVagaId) => onRecarregarArma(inventario.tokenId, arma.id, balaVagaId),
          motivo: motivoDoRecarregar,
          ...(onMarcarArmaPadrao === undefined ? {} : { armaPadrao: (arma: CarriedItem, marcar: boolean) => onMarcarArmaPadrao(inventario.tokenId, arma.id, marcar) }),
        }
  const ajustar =
    somenteLeitura || onAjustar === undefined || mostrado === undefined
      ? undefined
      : (ajuste: Ajuste) => {
          // Conserto das fichas F1 (bug 5): o número diz de qual valor ele partiu (o que a tela mostrava) e já vem no limite; o cartão liga ou desliga.
          const naTela = mostradoComAjustes ?? mostrado
          const comPartida =
            sistemaPronto !== null ? cliqueDaTela(naTela, sistemaPronto, ajuste) : ajuste.parte === 'cartao' ? ajuste : { ...ajuste, de: valorDaParte(naTela, ajuste.parte, ajuste.chave) }
          if (!onAjustar(mostrado.id, comPartida)) setErro(ERRO_SEM_CONEXAO)
        }
  // O livro que chegou do mestre, do sistema que está aqui (o de outro sistema não vale).
  const livroQueChegou = livroDeRegras !== undefined && livroDeRegras.estado === 'pronto' && sistemaPronto !== null && livroDeRegras.sistemaId === sistemaPronto.id ? livroDeRegras : null
  // A ficha e o leitor usam o sistema COM o livro quando ele já chegou: é daí que o "Escolher do livro" tira os itens.
  const sistemaComLivro = useMemo(
    () => (sistemaPronto === null || livroQueChegou === null ? sistemaPronto : { ...sistemaPronto, livro: livroQueChegou.livro, catalogos: livroQueChegou.catalogos }),
    [sistemaPronto, livroQueChegou],
  )
  // Mestre de antes do livro manda o sistema com tudo dentro: aí o livro já está aqui, sem pedido.
  const livroNoSistema = sistemaPronto !== null && (sistemaPronto.livro !== undefined || sistemaPronto.catalogos !== undefined)
  const temLivro = sistemaPronto !== null && (livroNoSistema || resumoDoLivro !== undefined)
  const livroDaFicha: LivroDaFicha | undefined =
    sistemaPronto !== null && !livroNoSistema && resumoDoLivro !== undefined && onPedirLivro !== undefined
      ? {
          resumo: resumoDoLivro,
          estado: livroDeRegras === undefined ? 'ausente' : livroDeRegras.estado === 'chegando' ? 'chegando' : livroQueChegou !== null ? 'pronto' : 'falhou',
          pedir: () => {
            onPedirLivro()
          },
        }
      : undefined
  const livroParaLer = sistemaComLivro !== null && (sistemaComLivro.livro !== undefined || sistemaComLivro.catalogos !== undefined) ? sistemaComLivro : null

  /** "Livro": o leitor no lugar da ficha; o livro é pedido ao mestre na primeira vez (ou depois de falhar). */
  const abrirLivro = () => {
    setVendoLivro(true)
    // O botão some com a troca: o foco fica na tela, e não perdido no `body`.
    raizRef.current?.focus()
    if (livroDaFicha !== undefined && (livroDaFicha.estado === 'ausente' || livroDaFicha.estado === 'falhou')) livroDaFicha.pedir()
  }
  const voltarAFicha = () => {
    setVendoLivro(false)
    raizRef.current?.focus()
  }

  /** Fechar (Esc, X): com rascunho mudado, pergunta antes de jogar fora o que ele escreveu. */
  const pedirFechar = () => {
    if (mudou) setPerguntaDeSaida(true)
    else onClose()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Tela por cima do mapa: nenhuma tecla daqui vale como atalho do jogo (I, Esc do medir...).
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      // Lendo o livro, o Esc volta à ficha: fecha a camada de cima, não a tela inteira.
      if (vendoLivro) voltarAFicha()
      else pedirFechar()
      return
    }
    if (event.key !== 'Tab') return
    const itens = Array.from(raizRef.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])
    const primeiro = itens.at(0)
    const ultimo = itens.at(-1)
    if (primeiro === undefined || ultimo === undefined) return
    if (event.shiftKey && (document.activeElement === primeiro || document.activeElement === raizRef.current)) {
      event.preventDefault()
      ultimo.focus()
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault()
      primeiro.focus()
    }
  }

  const editadoNaMesa = edicao !== null && mostradoComAjustes !== undefined && mostradoComAjustes !== edicao.base && !salvando

  return (
    <div
      ref={raizRef}
      className="pp-ficha"
      role="dialog"
      aria-modal="true"
      aria-labelledby={vendoLivro ? livroTituloId : tituloId}
      tabIndex={-1}
      data-instant={instant ? '' : undefined}
      onKeyDown={onKeyDown}
    >
      <header className="pp-ficha__topo">
        <div className="pp-ficha__titulo">
          {vendoLivro && sistemaPronto !== null ? (
            <p className="lb-eyebrow" id={livroTituloId}>
              Livro de regras · {sistemaPronto.nome}
            </p>
          ) : (
            <p className="lb-eyebrow">Ficha de personagem{sistemaPronto === null ? '' : ` · ${sistemaPronto.nome}`}</p>
          )}
        </div>
        <div className="pp-ficha__acoes">
          {vendoLivro ? (
            <button type="button" className="lb-btn" onClick={voltarAFicha}>
              Voltar à ficha
            </button>
          ) : (
            temLivro && (
              <button type="button" className="lb-btn lb-btn--ghost" onClick={abrirLivro}>
                Livro
              </button>
            )
          )}
          {!vendoLivro && !somenteLeitura && sistemaPronto !== null && mostradoComAjustes !== undefined && edicao === null && (
            <button
              type="button"
              className="lb-btn"
              onClick={() => {
                setEdicao({ base: mostradoComAjustes, rascunho: mostradoComAjustes })
                aoAbrirEdicao?.(mostradoComAjustes)
              }}
            >
              Editar
            </button>
          )}
          {!vendoLivro && edicao !== null && (
            <>
              <button type="button" className="lb-btn lb-btn--ghost" disabled={salvando} onClick={cancelar}>
                Cancelar
              </button>
              <button type="button" className="lb-btn lb-btn--primary" disabled={salvando} onClick={salvar}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </>
          )}
          <button type="button" className="lb-btn pp-ficha__fechar" aria-label="Fechar a ficha" onClick={pedirFechar}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {!vendoLivro && sistemaPronto !== null && personagens.length > 1 && (
          <ul className="pp-ficha__personagens" aria-label="Seus personagens">
            {personagens.map((personagem) => (
              <li key={personagem.id}>
                <button
                  type="button"
                  className="lb-btn lb-btn--compact"
                  aria-pressed={mostrado !== undefined && personagem.id === mostrado.id}
                  // Trocar de ficha no meio da edição largaria o rascunho sem perguntar.
                  disabled={edicao !== null}
                  onClick={() => setEscolhidoId(personagem.id)}
                >
                  {personagem.nome}
                </button>
              </li>
            ))}
          </ul>
        )}
      </header>
      {perguntaDeSaida && (
        <div className="pp-ficha__aviso" data-tom="erro" role="alert">
          <span>A ficha tem mudanças que não foram salvas.</span>
          <button type="button" className="lb-btn lb-btn--compact" onClick={() => setPerguntaDeSaida(false)}>
            Continuar editando
          </button>
          <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" onClick={onClose}>
            Descartar e fechar
          </button>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" disabled={salvando} onClick={salvar}>
            Salvar
          </button>
        </div>
      )}
      {erro !== null && (
        <p className="pp-ficha__aviso" data-tom="erro" role="alert">
          {erro}
        </p>
      )}
      {ajusteFalhou && edicao === null && !vendoLivro && (
        <p className="pp-ficha__aviso" role="status">
          {AVISO_AJUSTE_FALHOU}
        </p>
      )}
      {editadoNaMesa && (
        <p className="pp-ficha__aviso" aria-live="polite">
          Esta ficha mudou na mesa enquanto você editava. O Salvar troca só o que você mexeu.
        </p>
      )}
      {vendoLivro ? (
        <div className="pp-ficha__corpo pp-ficha__corpo--livro">
          {livroParaLer !== null ? (
            <LivroDeRegras sistema={livroParaLer} livro={livroParaLer.livro ?? SEM_CAPITULOS} catalogos={livroParaLer.catalogos} />
          ) : livroDaFicha !== undefined && livroDaFicha.estado === 'falhou' ? (
            <div className="pp-ficha__vazio" role="alert">
              <p>Não deu para trazer o livro da mesa. Confira a conexão e tente de novo.</p>
              <button type="button" className="lb-btn lb-btn--primary" onClick={() => livroDaFicha.pedir()}>
                Tentar de novo
              </button>
            </div>
          ) : (
            <div className="pp-ficha__vazio" role="status">
              <p>Trazendo o livro de regras da mesa…</p>
            </div>
          )}
        </div>
      ) : (
        <div className="pp-ficha__corpo">
          {sistemaPronto === null ? (
            <div className="pp-ficha__vazio">
              <h2 id={tituloId}>Ficha de personagem</h2>
              <p>O mestre ainda não escolheu um sistema de RPG para esta aventura. Quando escolher, a sua ficha aparece aqui.</p>
            </div>
          ) : mostradoComAjustes === undefined ? (
            <SemFicha tituloId={tituloId} sistema={sistemaPronto} semPersonagem={semPersonagem} criando={espera?.tipo === 'criar'} onCriar={criar} />
          ) : (
            <>
              {semPersonagem.length > 0 && edicao === null && (
                <div className="pp-ficha__sem-ficha">
                  {semPersonagem.map((token) => (
                    <button key={token.tokenId} type="button" className="lb-btn lb-btn--compact" disabled={salvando} onClick={() => criar(token.tokenId)}>
                      Criar ficha de {token.nome || 'ficha sem nome'}
                    </button>
                  ))}
                </div>
              )}
              <FichaDoSistema
                personagem={edicao === null ? mostradoComAjustes : edicao.rascunho}
                sistema={sistemaComLivro ?? sistemaPronto}
                editando={edicao !== null}
                onChange={(rascunho) => setEdicao((atual) => (atual === null ? atual : { ...atual, rascunho }))}
                escolherImagem={escolherImagem}
                tituloId={tituloId}
                tipoEditavel={false}
                quemEditaAMecanica={quemEditaAMecanica}
                livro={livroDaFicha}
                onAjustar={ajustar}
                formasPeloMenu={mostrado !== undefined && personagensNaBatalha?.includes(mostrado.id) === true}
                inventario={
                  inventario === undefined ? undefined : (
                    <InventarioDaFicha
                      itens={inventario.itens}
                      acoes={
                        onDarItem === undefined || somenteLeitura
                          ? undefined
                          : (item) => (
                              <>
                                {/* ITEM QUE ILUMINA: o dono acende o item; a luz anda com a ficha. */}
                                {item.luz !== undefined && onAcenderItem !== undefined && inventario.tokenId !== undefined && (
                                  <AcenderItem item={item} tokenId={inventario.tokenId} onAcender={onAcenderItem} />
                                )}
                                {/* Fase 8: o item com efeito (a frase veio do host) se usa fora da batalha; quem recusa, com o motivo, é o host. */}
                                {item.efeitoResumo !== undefined && onUsarItem !== undefined && inventario.tokenId !== undefined && (
                                  <UsarDaFicha item={item} tokenId={inventario.tokenId} nome={mostradoComAjustes?.nome ?? 'Você'} colegas={inventario.colegas} onUsar={onUsarItem} />
                                )}
                                <DarAColega item={item} colegas={inventario.colegas} onDar={onDarItem} />
                              </>
                            )
                      }
                    />
                  )
                }
                // Na sala LAN a mochila é a do boneco, também na edição (o rascunho não a tem: `paraOFio`).
                mochilaDoBoneco={mochilaNoBoneco ? (inventario?.itens ?? SEM_ITENS) : undefined}
                penteDoEquipado={penteDoEquipado}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}

interface SemFichaProps {
  tituloId: string
  sistema: SistemaDeRpg
  semPersonagem: readonly TokenDoPersonagem[]
  criando: boolean
  onCriar: (tokenId: string) => void
}

/** O sistema existe e ele ainda não tem personagem: "Criar minha ficha", ou uma por ficha (token) quando ele tem várias. */
function SemFicha({ tituloId, sistema, semPersonagem, criando, onCriar }: SemFichaProps) {
  if (semPersonagem.length === 0) {
    return (
      <div className="pp-ficha__vazio">
        <h2 id={tituloId}>Sem ficha por enquanto</h2>
        <p>Você ainda não tem personagem nesta mesa. Quando o mestre lhe der uma ficha no mapa, a ficha de personagem dela aparece aqui.</p>
      </div>
    )
  }
  const umaSo = semPersonagem.length === 1
  return (
    <div className="pp-ficha__vazio">
      <h2 id={tituloId}>Você ainda não tem ficha de personagem</h2>
      <p>A ficha nasce pelo sistema {sistema.nome}, com os números zerados; depois é só preencher. O mestre vê e pode ajustar.</p>
      <div className="pp-ficha__criar">
        {semPersonagem.map((token) => (
          <button key={token.tokenId} type="button" className="lb-btn lb-btn--primary" disabled={criando} onClick={() => onCriar(token.tokenId)}>
            {criando ? 'Criando…' : umaSo ? 'Criar minha ficha' : `Criar ficha de ${token.nome || 'ficha sem nome'}`}
          </button>
        ))}
      </div>
    </div>
  )
}

/** ITEM QUE ILUMINA: "Acender"/"Apagar" no detalhe do item; o host confere que a ficha e a vaga são dele. */
function AcenderItem({ item, tokenId, onAcender }: { item: CarriedItem; tokenId: string; onAcender: (tokenId: string, itemId: string, acesa: boolean) => void }) {
  const acesa = item.acesa === true
  return (
    <button type="button" className="lb-btn lb-btn--compact" aria-pressed={acesa} onClick={() => onAcender(tokenId, item.id, !acesa)}>
      {acesa ? 'Apagar' : 'Acender'}
    </button>
  )
}

/**
 * Fase 8: o "Usar" fora da batalha, em si ou num colega encostado. O jogador
 * não tem as peças do efeito (só a frase): quem diz se o item se usa fora, e
 * por que não, é o host, na resposta.
 */
function UsarDaFicha({ item, tokenId, nome, colegas, onUsar }: { item: CarriedItem; tokenId: string; nome: string; colegas: readonly BackpackColleague[]; onUsar: (tokenId: string, vagaId: string, alvoTokenId: string) => Promise<string | null> }) {
  const candidatos = [{ id: tokenId, nome }, ...colegas.filter((colega) => colega.tokenId !== tokenId).map((colega) => ({ id: colega.tokenId, nome: colega.name }))]
  return <UsarItemFora item={item} motivo={null} candidatos={candidatos} onUsar={(alvoTokenId) => onUsar(tokenId, item.id, alvoTokenId)} />
}

/**
 * "Dar a…" no detalhe do item do inventário: os colegas encostados no token
 * do personagem. O pedido é o do "Comigo" (`item.give`), e o host confere de
 * novo quem está perto; o item sai da grade quando a mesa confirma.
 */
function DarAColega({ item, colegas, onDar }: { item: CarriedItem; colegas: readonly BackpackColleague[]; onDar: (itemId: string, toTokenId: string) => void }) {
  const [aberto, setAberto] = useState(false)
  const [pedido, setPedido] = useState<string | null>(null)
  return (
    <>
      <button type="button" className="lb-btn lb-btn--compact" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        Dar a…
      </button>
      {aberto &&
        (colegas.length === 0 ? (
          <p className="pp-ficha__dar-vazio">Ninguém encostado em você agora. Chegue perto de um colega para passar o item.</p>
        ) : (
          <ul className="pp-ficha__dar" aria-label={`Dar ${item.nome} a`}>
            {colegas.map((colega) => (
              <li key={colega.tokenId}>
                <button
                  type="button"
                  className="lb-btn lb-btn--compact"
                  onClick={() => {
                    onDar(item.id, colega.tokenId)
                    setPedido(colega.name)
                    setAberto(false)
                  }}
                >
                  {colega.name || 'Colega sem nome'}
                </button>
              </li>
            ))}
          </ul>
        ))}
      {pedido !== null && (
        <p className="pp-ficha__dar-vazio" aria-live="polite">
          Pedido enviado: {item.nome} para {pedido}.
        </p>
      )}
    </>
  )
}
