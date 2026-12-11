import { useId, useRef, useState } from 'react'
import type { PedidoDePassiva } from '../../../lib/batalha/combate'
import { DANO_DO_SANGRAMENTO } from '../../../lib/batalha/condicoes'
import { textoDaPaga, type EscolhaDaSaida, type SaidaPagando } from '../../../lib/batalha/condicoesNaVez'
import { alvoNoMotor } from '../../../lib/condicoes/traducao'
import type { CustoDaFormaNaTela } from '../../../lib/batalha/custoPorTurno'
import { BONUS_DA_PREPARACAO, NOME_DA_PREPARACAO } from '../../../lib/batalha/preparacao'
import { textoDoPorTurno } from '../../../lib/batalha/passivas'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { PedirPassiva } from './tipos'
import { custoNaTira, nomeCurto, precisaPerguntar } from './textosDaPassiva'
import { PainelDaPassiva } from './PainelDaPassiva'
import type { LembreteDaPassivaNaTela, LembreteDoCustoNaTela, LembreteDaRegraNaTela, LembreteNaTela } from './lembretesNaTela'

/**
 * A FAIXA DE LEMBRETES DA PASSIVA (corte da Fase 3 de `PassivasDaBatalha.tsx`): um lembrete por passiva esperando
 * ("Ativar / Agora não", "Aplicar / Pular"), o custo por turno da forma e as regras da mesa (Sangramento, Preparação,
 * Tentar sair). Ativar sai num clique quando não há o que perguntar; senão abre o papel ali embaixo.
 */

// ───────────────────────────────────────────────────────────────────────────
// A faixa de lembretes
// ───────────────────────────────────────────────────────────────────────────

/** "paga 20 SP ou rola Espírito (CD 13)": o "Tentar sair" na tira, com os nomes do sistema. */
function textoDaSaidaPagando(saida: SaidaPagando, sistema: SistemaDeRpg | null): string {
  const atributo = saida.atr === undefined ? null : (sistema?.atributos.find((candidato) => candidato.id === alvoNoMotor(saida.atr ?? ''))?.nome ?? saida.atr)
  const teste = atributo === null || saida.cd === undefined ? null : `rola ${atributo} ${contraDaSaida(saida, sistema)}`
  const paga = `paga ${textoDaPaga(saida)}`
  if (saida.como === 'pagar' || teste === null) return paga
  if (saida.como === 'teste') return teste
  return `${paga} ${saida.como === 'e' ? 'e' : 'ou'} ${teste}`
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
