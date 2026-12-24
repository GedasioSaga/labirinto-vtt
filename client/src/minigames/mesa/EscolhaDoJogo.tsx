import { useId, useState } from 'react'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/index'
import { JOGO_DE_MESA_REF_DO_MESTRE, type ConvidavelNaMesa, type JogoNaMesa } from '../../net/protocoloDoJogoDeMesa'
import { jogaEmDupla, OPCOES_DO_JOGO, PESSOAS_POSSIVEIS, plural, textoDoConfronto } from './comum'
import './mesa.css'

/**
 * "Jogar nesta mesa": escolhe o jogo (os que a mesa oferece, `jogoDeMesa.mesa`),
 * os adversários (referências opacas, mais o mestre quando ele pode ser
 * chamado) e, no dominó a 4, quem é a sua dupla. Devolve o jogo e os
 * convidados na ordem dos lugares depois de quem desafia (no dominó a 4, a
 * dupla fica no lugar 2: 0 e 2 contra 1 e 3). Jogo com regras da casa mostra
 * cada uma, ligada ou desligada como o motor sugere. Só apresentação.
 */

export interface PropsDaEscolha {
  jogos: readonly JogoNaMesa[]
  convidaveis: readonly ConvidavelNaMesa[]
  /** O mestre pode ser chamado (a referência dele é `JOGO_DE_MESA_REF_DO_MESTRE`). */
  mestre: boolean
  /** Nome de quem desafia, para mostrar os lados e as duplas. */
  eu: string
  onDesafiar: (jogo: IdDoJogo, convidados: string[], opcoes?: OpcoesDaPartida) => void
  onCancelar: () => void
}

export function EscolhaDoJogo({ jogos, convidaveis, mestre, eu, onDesafiar, onCancelar }: PropsDaEscolha) {
  const id = useId()
  const [idDoJogo, setIdDoJogo] = useState<IdDoJogo | null>(null)
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [dupla, setDupla] = useState<string | null>(null)
  const [opcoes, setOpcoes] = useState<OpcoesDaPartida>({})

  const pessoas: readonly ConvidavelNaMesa[] = mestre ? [{ ref: JOGO_DE_MESA_REF_DO_MESTRE, nome: 'Mestre' }, ...convidaveis] : convidaveis
  const nomeDe = (ref: string): string => pessoas.find((p) => p.ref === ref)?.nome ?? ref
  const jogo = jogos.find((j) => j.id === idDoJogo) ?? null
  const maximo = Math.max(0, ...(jogo === null ? jogos : [jogo]).map((j) => j.max - 1))
  const total = 1 + escolhidos.length
  const emDupla = jogo !== null && jogaEmDupla(jogo.id, total)
  const parceiro = emDupla ? (escolhidos.find((r) => r === dupla) ?? escolhidos[1] ?? null) : null
  const sozinhos = escolhidos.filter((r) => r !== parceiro)
  const ordem = emDupla && parceiro !== null ? [sozinhos[0] ?? '', parceiro, sozinhos[1] ?? ''] : escolhidos
  const regras = jogo === null ? undefined : OPCOES_DO_JOGO[jogo.id]
  const possiveis = jogo === null ? undefined : PESSOAS_POSSIVEIS[jogo.id]
  const cabe = jogo !== null && total >= jogo.min && total <= jogo.max && (possiveis?.includes(total) ?? true)

  let dica = ''
  if (jogo === null) dica = 'Escolha o jogo.'
  else if (total < jogo.min) dica = `${jogo.nome}: escolha mais ${plural(jogo.min - total, 'adversário', 'adversários')}.`
  else if (total > jogo.max) dica = `${jogo.nome} é para até ${jogo.max} pessoas: tire ${plural(total - jogo.max, 'adversário', 'adversários')}.`
  else if (!cabe) dica = `${jogo.nome} é para ${possiveis?.join(' ou ')} pessoas: ponha ou tire alguém.`

  const alternar = (ref: string): void => setEscolhidos((lista) => (lista.includes(ref) ? lista.filter((r) => r !== ref) : [...lista, ref]))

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
              <input type="radio" name={`${id}-jogo`} checked={idDoJogo === j.id} onChange={() => setIdDoJogo(j.id)} />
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
      {emDupla && (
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
      {regras !== undefined && (
        <fieldset className="jm-grupo jm-regras">
          <legend>Regras da casa</legend>
          {regras.map((o) => {
            const valor = opcoes[o.id] ?? o.padrao
            const mudar = (novo: number): void => setOpcoes((atuais) => ({ ...atuais, [o.id]: novo }))
            return o.escolhas === undefined ? (
              <label key={o.id} className="jm-regra">
                <input type="checkbox" checked={valor === 1} onChange={(ev) => mudar(ev.target.checked ? 1 : 0)} />
                <span>
                  {o.nome}
                  <small>{o.dica}</small>
                </span>
              </label>
            ) : (
              <div key={o.id} className="jm-opcoes" role="radiogroup" aria-label={o.nome}>
                {o.escolhas.map((texto, i) => (
                  <label key={texto} className="jm-opcao">
                    <input type="radio" name={`${id}-${o.id}`} checked={valor === i} onChange={() => mudar(i)} />
                    {texto}
                  </label>
                ))}
              </div>
            )
          })}
        </fieldset>
      )}
      {jogo !== null && escolhidos.length > 0 && cabe && <p className="jm-cartao-texto">{textoDoConfronto(jogo.id, [eu, ...ordem.map(nomeDe)])}</p>}
      {dica !== '' && <p className="jm-cartao-detalhe">{dica}</p>}
      <div className="jm-acoes">
        <button type="button" className="jm-btn jm-btn--primario" disabled={!cabe} onClick={() => jogo !== null && (regras === undefined ? onDesafiar(jogo.id, ordem) : onDesafiar(jogo.id, ordem, opcoes))}>
          Desafiar
        </button>
        <button type="button" className="jm-btn" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
