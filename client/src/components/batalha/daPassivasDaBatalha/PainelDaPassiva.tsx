import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { CUSTO_MAX, NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX, type PedidoDePassiva, type SeloPedido } from '../../../lib/batalha/combate'
import { variantesDe } from '../../../lib/batalha/escolhaEEvolucao'
import { seloDaOpcaoDaPassiva, textoDoPorTurno, type PassivaNaTira } from '../../../lib/batalha/passivas'
import { alvosDeMod, ehNomeDeSelo } from '../../../lib/batalha/selos'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { lerInteiro } from '../dadosDoMenu'
import { LinhasDeMods, linhasDosMods, modsDasLinhas, resumoDasLinhas, type LinhaDeMod } from '../LinhasDeMods'
import { rasgo, sementeDe } from '../ListaDeTecnicas'
import { ChipsDaOpcao } from '../MiraDoGolpe'
import type { AlvoDaPassiva, PedirPassiva } from './tipos'
import { textoDosTurnos, semTexto, textoDaPassiva, quandoDispara, custoNaTira, gastoDoAtivar, opcoesDaPassiva, alvosOrdenados } from './textosDaPassiva'

/**
 * O PAPEL DE UMA PASSIVA (corte da Fase 3 de `PassivasDaBatalha.tsx`): a leitura, o que o Ativar vai fazer e Ativar
 * (com alvo, custo e selo ajustável) ou Desligar. A lista do menu, as linhas da ficha e os lembretes o abrem;
 * `PassivasDaBatalha` o reexporta.
 */

/**
 * C5: o que a passiva faz, no papel: o texto da ficha, uma vez só. Recolhido,
 * mostra as linhas que a folha deixa (`--bt-passiva-linhas`, menos na tela
 * baixa); "Ler mais" só aparece quando sobra texto, e abre ali mesmo.
 */
function TextoDaFicha({ texto }: { texto: string }) {
  const [aberto, setAberto] = useState(false)
  const [sobra, setSobra] = useState(false)
  const paragrafo = useRef<HTMLParagraphElement>(null)
  const id = useId()

  useLayoutEffect(() => {
    const el = paragrafo.current
    if (el === null || aberto) return
    const medir = () => setSobra(el.scrollHeight > el.clientHeight + 1)
    medir()
    // A largura da coluna muda com a janela, e o corte com ela. Sem ResizeObserver, vale a primeira medida.
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [aberto, texto])

  return (
    <div className="bt-ler-mais" role="group" aria-label="O que faz">
      <p ref={paragrafo} id={id} className="bt-passiva__texto" data-aberto={aberto ? 'sim' : 'nao'}>
        {texto}
      </p>
      {(sobra || aberto) && (
        <button type="button" className="bt-ler-mais__botao" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((antes) => !antes)}>
          {aberto ? 'Ler menos' : 'Ler mais'}
        </button>
      )}
    </div>
  )
}

/** A folga entre o campo e a borda do corpo que rola. */
const FOLGA_NO_CORPO = 8

/**
 * Põe `el` à vista dentro do corpo da carta. O topo de `el` nunca sai: o que
 * é mais alto que o corpo fica com o começo à mostra. Corpo que não rola (a
 * carta dentro de uma coluna): com `aColunaAnda`, a coluna de fora é que
 * anda; sem ele nada se mexe (ao abrir, o foco vai com `preventScroll` para
 * a página não pular).
 */
function mostrarNoCorpo(corpo: HTMLElement | null, el: HTMLElement | null, aColunaAnda = false): void {
  if (corpo === null || el === null) return
  if (corpo.scrollHeight <= corpo.clientHeight + 1) {
    if (aColunaAnda) el.scrollIntoView?.({ block: 'nearest' })
    return
  }
  const caixa = corpo.getBoundingClientRect()
  const alvo = el.getBoundingClientRect()
  if (alvo.top < caixa.top) corpo.scrollTop -= caixa.top - alvo.top + FOLGA_NO_CORPO
  else if (alvo.bottom > caixa.bottom) corpo.scrollTop += Math.min(alvo.bottom - caixa.bottom + FOLGA_NO_CORPO, alvo.top - caixa.top)
}

// ───────────────────────────────────────────────────────────────────────────
// O papel de uma passiva
// ───────────────────────────────────────────────────────────────────────────

export interface PainelDaPassivaProps {
  passiva: PassivaNaTira
  /** A ficha do dono (o pedido vai com ela). */
  tokenId: string
  alvos: readonly AlvoDaPassiva[]
  sistema: SistemaDeRpg | null
  /** O mestre aplica o "a cada turno" quando quiser; o jogador, só com o lembrete esperando. */
  aplicarLivre?: boolean
  esperando?: boolean
  onPedir: PedirPassiva
  /** O pedido saiu: quem monta fecha o painel (ou volta à lista). */
  onFeito?: () => void
  /** Ausente = sem Voltar. */
  onVoltar?: () => void
  rotuloDoVoltar?: string
  className?: string
  /**
   * A carta aberta de dentro de uma coluna estreita (linha do painel do NPC, do
   * perfil, lembrete): abre POR CIMA, ao lado da coluna e na altura da linha,
   * inteira dentro da janela, em vez de empurrar a coluna para baixo e sair da
   * tela. Ausente = no lugar (o menu da vez, que já tem a altura da tela).
   */
  porCima?: boolean
}

/** O que os ajustes do selo põem em foco: o primeiro campo (aberto pelo botão) ou o campo que a recusa aponta. */
type FocoNosAjustes = 'abrir' | 'nome' | 'turnos' | 'mods'

/** A carta por cima: a largura em que cabem as duas colunas da leitura, a margem até a borda da janela e a folga até a coluna que a abriu. */
const LARGURA_POR_CIMA = 560
const MARGEM_DA_JANELA = 12
const FOLGA_DA_COLUNA = 22
/** O que passa do papel: a tira da cabeça, girada, sobe uns 22 px; a sombra de sangue desce 7. */
const SOBRA_DA_CABECA = 24
const SOBRA_DA_SOMBRA = 8

/**
 * Assenta a carta por cima: ao lado da coluna de `marca` (à esquerda; sem
 * lugar, à direita; sem nenhum, sobre ela), na altura da linha que a abriu,
 * e sempre inteira na janela (a altura máxima é a da janela menos a margem;
 * o corpo da carta é que rola).
 */
function assentarPorCima(carta: HTMLElement, marca: HTMLElement): void {
  const coluna = marca.getBoundingClientRect()
  const linha = (marca.parentElement ?? marca).getBoundingClientRect()
  const largura = Math.min(LARGURA_POR_CIMA, window.innerWidth - 2 * MARGEM_DA_JANELA)
  const aEsquerda = coluna.left - FOLGA_DA_COLUNA - largura
  const aDireita = coluna.right + FOLGA_DA_COLUNA
  const sobreAColuna = Math.max(MARGEM_DA_JANELA, Math.min(coluna.left, window.innerWidth - MARGEM_DA_JANELA - largura))
  const esquerda = aEsquerda >= MARGEM_DA_JANELA ? aEsquerda : aDireita + largura <= window.innerWidth - MARGEM_DA_JANELA ? aDireita : sobreAColuna
  const teto = MARGEM_DA_JANELA + SOBRA_DA_CABECA
  const chao = window.innerHeight - MARGEM_DA_JANELA - SOBRA_DA_SOMBRA
  carta.style.width = `${largura}px`
  carta.style.left = `${Math.round(esquerda)}px`
  carta.style.maxHeight = `${Math.max(0, chao - teto)}px`
  // A altura vem depois da largura e do teto: é com ela que a carta sobe para caber.
  carta.style.top = `${Math.round(Math.max(teto, Math.min(linha.top, chao - carta.offsetHeight)))}px`
}

/** O papel de uma passiva: a leitura, o que o Ativar vai fazer e Ativar (com alvo, custo e selo ajustável) ou Desligar. */
export function PainelDaPassiva({ passiva, tokenId, alvos, sistema, aplicarLivre = false, esperando, onPedir, onFeito, onVoltar, rotuloDoVoltar = 'Voltar', className, porCima = false }: PainelDaPassivaProps) {
  const idBase = useId()
  const ligada = passiva.estado === 'ativa'
  const [alvoId, setAlvoId] = useState(passiva.alvo === 'dono' ? tokenId : '')
  const [custoTexto, setCustoTexto] = useState(passiva.custo.tipo === 'pergunta' && passiva.custo.sugestao !== null ? String(passiva.custo.sugestao) : '')
  const [seloNome, setSeloNome] = useState(passiva.selo.nome)
  const [seloTurnos, setSeloTurnos] = useState(passiva.selo.turnos === null ? '' : String(passiva.selo.turnos))
  const [linhas, setLinhas] = useState<LinhaDeMod[]>(() => linhasDosMods(passiva.selo.mods))
  // Tipos de habilidade F4: a opção "um ou outro" (a principal primeiro).
  const opcoes = useMemo(() => opcoesDaPassiva(passiva), [passiva])
  const [opcaoChave, setOpcaoChave] = useState<string | null>(() => opcoes?.[0]?.chave ?? null)
  const opcao = opcoes?.find((candidata) => candidata.chave === opcaoChave) ?? null
  const [erro, setErro] = useState<string | null>(null)
  // O selo sugerido já vai pronto no pedido: nome, turnos e modificadores só aparecem em "Ajustar o selo".
  const [ajustando, setAjustando] = useState(false)
  const [focoNosAjustes, setFocoNosAjustes] = useState<{ campo: FocoNosAjustes } | null>(null)
  const forma = useRef<HTMLFormElement>(null)
  const ancora = useRef<HTMLSpanElement>(null)
  const corpo = useRef<HTMLDivElement>(null)
  const ajustes = useRef<HTMLDivElement>(null)
  const campoDoAlvo = useRef<HTMLSelectElement>(null)
  const campoDoCusto = useRef<HTMLInputElement>(null)
  const campoDoNome = useRef<HTMLInputElement>(null)
  const campoDosTurnos = useRef<HTMLInputElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  const mods = alvosDeMod(sistema)
  const resumo = resumoDasLinhas(linhas, mods)
  // O texto da ficha, ou o da opção escolhida (F4); desligada com opções, quem o mostra são os chips.
  const daFicha = (opcao === null || opcao.principal ? textoDaPassiva(passiva) : opcao.texto).trim()
  const texto = semTexto(daFicha) ? '' : daFicha
  const escolhendo = !ligada && opcoes !== null
  const quando = quandoDispara(passiva, escolhendo ? (opcao?.texto ?? '') : texto)
  const motivo = ligada ? null : passiva.motivo
  const custo = custoNaTira(passiva)
  // Conserto de 27/11/2026 (Olhar Artístico): a passiva de marca não põe selo dourado; Ativar abre a pergunta "Marcar?" do tiro.
  const daMarca = passiva.marca !== undefined
  const custoDigitado = passiva.custo.tipo === 'pergunta' ? lerInteiro(custoTexto, CUSTO_MAX) : null
  const gasto = gastoDoAtivar(passiva.custo, custoDigitado)
  const faltaOCusto = passiva.custo.tipo === 'pergunta' && custoDigitado === null
  const podeAplicar = ligada && passiva.porTurno !== null && (aplicarLivre || passiva.lembrete?.tipo === 'porTurno')
  const turnosLidos = seloTurnos.trim() === '' ? null : lerInteiro(seloTurnos, TURNOS_DO_SELO_MAX)
  // A marca vai em outra ficha: o dono não se marca.
  const ordenados = alvosOrdenados(daMarca ? alvos.filter((alvo) => alvo.tokenId !== tokenId) : alvos)
  const alvoEscolhido = ordenados.find((alvo) => alvo.tokenId === alvoId)
  const estiloDoRasgo = useMemo(() => {
    const semente = sementeDe(passiva.cartao.id)
    return { '--rasgo': rasgo(semente, 6), '--rasgo2': rasgo(semente + 7, 7) } as CSSProperties
  }, [passiva.cartao.id])

  // Por cima: a carta sobe para a camada do topo (`popover`, fora do corte e do giro de qualquer painel) e se assenta
  // na janela; acompanha a linha quando a coluna rola, a janela muda ou a própria carta cresce (ajustes, "Ler mais").
  useLayoutEffect(() => {
    const carta = forma.current
    const marca = ancora.current
    // Navegador sem `popover`: o atributo não vale nada e a carta fica no lugar, como antes.
    if (!porCima || carta === null || marca === null || typeof carta.showPopover !== 'function') return
    try {
      carta.showPopover()
    } catch {
      // Não subiu: sem o atributo ela aparece no lugar (com ele e fechada, ficaria invisível).
      carta.removeAttribute('popover')
      return
    }
    const assentar = () => assentarPorCima(carta, marca)
    // A rolagem do corpo da própria carta não a tira do lugar.
    const aoRolar = (evento: Event) => {
      if (!(evento.target instanceof Node && carta.contains(evento.target))) assentar()
    }
    assentar()
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(assentar)
    observador?.observe(carta)
    window.addEventListener('resize', assentar)
    document.addEventListener('scroll', aoRolar, true)
    return () => {
      observador?.disconnect()
      window.removeEventListener('resize', assentar)
      document.removeEventListener('scroll', aoRolar, true)
      if (carta.matches(':popover-open')) carta.hidePopover()
    }
  }, [porCima])

  // Abre com o foco no que ele precisa responder primeiro: o alvo, o custo ou o botão.
  useEffect(() => {
    const campo = ligada ? null : passiva.alvo === 'oponente' ? campoDoAlvo.current : passiva.custo.tipo === 'pergunta' ? campoDoCusto.current : null
    const primeiro = campo ?? botao.current
    primeiro?.focus({ preventScroll: true })
    // O campo que espera resposta fica à vista dentro do corpo (a página não pula).
    mostrarNoCorpo(corpo.current, campo)
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Os ajustes do selo abertos pelo botão ganham o foco no nome; abertos por uma recusa, no campo recusado.
  useEffect(() => {
    if (focoNosAjustes === null) return
    const { campo } = focoNosAjustes
    const alvo = campo === 'turnos' ? campoDosTurnos.current : campo === 'mods' ? (ajustes.current?.querySelector<HTMLElement>('.bt-mods [aria-invalid="true"]') ?? null) : campoDoNome.current
    alvo?.focus({ preventScroll: true })
    // Por cima, a carta já está inteira na janela: só o corpo dela rola, a coluna de fora fica onde está.
    mostrarNoCorpo(corpo.current, campo === 'abrir' ? ajustes.current : (alvo ?? ajustes.current), !porCima)
  }, [focoNosAjustes, porCima])

  /** A recusa num campo do selo abre os ajustes e leva o foco ao campo: nada obrigatório fica escondido. */
  const recusarNoSelo = (recusa: string, campo: FocoNosAjustes) => {
    setErro(recusa)
    setAjustando(true)
    setFocoNosAjustes({ campo })
  }

  const pedir = (pedido: PedidoDePassiva, falhou: string) => {
    const saiu = onPedir(pedido)
    setErro(saiu ? null : falhou)
    if (saiu) onFeito?.()
  }

  /** Trocar a opção refaz o selo sugerido com o que o texto dela diz (nome, turnos, mods), como na mira. */
  const escolherOpcao = (chave: string) => {
    if (chave === opcaoChave) return
    const variante = variantesDe(passiva.cartao).find((candidata) => candidata.chave === chave)
    if (variante === undefined) return
    const selo = variante.principal || sistema === null ? passiva.selo : seloDaOpcaoDaPassiva(passiva.cartao, variante, sistema)
    setErro(null)
    setOpcaoChave(chave)
    setSeloNome(selo.nome)
    setSeloTurnos(selo.turnos === null ? '' : String(selo.turnos))
    setLinhas(linhasDosMods(selo.mods))
  }

  const enviar = (evento?: FormEvent) => {
    evento?.preventDefault()
    if (esperando) return
    const { id: cartaoId } = passiva.cartao
    if (ligada) {
      pedir({ tipo: 'passiva', tokenId, cartaoId, ligar: false, custo: null }, 'Não desligou: sem conexão com o mestre, ou a passiva já estava desligada.')
      return
    }
    if (motivo !== null) {
      setErro(motivo)
      return
    }
    if (alvoId === '') {
      setErro(daMarca ? 'Escolha quem marcar.' : 'Escolha o oponente que recebe o selo.')
      campoDoAlvo.current?.focus()
      return
    }
    // A marca: o pedido só leva o alvo; o host abre a pergunta "Marcar?" (paga o SP ou faz o teste), a mesma do tiro.
    if (daMarca) {
      pedir({ tipo: 'passiva', tokenId, cartaoId, ligar: true, custo: null, alvoTokenId: alvoId }, 'Não abriu a pergunta: sem conexão com o mestre, ou o alvo já está marcado.')
      return
    }
    let custoPedido: number | null = null
    if (passiva.custo.tipo === 'pergunta') {
      custoPedido = lerInteiro(custoTexto, CUSTO_MAX)
      if (custoPedido === null) {
        setErro(`Confirme o custo: ${passiva.custo.texto}`)
        campoDoCusto.current?.focus()
        return
      }
    }
    const nome = seloNome.trim()
    if (!ehNomeDeSelo(nome)) {
      recusarNoSelo(`Dê um nome ao selo (até ${NOME_DO_SELO_MAX} letras).`, 'nome')
      return
    }
    if (seloTurnos.trim() !== '' && (turnosLidos === null || turnosLidos < 1)) {
      recusarNoSelo(`Os turnos do selo vão de 1 a ${TURNOS_DO_SELO_MAX} (vazio = até desligar).`, 'turnos')
      return
    }
    const lidos = modsDasLinhas(linhas, mods)
    if ('erro' in lidos) {
      recusarNoSelo(lidos.erro, 'mods')
      return
    }
    const selo: SeloPedido = { nome, turnos: turnosLidos }
    if (lidos.mods.length > 0) selo.mods = lidos.mods
    const pedido: PedidoDePassiva = { tipo: 'passiva', tokenId, cartaoId, ligar: true, custo: custoPedido, selo }
    if (alvoId !== tokenId) pedido.alvoTokenId = alvoId
    if (opcao !== null) pedido.variante = opcao.chave
    pedir(pedido, 'Não ativou: sem conexão com o mestre, ou a regra recusou (custo, recarga, selos). Tente de novo.')
  }

  const aplicar = () => {
    if (esperando) return
    pedir({ tipo: 'lembrete', tokenId, cartaoId: passiva.cartao.id, aplicar: true }, 'Não aplicou: sem conexão com o mestre.')
  }

  const teclar = (evento: KeyboardEvent<HTMLFormElement>) => {
    if (evento.key !== 'Escape' || onVoltar === undefined) return
    evento.preventDefault()
    evento.stopPropagation()
    onVoltar()
  }

  // O botão diz o que cobra (o digitado também); o nome da passiva já está na cabeça da carta.
  const rotuloDoBotao = ligada ? 'Desligar' : `Ativar${gasto === null || faltaOCusto ? '' : ` · ${gasto}`}`
  const classe = ['bt-mira', 'bt-papel', 'bt-passiva', className].filter(Boolean).join(' ')
  return (
    <>
    {/* Por cima: a marca fica no lugar onde a carta abriria (a coluna e a linha por onde ela se assenta). */}
    {porCima && <span ref={ancora} className="bt-passiva__ancora" aria-hidden="true" />}
    <form ref={forma} className={classe} style={estiloDoRasgo} popover={porCima ? 'manual' : undefined} onSubmit={enviar} onKeyDown={teclar} aria-labelledby={`${idBase}-nome`} noValidate>
      <div className="bt-mira__cabeca">
        <p className="bt-mira__rot">
          {ligada ? 'Passiva · ativa' : passiva.estado === 'pronta' ? 'Passiva · pronta' : 'Passiva'}
          {passiva.forma !== undefined && <span> · {passiva.forma}</span>}
        </p>
        <h3 className="bt-mira__nome" id={`${idBase}-nome`}>
          {passiva.nome}
        </h3>
      </div>
      <div className="bt-mira__corpo" ref={corpo}>
        {/* A leitura, na ordem de quem nunca viu a carta: o que faz, quando dispara, o custo; depois o que ele decide. */}
        <div className="bt-passiva__colunas">
          {escolhendo ? (
            <ChipsDaOpcao idBase={idBase} opcoes={opcoes} escolhida={opcao} onEscolher={escolherOpcao} />
          ) : texto !== '' ? (
            <TextoDaFicha texto={texto} />
          ) : (
            <p className="bt-passiva__sem-texto">A ficha não diz o que esta passiva faz.</p>
          )}
          <dl className="bt-passiva__fatos">
            <div>
              <dt>Quando</dt>
              <dd>
                {quando.texto}
                {quando.nota !== null && <small> · {quando.nota}</small>}
              </dd>
            </div>
            <div>
              <dt>Custo</dt>
              <dd>{passiva.custo.tipo === 'pergunta' ? `A ficha diz: “${passiva.custo.texto}”` : (custo ?? 'Sem custo')}</dd>
            </div>
            {passiva.porTurno !== null && (
              <div>
                <dt>A cada turno</dt>
                <dd>
                  {textoDoPorTurno(passiva.porTurno, sistema)}
                  <small> · lembra no começo da vez, com Aplicar</small>
                </dd>
              </div>
            )}
          </dl>
          {!ligada && (
            <label className="bt-linha-campo bt-passiva__campo">
              <span>Em quem</span>
              <select
                ref={campoDoAlvo}
                value={alvoId}
                aria-invalid={erro !== null && alvoId === '' ? true : undefined}
                onChange={(evento) => {
                  setErro(null)
                  setAlvoId(evento.target.value)
                }}
              >
                {passiva.alvo === 'oponente' && (
                  <option value="" disabled>
                    Escolha o oponente…
                  </option>
                )}
                {ordenados.map((alvo) => (
                  <option key={alvo.tokenId} value={alvo.tokenId}>
                    {alvo.tokenId === tokenId ? `${alvo.nome} (o dono)` : alvo.nome}
                  </option>
                ))}
              </select>
              {passiva.alvo === 'oponente' && <small className="bt-mira__nota">{daMarca ? 'quem a marca vai expor' : 'o texto diz "escolhendo um oponente"'}</small>}
            </label>
          )}
          {!ligada && passiva.custo.tipo === 'pergunta' && (
            <label className="bt-linha-campo bt-passiva__campo">
              <span>Gastar agora</span>
              <input
                ref={campoDoCusto}
                className="bt-num"
                inputMode="numeric"
                value={custoTexto}
                placeholder="?"
                aria-invalid={erro !== null && faltaOCusto ? true : undefined}
                onChange={(evento) => {
                  setErro(null)
                  setCustoTexto(evento.target.value)
                }}
              />
              {passiva.custo.recurso.toUpperCase()}
              <small className="bt-mira__nota">0 = não gasta</small>
            </label>
          )}
        </div>
        {!ligada && ajustando && (
          <div ref={ajustes} id={`${idBase}-ajustes`} className="bt-mira__selo bt-passiva__ajustes" role="group" aria-labelledby={`${idBase}-ajustes-nome`} data-marcado="sim" data-natureza="passiva">
            <p className="bt-passiva__ajustes-nome" id={`${idBase}-ajustes-nome`}>
              Ajustes do selo <small>a marca dourada que fica na carta de quem recebe, enquanto a passiva estiver ativa</small>
            </p>
            <div className="bt-mira__selo-campos">
              <label className="bt-linha-campo bt-passiva__nome-do-selo">
                <span>Nome</span>
                <input
                  ref={campoDoNome}
                  className="bt-num bt-num--texto"
                  maxLength={NOME_DO_SELO_MAX}
                  value={seloNome}
                  aria-invalid={ehNomeDeSelo(seloNome.trim()) ? undefined : true}
                  onChange={(evento) => {
                    setErro(null)
                    setSeloNome(evento.target.value)
                  }}
                />
              </label>
              <label className="bt-linha-campo">
                <span>Turnos</span>
                <input
                  ref={campoDosTurnos}
                  className="bt-num"
                  inputMode="numeric"
                  value={seloTurnos}
                  onChange={(evento) => {
                    setErro(null)
                    setSeloTurnos(evento.target.value)
                  }}
                />
                <small className="bt-mira__nota">vazio = até desligar</small>
              </label>
              <LinhasDeMods
                idBase={`${idBase}-selo`}
                linhas={linhas}
                alvos={mods}
                dica="o que o selo soma ou tira; lido do texto, confira"
                onMudar={(novas) => {
                  setErro(null)
                  setLinhas(novas)
                }}
              />
            </div>
          </div>
        )}
      </div>
      {/* O pé fica preso embaixo (o corpo rola): o que vai acontecer, a recusa com o motivo e os botões, sempre na tela. */}
      <div className="bt-mira__pe">
        {motivo !== null ? (
          <p className="bt-passiva__resumo" data-tom="recusa" id={`${idBase}-motivo`}>
            {motivo}
          </p>
        ) : ligada ? (
          <p className="bt-passiva__resumo" id={`${idBase}-resumo`}>
            Está ativa. Desligar tira o selo dourado da carta.
          </p>
        ) : daMarca ? (
          <p className="bt-passiva__resumo" id={`${idBase}-resumo`}>
            Ativar pergunta se marca {alvoEscolhido === undefined ? 'o alvo que você escolher' : <b>{alvoEscolhido.nome}</b>}: <b>{passiva.marca}</b>, como depois do tiro. O próximo golpe que acertar a marca dá o dobro, e ela some.
          </p>
        ) : (
          <p className="bt-passiva__resumo" id={`${idBase}-resumo`}>
            Ativar{' '}
            {gasto === null ? (
              'não gasta nada'
            ) : (
              <>
                gasta <b data-falta={faltaOCusto ? 'sim' : undefined}>{gasto}</b>
              </>
            )}{' '}
            e põe o selo{' '}
            <span className="bt-selo" data-natureza="passiva">
              {seloNome.trim() || passiva.selo.nome}
            </span>{' '}
            {alvoId === '' ? 'no oponente que você escolher' : alvoEscolhido === undefined ? 'no dono' : <>em <b>{alvoEscolhido.nome}</b></>}{' '}
            {turnosLidos === null ? 'até desligar' : `por ${textoDosTurnos(turnosLidos)}`}
            {resumo !== '' && (
              <>
                , com <span className="bt-passiva__mods">{resumo}</span>
              </>
            )}
            .
          </p>
        )}
        {erro !== null && erro !== motivo && (
          <p className="bt-mira__erro" role="alert">
            {erro}
          </p>
        )}
        <div className="bt-pendente__acoes">
          <button
            ref={botao}
            type="submit"
            className={ligada ? 'bt-botao' : 'bt-botao bt-botao--passiva'}
            disabled={esperando || motivo !== null}
            aria-label={ligada ? `Desligar ${passiva.nome}` : undefined}
            aria-describedby={motivo === null ? `${idBase}-resumo` : `${idBase}-motivo`}
          >
            {rotuloDoBotao} <kbd>Enter</kbd>
          </button>
          {podeAplicar && passiva.porTurno !== null && (
            <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando} onClick={aplicar}>
              Aplicar {textoDoPorTurno(passiva.porTurno, sistema)}
            </button>
          )}
          {!ligada && !daMarca && (
            <button
              type="button"
              className="bt-botao"
              aria-expanded={ajustando}
              aria-controls={ajustando ? `${idBase}-ajustes` : undefined}
              onClick={() => {
                setAjustando(!ajustando)
                setFocoNosAjustes(ajustando ? null : { campo: 'abrir' })
              }}
            >
              {ajustando ? 'Fechar ajustes' : 'Ajustar o selo'}
            </button>
          )}
          {onVoltar !== undefined && (
            <button type="button" className="bt-botao" onClick={onVoltar}>
              {rotuloDoVoltar} <kbd>Esc</kbd>
            </button>
          )}
          <small className="bt-mira__nota bt-passiva__nota">Não gasta ação. Dá para desfazer na linha do registro.</small>
        </div>
      </div>
    </form>
    </>
  )
}
