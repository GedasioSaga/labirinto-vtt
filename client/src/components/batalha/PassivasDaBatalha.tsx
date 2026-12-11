import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { LembreteDaPassiva, PedidoDePassiva, SeloDaBatalha } from '../../lib/batalha/combate'
import { DANO_DO_SANGRAMENTO, ehLembreteDoSangramento, porVezDoLembrete } from '../../lib/batalha/condicoes'
import { aplicarPassaPeloEscudo, ehLembreteDaSaida, ehSaidaSemOSelo, motivoDaEscolha, saidasPagandoDe, textoDaPaga, type EscolhaDaSaida, type RecursosDeQuemTenta, type SaidaPagando } from '../../lib/batalha/condicoesNaVez'
import { alvoNoMotor } from '../../lib/condicoes/traducao'
import { ehLembreteDoCustoDaForma, type CustoDaFormaNaTela } from '../../lib/batalha/custoPorTurno'
import { BONUS_DA_PREPARACAO, NOME_DA_PREPARACAO, ehLembreteDaPreparacao } from '../../lib/batalha/preparacao'
import { variantesDe } from '../../lib/batalha/escolhaEEvolucao'
import { passivasDe, passivasLigadas, textoDoPorTurno, type PassivaNaTira } from '../../lib/batalha/passivas'
import { numeroDoRecurso } from '../../lib/batalha/recursosDaBatalha'
import { selosDoToken } from '../../lib/batalha/selos'
import type { CartaDaOrdem, TurnosDaCena } from '../../lib/batalha/turnos'
import type { CombateParaJogador, SaidaParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { PipDaVez } from './dadosDoMenu'
import { CabecaDaVez, Tira, andarComSetas, semRolarDeLado } from './ListaDeTecnicas'
import './batalha.css'
import './combate.css'
import './passiva.css'
import type { AlvoDaPassiva, PedirPassiva } from './daPassivasDaBatalha/tipos'
import { ROTULO_DO_ESTADO, detalheDaPassiva, resumoDaPassiva, detalheNaTira, custoNaTira, nomeCurto, precisaPerguntar } from './daPassivasDaBatalha/textosDaPassiva'
import { PainelDaPassiva } from './daPassivasDaBatalha/PainelDaPassiva'
export { PainelDaPassiva } from './daPassivasDaBatalha/PainelDaPassiva'
export type { PainelDaPassivaProps } from './daPassivasDaBatalha/PainelDaPassiva'
export type { AlvoDaPassiva, PedirPassiva } from './daPassivasDaBatalha/tipos'

/**
 * AS PASSIVAS NA BATALHA (tipos de habilidade F3, seções 4b e 6 do plano
 * docs/planos/batalha-tipos-de-habilidade-plano.md; decisões 3 e 4 do
 * usuário): a passiva NUNCA ativa sozinha.
 *
 *  - `PainelDaPassiva`: o papel de uma passiva, no desenho da mira (cabeça em
 *    tinta, corpo que rola, pé preso). Na ordem de quem lê: o que ela faz (o
 *    texto da ficha, uma vez só), quando dispara, o custo e, desligada, em
 *    quem vai o selo (pedido antes quando o texto diz "escolhendo um
 *    oponente") e quanto gastar quando a ficha não fecha o custo. No pé, a
 *    frase do que o Ativar vai fazer. O selo dourado sugerido (nome, turnos e
 *    as linhas `LinhasDeMods`) fica atrás de "Ajustar o selo". Ativar cobra e
 *    põe o selo; ligada, Desligar o tira.
 *  - `ListaDePassivasDoMenu`: a tira Passivas aberta no menu da vez (tiras e o painel).
 *  - `PassivasDaFicha`: as linhas do painel do NPC, do perfil da carta e da
 *    janela "Passivas" do jogador, com a seta que abre o painel embaixo.
 *  - `LembretesDaPassiva`: a faixa pequena "Melodia pronta · Rodada 3:
 *    Ativar / Agora não" e "Fortaleza · a cada turno: HP +30, FOR +10:
 *    Aplicar / Pular". Ativar sai num clique quando não há o que perguntar
 *    (selo no dono, custo lido, sem opção); senão abre o painel ali embaixo.
 *
 * Tipos de habilidade F4: a passiva "um ou outro" (Melodia) pede a opção no
 * Ativar (os chips da mira, `ChipsDaOpcao`); a escolhida troca o efeito
 * mostrado e o selo sugerido (o que o texto dela diz) e vai no pedido.
 *
 * Tudo fora da vez e sem gastar ação. Mestre e Arena pedem pela store; o
 * jogador, pela conexão (o host confere a posse da ficha).
 */

// ───────────────────────────────────────────────────────────────────────────
// De onde a tela tira as passivas
// ───────────────────────────────────────────────────────────────────────────

/** As passivas da ficha na cena do mestre (store da mesa ou da Arena): ligadas pelos selos dourados, teto de selos no dono. */
export function passivasNaCena(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null, turnos: TurnosDaCena, tokenId: string): PassivaNaTira[] {
  if (personagem === null || personagem === undefined || sistema === null) return []
  return passivasDe(personagem, sistema, {
    rodada: turnos.rodada,
    ativas: passivasLigadas(turnos.selos, personagem.id),
    combate: turnos.combate?.[personagem.id],
    selosNoDono: selosDoToken(turnos.selos, tokenId).length,
  })
}

/** As passivas do personagem DELE, pelo recorte do host: ligadas = `passivasAtivas`. */
export function passivasNoRecorte(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null, rodada: number, combate: CombateParaJogador | undefined, selosNoDono: number | undefined): PassivaNaTira[] {
  if (personagem === null || personagem === undefined || sistema === null) return []
  const cena = { rodada, ativas: new Set(combate?.passivasAtivas ?? []), combate }
  return passivasDe(personagem, sistema, selosNoDono === undefined ? cena : { ...cena, selosNoDono })
}

/**
 * As fichas da ordem como alvos da passiva (uma por ficha), do ponto de vista
 * do dono: ele é "eu"; os outros, "aliado" quando `mesmoLado` diz. Para o
 * perfil da carta (mestre e Arena), que não tem a mira à mão.
 */
export function alvosDaOrdemParaPassiva(
  cartas: readonly Pick<CartaDaOrdem, 'tokenId' | 'personagemId'>[],
  nomeDe: (tokenId: string) => string,
  donoTokenId: string,
  mesmoLado: (personagemId: string | null) => boolean = () => false,
): AlvoDaPassiva[] {
  const vistos = new Set<string>()
  const alvos: AlvoDaPassiva[] = []
  for (const carta of cartas) {
    if (vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    alvos.push({ tokenId: carta.tokenId, nome: nomeDe(carta.tokenId), lado: carta.tokenId === donoTokenId ? 'eu' : mesmoLado(carta.personagemId) ? 'aliado' : 'outro' })
  }
  return alvos
}

/** Tipos de habilidade F4: "2 opções" na linha e na tira da passiva com escolha. */
function MarcaDasOpcoesDaPassiva({ passiva }: { passiva: PassivaNaTira }) {
  const total = variantesDe(passiva.cartao).length
  if (total < 2) return null
  return <span className="bt-etq bt-etq--opcoes">{total} opções</span>
}

// ───────────────────────────────────────────────────────────────────────────
// A tira Passivas aberta no menu da vez (o jogador)
// ───────────────────────────────────────────────────────────────────────────

/** As etiquetas de uma passiva (custo, forma, "a cada turno", lembrete esperando). */
function ChipsDaPassiva({ passiva }: { passiva: PassivaNaTira }) {
  const custo = custoNaTira(passiva)
  return (
    <>
      {passiva.lembrete !== null && <span className="bt-etq bt-etq--passiva">Lembrete</span>}
      {custo !== null && <span className="bt-etq">{custo}</span>}
      <MarcaDasOpcoesDaPassiva passiva={passiva} />
      {passiva.porTurno !== null && <span className="bt-etq">A cada turno</span>}
      {passiva.forma !== undefined && <span className="bt-etq bt-etq--forma">{passiva.forma}</span>}
      {passiva.overload && <span className="bt-etq bt-etq--over">Overload</span>}
    </>
  )
}

/** O que o menu da vez sabe das passivas da ficha que age. */
export interface PassivasNoMenu {
  itens: readonly PassivaNaTira[]
  tokenId: string
  sistema: SistemaDeRpg | null
  onPedir: PedirPassiva
}

export interface ListaDePassivasDoMenuProps {
  pips: readonly PipDaVez[] | null
  carga: number
  passivas: PassivasNoMenu
  alvos: readonly AlvoDaPassiva[]
  /** Aberta pelo teclado: as tiras entram na hora. */
  instantaneo?: boolean
  esperando?: boolean
  onVoltar: () => void
}

/** Teclado: setas andam, Enter ou seta para a direita abrem o papel; Esc ou seta para a esquerda voltam. */
export function ListaDePassivasDoMenu({ pips, carga, passivas, alvos, instantaneo, esperando, onVoltar }: ListaDePassivasDoMenuProps) {
  const { itens, tokenId, sistema, onPedir } = passivas
  const tiras = useRef<(HTMLButtonElement | null)[]>([])
  const [atual, setAtual] = useState(0)
  const [aberta, setAberta] = useState<string | null>(null)
  const [porTeclado, setPorTeclado] = useState(Boolean(instantaneo))
  tiras.current.length = itens.length
  const passiva = aberta === null ? undefined : itens.find((candidata) => candidata.cartao.id === aberta)

  // Voltando do papel, o foco volta à tira da passiva que estava aberta.
  const voltarDoPainel = useRef(false)
  useEffect(() => {
    if (aberta !== null || !voltarDoPainel.current) return
    voltarDoPainel.current = false
    tiras.current[atual]?.focus()
    // Só a troca de tela devolve o foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta])

  const fechar = () => {
    voltarDoPainel.current = true
    setPorTeclado(true)
    setAberta(null)
  }

  if (passiva !== undefined) {
    return (
      <div className="bt-vez bt-vez--lista" data-instantaneo="sim">
        <CabecaDaVez quem="Passivas" pips={pips} carga={carga} />
        <PainelDaPassiva key={`${passiva.cartao.id}:${passiva.estado}`} passiva={passiva} tokenId={tokenId} alvos={alvos} sistema={sistema} esperando={esperando} onPedir={onPedir} onFeito={fechar} onVoltar={fechar} />
      </div>
    )
  }

  const abrir = (indice: number) => {
    const escolhida = itens[indice]
    if (escolhida === undefined || esperando) return
    setAtual(indice)
    setAberta(escolhida.cartao.id)
  }

  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (andarComSetas(evento, tiras.current, atual)) return
    if (evento.key === 'ArrowRight') {
      evento.preventDefault()
      abrir(atual)
      return
    }
    if (evento.key === 'Escape' || evento.key === 'ArrowLeft') {
      evento.preventDefault()
      evento.stopPropagation()
      onVoltar()
    }
  }

  return (
    <div className="bt-vez bt-vez--lista" data-instantaneo={porTeclado ? 'sim' : 'nao'} onKeyDown={teclar}>
      <CabecaDaVez quem="Passivas" pips={pips} carga={carga} />
      {itens.length === 0 ? (
        <p className="bt-vez__aviso">Nenhuma passiva na ficha (nem nas transformações ligadas).</p>
      ) : (
        <ul className="bt-vez__tiras" aria-label="Passivas" onScroll={semRolarDeLado}>
          {itens.map((item, indice) => (
            <li key={item.cartao.id}>
              <Tira
                indice={indice}
                chave={`passiva:${item.cartao.id}`}
                nome={item.nome}
                lado={ROTULO_DO_ESTADO[item.estado].toUpperCase()}
                detalhe={detalheNaTira(item, resumoDaPassiva(item))}
                resumo={resumoDaPassiva(item)}
                chips={<ChipsDaPassiva passiva={item} />}
                passiva
                esta={atual === indice}
                onFoco={() => setAtual(indice)}
                onApontar={() => setAtual(indice)}
                onEscolher={() => abrir(indice)}
                refDaTira={(elemento) => {
                  tiras.current[indice] = elemento
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="bt-vez__dica">
        <kbd>↑</kbd> <kbd>↓</kbd> escolhe · <kbd>Enter</kbd> abre · <kbd>Esc</kbd> volta
      </p>
      <div className="bt-vez__rodape">
        <button type="button" className="bt-botao bt-botao--p" onClick={onVoltar}>
          Voltar
        </button>
      </div>
    </div>
  )
}

// ───────────────────────────────────────────────────────────────────────────
// As linhas (painel do NPC, perfil da carta, janela do jogador)
// ───────────────────────────────────────────────────────────────────────────

export interface PassivasDaFichaProps {
  passivas: readonly PassivaNaTira[]
  tokenId: string
  alvos: readonly AlvoDaPassiva[]
  sistema: SistemaDeRpg | null
  aplicarLivre?: boolean
  esperando?: boolean
  onPedir: PedirPassiva
  /** Sem passiva: some (`null`) ou diz que não há (`true`). */
  mostrarVazio?: boolean
}

/** As passivas em linhas, cada uma com a seta que abre o papel embaixo (como a Transformação do NPC). */
export function PassivasDaFicha({ passivas, tokenId, alvos, sistema, aplicarLivre, esperando, onPedir, mostrarVazio = false }: PassivasDaFichaProps) {
  const [aberta, setAberta] = useState<string | null>(null)
  const setas = useRef(new Map<string, HTMLButtonElement>())
  if (passivas.length === 0) return mostrarVazio ? <p className="bt-npc__legenda">Nenhuma passiva na ficha.</p> : null
  const ativas = passivas.filter((passiva) => passiva.estado === 'ativa').length

  const fechar = (cartaoId: string) => {
    setAberta(null)
    setas.current.get(cartaoId)?.focus()
  }

  return (
    <div className="bt-npc__lista bt-passivas" role="group" aria-label="Passivas">
      <p className="bt-npc__legenda">
        Passivas ({passivas.length}){ativas > 0 && <span className="bt-passivas__ativas"> · {ativas === 1 ? '1 ativa' : `${ativas} ativas`}</span>}
      </p>
      {passivas.map((passiva) => {
        const id = passiva.cartao.id
        const expandida = aberta === id
        const ligada = passiva.estado === 'ativa'
        return (
          <div key={id}>
            <div className="bt-opcao bt-opcao--passiva" data-estado={passiva.estado}>
              <span className="bt-opcao__nome">
                {passiva.nome}
                <small>{[detalheDaPassiva(passiva), custoNaTira(passiva), !ligada ? passiva.motivo : null].filter(Boolean).join(' · ')}</small>
              </span>
              <span className="bt-opcao__lado">
                {passiva.lembrete !== null && <span className="bt-etq bt-etq--passiva">lembrete</span>}{' '}
                <MarcaDasOpcoesDaPassiva passiva={passiva} />{' '}
                <span className="bt-passivas__estado" data-estado={passiva.estado}>
                  {ROTULO_DO_ESTADO[passiva.estado].toLowerCase()}
                </span>
              </span>
              <button
                ref={(elemento) => {
                  if (elemento === null) setas.current.delete(id)
                  else setas.current.set(id, elemento)
                }}
                type="button"
                className="bt-seta"
                aria-expanded={expandida}
                aria-label={`${ligada ? 'Desligar' : 'Ativar'} ${passiva.nome}`}
                onClick={() => setAberta(expandida ? null : id)}
              >
                ›
              </button>
            </div>
            {expandida && (
              <PainelDaPassiva
                key={`${id}:${passiva.estado}`}
                passiva={passiva}
                tokenId={tokenId}
                alvos={alvos}
                sistema={sistema}
                aplicarLivre={aplicarLivre}
                esperando={esperando}
                onPedir={onPedir}
                onFeito={() => fechar(id)}
                onVoltar={() => fechar(id)}
                rotuloDoVoltar="Fechar"
                className="bt-forma--npc"
                porCima
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ───────────────────────────────────────────────────────────────────────────
// A faixa de lembretes
// ───────────────────────────────────────────────────────────────────────────

export interface LembreteDaPassivaNaTela {
  lembrete: LembreteDaPassiva
  passiva: PassivaNaTira
  /** Os alvos do ponto de vista do dono (para o oponente da passiva). */
  alvos: readonly AlvoDaPassiva[]
  /** "May": o nome do dono, quando a tela mostra lembretes de mais de uma ficha. */
  quem?: string
}

/** Conserto das fichas F1 (P6): o lembrete do custo por turno de uma forma ligada. */
export interface LembreteDoCustoNaTela {
  lembrete: LembreteDaPassiva
  custo: CustoDaFormaNaTela
  quem?: string
}

/** Conserto das fichas F1 (S4): o lembrete de uma regra da mesa (Sangramento, Preparação para a Batalha). */
export interface LembreteDaRegraNaTela {
  lembrete: LembreteDaPassiva
  /** Rework das condições (D8, E5): "saida" = o "Tentar sair" de um selo, na vez de quem o tem. */
  regra: 'sangramento' | 'preparacao' | 'saida'
  quem?: string
  /** F2 (fatia A): o selo que tira por vez (Sangrando 10, Queimando N), com o nome e quanto tira. Ausente = Sangrando, 10. */
  porVez?: { nome: string; dano: number }
  /** E5: o Aplicar passa pelo Escudo (a vida da condição sem "direto"); ausente = a tela não recebeu os selos. */
  peloEscudo?: boolean
  /** E5: o selo do "Tentar sair" e a saída dele (pagar e/ou teste). Ausente = a tela não recebeu os selos (o texto fica geral). */
  saida?: { nome: string; saida: SaidaPagando }
  /** Bug do dono (30/11/2026): na saída "pagar OU teste", por que o "Pagar" fica apagado ("Sem 25 SP para pagar"). Ausente = paga (ou a tela não sabe). */
  semComoPagar?: string
}

/** "paga 20 SP ou rola Espírito (CD 13)": o "Tentar sair" na tira, com os nomes do sistema. */
function textoDaSaidaPagando(saida: SaidaPagando, sistema: SistemaDeRpg | null): string {
  const atributo = saida.atr === undefined ? null : (sistema?.atributos.find((candidato) => candidato.id === alvoNoMotor(saida.atr ?? ''))?.nome ?? saida.atr)
  const teste = atributo === null || saida.cd === undefined ? null : `rola ${atributo} ${contraDaSaida(saida, sistema)}`
  const paga = `paga ${textoDaPaga(saida)}`
  if (saida.como === 'pagar' || teste === null) return paga
  if (saida.como === 'teste') return teste
  return `${paga} ${saida.como === 'e' ? 'e' : 'ou'} ${teste}`
}

/** Bug do dono (30/11/2026): o SP e a vida de agora do dono do lembrete, para o "Pagar" da saída "ou" (`lembretesNaTela`). */
export function recursosParaSair(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null): RecursosDeQuemTenta | undefined {
  if (personagem === null || personagem === undefined || sistema === null) return undefined
  return { sp: numeroDoRecurso(personagem, sistema, 'sp'), vida: numeroDoRecurso(personagem, sistema, 'hp') }
}

/** Bug do dono (30/11/2026): a saída "pagar OU teste" com o teste: os dois botões ("Pagar 25 SP", "Rolar Força (CD 12)"). `null` = um botão só ("Tentar sair"). */
function botoesDaSaidaOu(saida: SaidaPagando | undefined, sistema: SistemaDeRpg | null): { pagar: string; rolar: string } | null {
  if (saida === undefined || saida.como !== 'ou' || saida.atr === undefined || saida.cd === undefined) return null
  const atributo = sistema?.atributos.find((candidato) => candidato.id === alvoNoMotor(saida.atr ?? ''))?.nome ?? saida.atr
  return { pagar: saida.paga === 'acao' ? 'Pagar a ação simples' : `Pagar ${textoDaPaga(saida)}`, rolar: `Rolar ${atributo} ${contraDaSaida(saida, sistema)}` }
}

/** "(CD 13)", ou, no teste resistido do Agarrão completo (parte 3), "contra Força de quem pôs". */
function contraDaSaida(saida: SaidaPagando, sistema: SistemaDeRpg | null): string {
  if (saida.contra === undefined) return `(CD ${saida.cd ?? 0})`
  const contra = saida.contra
  return `contra ${sistema?.atributos.find((candidato) => candidato.id === alvoNoMotor(contra))?.nome ?? contra} de quem pôs`
}

export type LembreteNaTela = LembreteDaPassivaNaTela | LembreteDoCustoNaTela | LembreteDaRegraNaTela

/** S4: o lembrete do Sangramento ou da Preparação na tela; `null` = é de passiva ou de forma. */
export function lembreteDaRegraNaTela(lembrete: LembreteDaPassiva, quem?: string, selos?: readonly SeloDaBatalha[], saidas?: readonly SaidaParaJogador[], recursos?: RecursosDeQuemTenta): LembreteDaRegraNaTela | null {
  const regra = ehLembreteDoSangramento(lembrete) ? 'sangramento' : ehLembreteDaPreparacao(lembrete) ? 'preparacao' : ehLembreteDaSaida(lembrete) ? 'saida' : null
  if (regra === null) return null
  const item: LembreteDaRegraNaTela = quem === undefined ? { lembrete, regra } : { lembrete, regra, quem }
  // F2 (fatia A): o nome e quanto tira vêm do selo (o `cartaoId` do lembrete é o id dele) ou, se ele já saiu no fim da vez, do próprio lembrete; é o mesmo que o Aplicar tira.
  if (regra === 'sangramento') item.porVez = porVezDoLembrete(lembrete, selos)
  // E5: a vida da condição sem "direto" (Queimando, Envenenado) passa pelo Escudo; só se sabe com os selos.
  if (regra === 'sangramento' && selos !== undefined) item.peloEscudo = aplicarPassaPeloEscudo(selos.find((candidato) => candidato.id === lembrete.cartaoId))
  // E5: o selo do "Tentar sair" (o `cartaoId` também é o id dele) e a 1ª saída pagando, a mesma que o host usa.
  const selo = regra === 'saida' ? selos?.find((candidato) => candidato.id === lembrete.cartaoId) : undefined
  const saida = selo === undefined ? undefined : saidasPagandoDe(selo)[0]
  if (selo !== undefined && saida !== undefined) item.saida = { nome: selo.nome, saida }
  // E9: a tela do jogador não tem os selos com a regra; o recorte do dono traz o nome e a mesma saída (`SaidaParaJogador`).
  const doRecorte = regra === 'saida' && item.saida === undefined ? saidas?.find((candidata) => candidata.seloId === lembrete.cartaoId) : undefined
  if (doRecorte !== undefined) item.saida = { nome: doRecorte.nome, saida: doRecorte.saida }
  // Bug do dono (30/11/2026): na "pagar OU teste" o "Pagar" sem o recurso aparece apagado, com o motivo (o host recusa igual).
  if (item.saida !== undefined && item.saida.saida.como === 'ou' && recursos !== undefined) {
    const motivo = motivoDaEscolha(item.saida.saida, 'pagar', recursos)
    if (motivo !== null) item.semComoPagar = motivo
  }
  return item
}

/**
 * Junta os lembretes de um dono com as passivas dele (lembrete de passiva que
 * sumiu da ficha fica de fora). `custos` (P6) = as formas ligadas com custo
 * por turno (`custosDasFormasNaTela`): o lembrete do custo de cada uma.
 */
export function lembretesNaTela(
  lembretes: readonly LembreteDaPassiva[] | undefined,
  passivas: readonly PassivaNaTira[],
  alvos: readonly AlvoDaPassiva[],
  quem?: string,
  custos?: readonly CustoDaFormaNaTela[],
  /** E5: os selos da cena, para o "Tentar sair" dizer qual selo e como sai. Ausente = o texto geral. */
  selos?: readonly SeloDaBatalha[],
  /** E9: na tela do jogador, o selo e a saída de cada "Tentar sair" dele (`CombateParaJogador.saidas`), no lugar dos selos. */
  saidas?: readonly SaidaParaJogador[],
  /** Bug do dono (30/11/2026): o SP e a vida do dono agora, para o "Pagar" da saída "ou" apagar sem o recurso. Ausente = não apaga. */
  recursos?: RecursosDeQuemTenta,
): LembreteNaTela[] {
  const itens: LembreteNaTela[] = []
  for (const lembrete of lembretes ?? []) {
    // Bug da 0.6.20 (print AGR-01): o "Tentar sair" do selo que já saiu some da faixa (o Desfazer que o devolve o traz).
    if (selos !== undefined && ehSaidaSemOSelo(lembrete, selos)) continue
    const daRegra = lembreteDaRegraNaTela(lembrete, quem, selos, saidas, recursos)
    if (daRegra !== null) {
      itens.push(daRegra)
      continue
    }
    if (ehLembreteDoCustoDaForma(lembrete)) {
      const custo = custos?.find((candidato) => candidato.cartaoId === lembrete.cartaoId)
      if (custo !== undefined) itens.push(quem === undefined ? { lembrete, custo } : { lembrete, custo, quem })
      continue
    }
    const passiva = passivas.find((candidata) => candidata.cartao.id === lembrete.cartaoId)
    if (passiva === undefined) continue
    itens.push(quem === undefined ? { lembrete, passiva, alvos } : { lembrete, passiva, alvos, quem })
  }
  return itens
}

export interface LembretesDaPassivaProps {
  itens: readonly LembreteNaTela[]
  sistema: SistemaDeRpg | null
  aplicarLivre?: boolean
  esperando?: boolean
  onPedir: PedirPassiva
  className?: string
}

/**
 * O botão de pagar do lembrete do custo: "Aplicar · 20 SP" na forma, "Manter ·
 * 30 SP" na técnica mantida; sem recurso, o que acontece ("Voltar para Parte
 * 1", "Sair da forma", "Parar").
 */
function textoDoAplicarDoCusto(custo: CustoDaFormaNaTela): string {
  const sem = custo.semRecurso
  if (custo.mantida === true) return sem === undefined ? (custo.custo === '' ? 'Manter' : `Manter · ${custo.custo}`) : 'Parar'
  if (sem === undefined) return `Aplicar · ${custo.custo}`
  return sem.voltaPara === null ? 'Sair da forma' : `Voltar para ${sem.voltaPara}`
}

/**
 * Conserto das fichas F1 (P6): o lembrete do custo por turno de uma forma.
 * Aplicar paga; sem recurso, o mesmo botão desce a forma uma Parte (o texto
 * diz para onde). Pular só tira o lembrete. F2 (revisão da fatia D): na
 * técnica mantida, "Manter" paga e "Parar" desliga (a recarga começa).
 */
function UmLembreteDoCusto({ item, esperando, onPedir }: { item: LembreteDoCustoNaTela; esperando?: boolean; onPedir: PedirPassiva }) {
  const { lembrete, custo, quem } = item
  const [erro, setErro] = useState<string | null>(null)
  const id = useId()
  const pedir = (aplicar: boolean) => {
    if (esperando) return
    const saiu = onPedir({ tipo: 'lembrete', tokenId: lembrete.tokenId, cartaoId: lembrete.cartaoId, aplicar })
    setErro(saiu ? null : 'Não saiu: sem conexão com o mestre, ou o lembrete já foi respondido.')
  }
  const sem = custo.semRecurso
  return (
    <li className="bt-lembrete" data-tipo={lembrete.tipo}>
      <p className="bt-lembrete__texto" id={`${id}-texto`}>
        <span className="bt-lembrete__marca" aria-hidden="true" />
        {quem !== undefined && <span className="bt-lembrete__quem">{quem} · </span>}
        <b title={custo.nome}>{custo.nome}</b>
        <span className="bt-lembrete__det"> · a cada turno: {custo.custo}</span>
      </p>
      <div className="bt-lembrete__acoes" role="group" aria-labelledby={`${id}-texto`}>
        <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando} aria-describedby={sem === undefined ? undefined : `${id}-motivo`} onClick={() => pedir(true)}>
          {textoDoAplicarDoCusto(custo)}
        </button>
        <button type="button" className="bt-botao" disabled={esperando} onClick={() => pedir(false)}>
          {custo.mantida === true ? 'Parar' : 'Pular'}
        </button>
      </div>
      {sem !== undefined && (
        <p className="bt-lembrete__motivo" id={`${id}-motivo`}>
          Sem {custo.recurso} para manter {custo.mantida === true ? 'a técnica' : 'a forma'}.
        </p>
      )}
      {erro !== null && (
        <p className="bt-lembrete__motivo" role="alert">
          {erro}
        </p>
      )}
    </li>
  )
}

/**
 * Conserto das fichas F1 (S4): o lembrete de uma regra da mesa.
 *  - Sangramento: no começo da vez de quem sangra, o mestre aplica (-10 HP
 *    direto, sem o Escudo) ou pula; o jogador só vê o aviso.
 *  - Preparação para a Batalha: no começo do combate, "vai fazer?" e qual
 *    atributo; Fazer põe +20 nele até o fim do combate.
 */
function UmLembreteDaRegra({ item, sistema, aplicarLivre, esperando, onPedir }: Omit<LembretesDaPassivaProps, 'itens' | 'className'> & { item: LembreteDaRegraNaTela }) {
  const { lembrete, regra, quem } = item
  const atributos = sistema?.atributos ?? []
  const [atributoId, setAtributoId] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const id = useId()
  const sangra = regra === 'sangramento'
  // E5 (D8): o "Tentar sair" o próprio dono responde (jogador ou mestre), como a marca.
  const sair = regra === 'saida'
  // Bug do dono (30/11/2026): a saída "pagar OU teste" dá as duas escolhas, cada uma o seu botão.
  const ou = sair ? botoesDaSaidaOu(item.saida?.saida, sistema) : null
  const decide = !sangra || aplicarLivre === true
  const motivo = sangra || sair || atributoId !== '' ? null : 'Escolha o atributo que ganha +20'
  const pedir = (aplicar: boolean, escolha?: EscolhaDaSaida) => {
    if (esperando) return
    if (aplicar && motivo !== null) {
      setErro(motivo)
      return
    }
    const pedido: PedidoDePassiva = { tipo: 'lembrete', tokenId: lembrete.tokenId, cartaoId: lembrete.cartaoId, aplicar }
    if (aplicar && escolha !== undefined) pedido.sair = escolha
    if (aplicar && !sangra && !sair) pedido.atributoId = atributoId
    const saiu = onPedir(pedido)
    setErro(saiu ? null : 'Não saiu: sem conexão com o mestre, ou o lembrete já foi respondido.')
  }
  return (
    <li className="bt-lembrete" data-tipo={lembrete.tipo}>
      <p className="bt-lembrete__texto" id={`${id}-texto`}>
        <span className="bt-lembrete__marca" aria-hidden="true" />
        {quem !== undefined && <span className="bt-lembrete__quem">{quem} · </span>}
        {sangra ? (
          <>
            <b>{item.porVez?.nome ?? 'Sangrando'}</b>
            <span className="bt-lembrete__det">
              {' '}
              · tira {item.porVez?.dano ?? DANO_DO_SANGRAMENTO} de HP {item.peloEscudo === undefined ? 'no começo da vez' : item.peloEscudo ? 'pelo Escudo' : 'direto, sem o Escudo'}{decide ? '' : ' · o mestre aplica'}
            </span>
          </>
        ) : sair ? (
          <>
            <b>{item.saida?.nome ?? 'Condição'}</b>
            <span className="bt-lembrete__det"> · tentar sair nesta vez{item.saida === undefined ? ' (pagando ou com teste)' : `: ${textoDaSaidaPagando(item.saida.saida, sistema)}`}</span>
          </>
        ) : (
          <>
            <b title={NOME_DA_PREPARACAO}>{NOME_DA_PREPARACAO}</b>
            <span className="bt-lembrete__det"> · vai fazer? +{BONUS_DA_PREPARACAO} num atributo até o fim do combate</span>
          </>
        )}
      </p>
      {!sangra && !sair && (
        <label className="bt-lembrete__det">
          Atributo{' '}
          <select value={atributoId} disabled={esperando} onChange={(evento) => {
              setErro(null)
              setAtributoId(evento.target.value)
            }}
          >
            <option value="">Escolha…</option>
            {atributos.map((atributo) => (
              <option key={atributo.id} value={atributo.id}>
                {atributo.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {decide && (
        <div className="bt-lembrete__acoes" role="group" aria-labelledby={`${id}-texto`}>
          {ou === null ? (
            <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando || motivo !== null} aria-describedby={motivo === null ? undefined : `${id}-motivo`} onClick={() => pedir(true)}>
              {sangra ? `Aplicar · -${item.porVez?.dano ?? DANO_DO_SANGRAMENTO} HP` : sair ? 'Tentar sair' : `Fazer (+${BONUS_DA_PREPARACAO})`}
            </button>
          ) : (
            <>
              <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando || item.semComoPagar !== undefined} aria-describedby={item.semComoPagar === undefined ? undefined : `${id}-sem`} onClick={() => pedir(true, 'pagar')}>
                {ou.pagar}
              </button>
              <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando} onClick={() => pedir(true, 'teste')}>
                {ou.rolar}
              </button>
            </>
          )}
          <button type="button" className="bt-botao" disabled={esperando} onClick={() => pedir(false)}>
            {sangra ? 'Pular' : 'Agora não'}
          </button>
        </div>
      )}
      {ou !== null && item.semComoPagar !== undefined && (
        <p className="bt-lembrete__motivo" id={`${id}-sem`}>
          {item.semComoPagar}
        </p>
      )}
      {motivo !== null && (
        <p className="bt-lembrete__motivo" id={`${id}-motivo`}>
          {motivo}
        </p>
      )}
      {erro !== null && erro !== motivo && (
        <p className="bt-lembrete__motivo" role="alert">
          {erro}
        </p>
      )}
    </li>
  )
}

function UmLembrete({ item, sistema, aplicarLivre, esperando, onPedir }: Omit<LembretesDaPassivaProps, 'itens' | 'className'> & { item: LembreteDaPassivaNaTela }) {
  const { lembrete, passiva, alvos, quem } = item
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const id = useId()
  const ativar = lembrete.tipo === 'ativar'
  // Conserto das fichas F1 (P6): o Aplicar da técnica mantida apaga quando o recurso não paga o custo por turno.
  const motivo = ativar ? (passiva.estado !== 'ativa' ? passiva.motivo : null) : (passiva.motivoDoAplicar ?? null)
  const custo = custoNaTira(passiva)
  const pagaPorVez = passiva.custo.tipo === 'valor' && passiva.custo.porTurno ? `paga ${passiva.custo.valor} ${passiva.custo.recurso.toUpperCase()}` : null
  const efeito = [passiva.porTurno === null ? null : textoDoPorTurno(passiva.porTurno, sistema), pagaPorVez].filter((parte) => parte !== null).join(' · ') || 'efeito a cada turno'
  const base = { tokenId: lembrete.tokenId, cartaoId: lembrete.cartaoId }

  const pedir = (pedido: PedidoDePassiva) => {
    if (esperando) return
    const saiu = onPedir(pedido)
    setErro(saiu ? null : 'Não saiu: sem conexão com o mestre, ou o lembrete já foi respondido.')
  }

  const sim = () => {
    if (!ativar) {
      pedir({ tipo: 'lembrete', ...base, aplicar: true })
      return
    }
    // Oponente ou custo a confirmar: o papel abre aqui embaixo; senão ativa com o selo sugerido.
    if (precisaPerguntar(passiva)) {
      setAberto((antes) => !antes)
      return
    }
    pedir({ tipo: 'passiva', ...base, ligar: true, custo: null, selo: passiva.selo })
  }

  return (
    <li className="bt-lembrete" data-tipo={lembrete.tipo}>
      <p className="bt-lembrete__texto" id={`${id}-texto`}>
        <span className="bt-lembrete__marca" aria-hidden="true" />
        {quem !== undefined && <span className="bt-lembrete__quem">{quem} · </span>}
        <b title={passiva.nome}>{nomeCurto(passiva)}</b>
        {ativar ? (
          <>
            {' '}
            pronta <span className="bt-lembrete__det">· {passiva.textoDoGatilho}</span>
          </>
        ) : (
          <span className="bt-lembrete__det"> · a cada turno: {efeito}</span>
        )}
      </p>
      <div className="bt-lembrete__acoes" role="group" aria-labelledby={`${id}-texto`}>
        <button
          ref={botao}
          type="button"
          className="bt-botao bt-botao--passiva"
          disabled={esperando || motivo !== null}
          aria-expanded={ativar && precisaPerguntar(passiva) ? aberto : undefined}
          aria-describedby={motivo === null ? undefined : `${id}-motivo`}
          onClick={sim}
        >
          {ativar ? `Ativar${custo === null || passiva.custo.tipo === 'pergunta' || precisaPerguntar(passiva) ? '' : ` · ${custo}`}${precisaPerguntar(passiva) ? '…' : ''}` : 'Aplicar'}
        </button>
        <button type="button" className="bt-botao" disabled={esperando} onClick={() => pedir({ tipo: 'lembrete', ...base, aplicar: false })}>
          {ativar ? 'Agora não' : 'Pular'}
        </button>
      </div>
      {motivo !== null && (
        <p className="bt-lembrete__motivo" id={`${id}-motivo`}>
          {motivo}
        </p>
      )}
      {erro !== null && (
        <p className="bt-lembrete__motivo" role="alert">
          {erro}
        </p>
      )}
      {aberto && (
        <PainelDaPassiva
          passiva={passiva}
          tokenId={lembrete.tokenId}
          alvos={alvos}
          sistema={sistema}
          aplicarLivre={aplicarLivre}
          esperando={esperando}
          onPedir={onPedir}
          onVoltar={() => {
            setAberto(false)
            botao.current?.focus()
          }}
          rotuloDoVoltar="Fechar"
          className="bt-lembrete__papel"
          porCima
        />
      )}
    </li>
  )
}

/**
 * A faixa de lembretes: um por passiva esperando ("Ativar / Agora não" no
 * gatilho, "Aplicar / Pular" no começo da vez). Some quando não há nenhum.
 */
export function LembretesDaPassiva({ itens, className, ...resto }: LembretesDaPassivaProps) {
  if (itens.length === 0) return null
  return (
    <section className={['bt-lembretes', className].filter(Boolean).join(' ')} aria-label="Lembretes de passiva">
      <ul className="bt-lembretes__lista">
        {itens.map((item) =>
          'regra' in item ? (
            <UmLembreteDaRegra key={`${item.lembrete.tokenId}:${item.lembrete.chave}`} item={item} {...resto} />
          ) : 'custo' in item ? (
            <UmLembreteDoCusto key={`${item.lembrete.tokenId}:${item.lembrete.chave}`} item={item} esperando={resto.esperando} onPedir={resto.onPedir} />
          ) : (
            <UmLembrete key={`${item.lembrete.tokenId}:${item.lembrete.chave}`} item={item} {...resto} />
          ),
        )}
      </ul>
    </section>
  )
}
