import { useId, useState, type ReactNode } from 'react'
import type { IdDoJogo, OpcaoDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/index'
import { JOGO_DE_MESA_REF_DO_MESTRE, type ConvidavelNaMesa, type JogoNaMesa } from '../../net/protocoloDoJogoDeMesa'
import { cabemNoJogo, jogaEmDupla, nomesNosLugares, OPCOES_DO_JOGO, PESSOAS_POSSIVEIS, plural, REGRAS_PRINCIPAIS, ROBOS_COMPLETAM_ATE, TEM_ROBO, textoDoConfronto } from './comum'
import './mesa.css'

/**
 * "Jogar nesta mesa": escolhe o jogo (os que a mesa oferece, `jogoDeMesa.mesa`),
 * os adversários (referências opacas, mais o mestre quando ele pode ser
 * chamado) e, no dominó a 4, quem é a sua dupla. Devolve o jogo e os
 * convidados na ordem dos lugares depois de quem desafia (no dominó a 4, a
 * dupla fica no lugar 2: 0 e 2 contra 1 e 3). Jogo com regras da casa mostra
 * cada uma, ligada ou desligada como o motor sugere; o de muitas regras guarda
 * as menores em "Mais regras da casa". Jogo com robô ganha o número deles, e o
 * que aceita um só dá para jogar sem chamar ninguém; no Pôquer eles já vêm até
 * completar 6 lugares, e quem mexe no número manda. Só apresentação.
 */

export interface PropsDaEscolha {
  jogos: readonly JogoNaMesa[]
  convidaveis: readonly ConvidavelNaMesa[]
  /** O mestre pode ser chamado (a referência dele é `JOGO_DE_MESA_REF_DO_MESTRE`). */
  mestre: boolean
  /** Nome de quem desafia, para mostrar os lados e as duplas. */
  eu: string
  /** A escolha está na tela do mestre: ele já está na partida. */
  souMestre?: boolean
  onDesafiar: (jogo: IdDoJogo, convidados: string[], opcoes?: OpcoesDaPartida, robos?: number) => void
  onCancelar: () => void
}

/** A regra que só vale com o mestre na partida, a que só vale com ele na banca, e o que dizer quando não dá. */
function porQueNao(opcao: OpcaoDoJogo, escolha: number, comMestre: boolean, mestreNaBanca: boolean): string | null {
  if (opcao.id === 'banca' && escolha === 1 && !comMestre) return 'Chame o mestre para ele fazer a banca.'
  if (opcao.id === 'no17' && escolha === 2 && !mestreNaBanca) return 'Só com o mestre na banca.'
  return null
}

export function EscolhaDoJogo({ jogos, convidaveis, mestre, eu, souMestre = false, onDesafiar, onCancelar }: PropsDaEscolha) {
  const id = useId()
  const [idDoJogo, setIdDoJogo] = useState<IdDoJogo | null>(null)
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [dupla, setDupla] = useState<string | null>(null)
  const [escolhidas, setEscolhidas] = useState<OpcoesDaPartida>({})
  /** `null` = ninguém mexeu no número de robôs deste jogo. */
  const [pedidos, setPedidos] = useState<number | null>(null)

  const pessoas: readonly ConvidavelNaMesa[] = mestre ? [{ ref: JOGO_DE_MESA_REF_DO_MESTRE, nome: 'Mestre' }, ...convidaveis] : convidaveis
  const nomeDe = (ref: string): string => pessoas.find((p) => p.ref === ref)?.nome ?? ref
  const jogo = jogos.find((j) => j.id === idDoJogo) ?? null
  const maximo = Math.max(0, ...(jogo === null ? jogos : [jogo]).map((j) => j.max - 1))
  const pessoasNaMesa = 1 + escolhidos.length
  const regras = jogo === null ? undefined : OPCOES_DO_JOGO[jogo.id]
  const comMestre = souMestre || escolhidos.includes(JOGO_DE_MESA_REF_DO_MESTRE)
  const mestreNaBanca = comMestre && escolhidas.banca === 1
  // Tirou o mestre da mesa: a regra que dependia dele volta ao padrão, sem perder as outras.
  const opcoes = Object.fromEntries(
    Object.entries(escolhidas).filter(([qual, valor]) => regras?.some((o) => o.id === qual && porQueNao(o, valor, comMestre, mestreNaBanca) === null) === true),
  )
  const temRobo = jogo !== null && TEM_ROBO.has(jogo.id)
  const possiveis = jogo === null ? undefined : PESSOAS_POSSIVEIS[jogo.id]
  const cabeMais = (robos: number): boolean => jogo !== null && pessoasNaMesa + robos <= jogo.max && cabemNoJogo(jogo.id, pessoasNaMesa + robos, opcoes)
  // No jogo que pula um número (2 ou 4), os botões de robô pulam junto.
  const numerosDeRobos = temRobo ? Array.from({ length: jogo.max }, (_, i) => i).filter((r) => cabeMais(r) && (r === 0 || (possiveis?.includes(pessoasNaMesa + r) ?? true))) : [0]
  const completam = jogo === null ? 0 : Math.max(0, (ROBOS_COMPLETAM_ATE[jogo.id] ?? 0) - pessoasNaMesa)
  const robos = numerosDeRobos.filter((r) => r <= (pedidos ?? completam)).pop() ?? 0
  const menosRobos = numerosDeRobos.filter((r) => r < robos).pop()
  const maisRobos = numerosDeRobos.find((r) => r > robos)
  const total = pessoasNaMesa + robos
  const emDupla = jogo !== null && jogaEmDupla(jogo.id, total)
  const parceiro = emDupla ? (escolhidos.find((r) => r === dupla) ?? escolhidos[1] ?? null) : null
  const sozinhos = escolhidos.filter((r) => r !== parceiro)
  const ordem = emDupla && parceiro !== null ? [...sozinhos.slice(0, 1), parceiro, ...sozinhos.slice(1)] : escolhidos
  const cabe = jogo !== null && total >= jogo.min && total <= jogo.max && (possiveis?.includes(total) ?? true) && cabemNoJogo(jogo.id, total, opcoes)

  let dica = ''
  if (jogo === null) dica = 'Escolha o jogo.'
  else if (total < jogo.min) dica = `${jogo.nome}: escolha mais ${plural(jogo.min - total, 'adversário', 'adversários')}${temRobo ? ' ou ponha um robô' : ''}.`
  else if (total > jogo.max) dica = `${jogo.nome} é para até ${jogo.max} pessoas: tire ${plural(total - jogo.max, 'adversário', 'adversários')}.`
  else if (!cabe && possiveis === undefined) dica = mestreNaBanca && total === 1 ? 'A banca precisa de alguém para jogar contra ela: chame um jogador ou ponha um robô.' : `${jogo.nome} é para até ${jogo.max - 1} jogadores contra a banca: tire alguém.`
  else if (!cabe) dica = `${jogo.nome} é para ${possiveis?.join(' ou ')} pessoas: ponha ou tire alguém.`

  const mudar = (qual: string, novo: number): void => setEscolhidas((atuais) => ({ ...atuais, [qual]: novo }))
  const principais = jogo === null ? undefined : REGRAS_PRINCIPAIS[jogo.id]
  // Só pergunta como as duas pessoas se sentam quando há duas pessoas e dois robôs.
  const oLado = regras?.find((o) => o.id === 'lado')
  const perguntaOLado = oLado !== undefined && pessoasNaMesa === 2 && total === 4
  const daCasa = regras?.filter((o) => o !== oLado)
  const regra = (o: OpcaoDoJogo): ReactNode => {
    const valor = opcoes[o.id] ?? o.padrao
    if (o.escolhas === undefined) {
      return (
        <label key={o.id} className="jm-regra">
          <input type="checkbox" checked={valor === 1} onChange={(ev) => mudar(o.id, ev.target.checked ? 1 : 0)} />
          <span>
            {o.nome}
            <small>{o.dica}</small>
          </span>
        </label>
      )
    }
    const motivos = [...new Set(o.escolhas.flatMap((_, i) => porQueNao(o, i, comMestre, mestreNaBanca) ?? []))]
    const botoes = (
      <div key={o.id} className="jm-opcoes" role="radiogroup" aria-label={o.nome}>
        {o.escolhas.map((texto, i) => (
          <label key={texto} className="jm-opcao">
            <input type="radio" name={`${id}-${o.id}`} checked={valor === i} disabled={porQueNao(o, i, comMestre, mestreNaBanca) !== null} onChange={() => mudar(o.id, i)} />
            {texto}
          </label>
        ))}
      </div>
    )
    if (principais === undefined) return botoes
    return (
      <div key={o.id} className="jm-regra-de-escolha">
        <span>
          {o.nome}
          <small>{[o.dica, ...motivos].join(' ')}</small>
        </span>
        {botoes}
      </div>
    )
  }

  const alternar = (ref: string): void => setEscolhidos((lista) => (lista.includes(ref) ? lista.filter((r) => r !== ref) : [...lista, ref]))

  const desafiar = (qual: IdDoJogo): void => {
    if (temRobo) onDesafiar(qual, ordem, opcoes, robos)
    else if (regras === undefined) onDesafiar(qual, ordem)
    else onDesafiar(qual, ordem, opcoes)
  }

  return (
    <div className="jm-raiz jm-cartao jm-escolha" role="dialog" aria-labelledby={`${id}-titulo`}>
      <h2 className="jm-cartao-titulo" id={`${id}-titulo`}>
        Jogar nesta mesa
      </h2>
      <fieldset className="jm-grupo">
        <legend>Jogo</legend>
        <div className="jm-opcoes">
          {jogos.map((j) => (
            <label key={j.id} className="jm-opcao">
              <input
                type="radio"
                name={`${id}-jogo`}
                checked={idDoJogo === j.id}
                onChange={() => {
                  setIdDoJogo(j.id)
                  setPedidos(null)
                }}
              />
              {j.nome}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="jm-grupo">
        <legend>Adversários</legend>
        {pessoas.length === 0 ? (
          <p className="jm-cartao-detalhe">Ninguém para chamar agora.</p>
        ) : (
          <div className="jm-opcoes">
            {pessoas.map((p) => {
              const marcado = escolhidos.includes(p.ref)
              return (
                <label key={p.ref} className="jm-opcao">
                  <input type="checkbox" checked={marcado} disabled={!marcado && escolhidos.length >= maximo} onChange={() => alternar(p.ref)} />
                  {p.nome}
                </label>
              )
            })}
          </div>
        )}
      </fieldset>
      {perguntaOLado && <div className="jm-grupo">{regra(oLado)}</div>}
      {emDupla && escolhidos.length > 1 && (
        <fieldset className="jm-grupo">
          <legend>Sua dupla</legend>
          <div className="jm-opcoes">
            {escolhidos.map((ref) => (
              <label key={ref} className="jm-opcao">
                <input type="radio" name={`${id}-dupla`} checked={parceiro === ref} onChange={() => setDupla(ref)} />
                {nomeDe(ref)} joga com você
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {temRobo && (
        <div className="jm-robos" role="group" aria-label="Robôs na mesa">
          <span>
            Robôs na mesa
            <small>Completam os lugares vagos e jogam sozinhos.</small>
          </span>
          <button type="button" className="jm-btn" aria-label="Tirar um robô" disabled={menosRobos === undefined} onClick={() => setPedidos(menosRobos ?? 0)}>
            −
          </button>
          <output aria-live="polite">{robos}</output>
          <button type="button" className="jm-btn" aria-label="Pôr um robô" disabled={maisRobos === undefined} onClick={() => setPedidos(maisRobos ?? robos)}>
            +
          </button>
        </div>
      )}
      {daCasa !== undefined && (
        <fieldset className="jm-grupo jm-regras">
          <legend>Regras da casa</legend>
          {daCasa.slice(0, principais).map(regra)}
          {principais !== undefined && (
            <details className="jm-mais-regras">
              <summary>Mais regras da casa</summary>
              {daCasa.slice(principais).map(regra)}
            </details>
          )}
        </fieldset>
      )}
      {jogo !== null && (escolhidos.length > 0 || emDupla) && cabe && <p className="jm-cartao-texto">{textoDoConfronto(jogo.id, emDupla ? nomesNosLugares(jogo.id, [eu, ...ordem.map(nomeDe)], robos, opcoes) : [eu, ...ordem.map(nomeDe)])}</p>}
      {dica !== '' && <p className="jm-cartao-detalhe">{dica}</p>}
      <div className="jm-acoes">
        <button type="button" className="jm-btn jm-btn--primario" disabled={!cabe} onClick={() => jogo !== null && desafiar(jogo.id)}>
          {escolhidos.length === 0 && cabe ? 'Jogar' : 'Desafiar'}
        </button>
        <button type="button" className="jm-btn" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
