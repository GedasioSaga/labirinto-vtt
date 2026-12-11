import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { variantesDe } from '../../lib/batalha/escolhaEEvolucao'
import { passivasDe, passivasLigadas, type PassivaNaTira } from '../../lib/batalha/passivas'
import { selosDoToken } from '../../lib/batalha/selos'
import type { CartaDaOrdem, TurnosDaCena } from '../../lib/batalha/turnos'
import type { CombateParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { PipDaVez } from './dadosDoMenu'
import { CabecaDaVez, Tira, andarComSetas, semRolarDeLado } from './ListaDeTecnicas'
import './batalha.css'
import './combate.css'
import './passiva.css'
import type { AlvoDaPassiva, PedirPassiva } from './daPassivasDaBatalha/tipos'
import { ROTULO_DO_ESTADO, detalheDaPassiva, resumoDaPassiva, detalheNaTira, custoNaTira } from './daPassivasDaBatalha/textosDaPassiva'
import { PainelDaPassiva } from './daPassivasDaBatalha/PainelDaPassiva'
export { LembretesDaPassiva } from './daPassivasDaBatalha/LembretesDaPassiva'
export type { LembretesDaPassivaProps } from './daPassivasDaBatalha/LembretesDaPassiva'
export { recursosParaSair, lembreteDaRegraNaTela, lembretesNaTela } from './daPassivasDaBatalha/lembretesNaTela'
export type { LembreteDaPassivaNaTela, LembreteDoCustoNaTela, LembreteDaRegraNaTela, LembreteNaTela } from './daPassivasDaBatalha/lembretesNaTela'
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

