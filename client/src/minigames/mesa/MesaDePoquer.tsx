import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { CARTAS_NA_MESA, type LancePoquer } from '../../regras/cassino/poquer/estado'
import { cartasQueValem, type VisaoPoquer } from '../../regras/cassino/poquer/visao'
import { PECA_DO_POTE, pecaDaAposta, pecaDaCarta, pecaDaMesa, pecaDaPlaca, useMovimentoDoPoquer, VOOS_DE_FICHA, type GuardarPeca, type PecasDoPoquer } from './animacoesDoPoquer'
import type { TempoDaVez } from './AnelDoTempo'
import { BarraDoPoquer } from './BarraDoPoquer'
import { CartaFrancesa, nomeDaCartaFrancesa } from './cartaFrancesa'
import { CartaoDoFim, juntarNomes, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { PilhaDoPoquer } from './fichasDoPoquer'
import { emPosto, LugarDoPoquer, MarcaDoBotao, postosNaMesa } from './LugarDoPoquer'
import { BotaoDasMaos, MaosDoPoquer } from './MaosDoPoquer'
import { emNumero, relatoDaMesaDePoquer, textoDaColocacao } from './relatoDoPoquer'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import './uno.css'
import './poquer.css'

/**
 * A mesa de Pôquer vista de cima: a borda de madeira, o feltro oval, quem joga em volta e, no meio, as cinco cartas e os
 * potes. As minhas duas cartas ficam embaixo, grandes, com o nome da mão que elas fazem; as fichas de cada um andam da
 * placa para a frente dele, daí para o pote e do pote para quem ganhou. É a mesma mesa para o mestre e para a jogadora.
 * No canto, "Qual mão ganha" abre a tabela das dez mãos ao lado (`MaosDoPoquer.tsx`).
 */

export interface PropsDaMesaDePoquer extends PropsDoJogoDeMesa<VisaoPoquer, LancePoquer> {
  /** Quem caiu da mesa online fica marcado na placa. */
  conectados?: readonly boolean[]
  robos?: readonly number[]
  /** Só o mestre que assiste com "Ver as mãos" ligado. */
  maosAbertas?: readonly (readonly string[])[]
  /** Até quando vai a vez de agora; sem ele, a vez não tem prazo. */
  tempo?: TempoDaVez
  /** A cena está em pausa ou em batalha. */
  parada?: boolean
}

/** O maior valor que uma ficha voando mostra é só enfeite: o número certo está no pote. */
const FICHA_QUE_VOA = 100

export function MesaDePoquer({ visao, lances, nomes, lugar, encerrada = false, onLance, onFechar, conectados, robos = [], maosAbertas, tempo, parada = false }: PropsDaMesaDePoquer) {
  const sala = useRef<HTMLDivElement>(null)
  const pecas = useRef(new Map<string, HTMLElement>())
  const voos = useRef<(HTMLSpanElement | null)[]>([])
  const tela = useMemo<PecasDoPoquer>(() => ({ sala, pecas, voos }), [])
  const guardar = useMemo<GuardarPeca>(
    () => (peca, el) => {
      if (el === null) pecas.current.delete(peca)
      else pecas.current.set(peca, el)
    },
    [],
  )

  const [comTabela, setComTabela] = useState(false)
  const idDaTabela = useId()
  const botaoDasMaos = useRef<HTMLButtonElement>(null)
  const fecharTabela = () => {
    setComTabela(false)
    botaoDasMaos.current?.focus()
  }
  // Com a tabela aberta o Esc é dela: o editor atrás largaria a ferramenta.
  const teclar = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || !comTabela) return
    e.stopPropagation()
    fecharTabela()
  }

  const possiveis = encerrada ? [] : lances
  const minhaVez = visao.fase === 'apostando' && possiveis.length > 0
  useMovimentoDoPoquer(visao, minhaVez, tela)

  const eu = visao.meuLugar === null ? undefined : visao.jogadores[visao.meuLugar]
  const postos = postosNaMesa(visao.lugares, visao.meuLugar)
  // As que não ganharam apagam, e dá para ver com que cada um levou o pote.
  const valem = cartasQueValem(visao)
  const destaque = (carta: string): string | false => valem !== null && (valem.has(carta) ? 'pq-carta--vale' : 'pq-carta--apagada')
  const madeira = madeiraDaMoldura()
  const feltro = feltroDoDomino()
  const apostas = [...postos.map((p) => ({ lugar: p.lugar, ...p.aposta })), ...(visao.meuLugar === null ? [] : [{ lugar: visao.meuLugar, x: 50, y: 67 }])]

  return (
    <div className="pq-mesa" onKeyDown={teclar}>
      <div className="pq-tudo">
        <div className="pq-sala" ref={sala}>
          <div className="pq-borda" style={madeira === null ? undefined : { backgroundImage: madeira }}>
            <div className="pq-feltro" style={feltro === null ? undefined : { backgroundImage: feltro }} />
          </div>

          <div className="pq-centro" role="group" aria-label={visao.mesa.length === 0 ? 'Nenhuma carta na mesa ainda' : `Cartas da mesa: ${visao.mesa.map(nomeDaCartaFrancesa).join(', ')}`}>
            {Array.from({ length: CARTAS_NA_MESA }, (_, i) => {
              const carta = visao.mesa[i]
              return (
                <span key={i} className="pq-vaga">
                  {carta !== undefined && (
                    <span className={classes('pq-carta', destaque(carta))} ref={(el) => guardar(pecaDaMesa(i), el)}>
                      <CartaFrancesa carta={carta} />
                    </span>
                  )}
                </span>
              )
            })}
          </div>
          <Potes visao={visao} nomes={nomes} guardar={guardar} />

          <ol className="pq-lugares" aria-label="Quem está na mesa">
            {postos.map((posto) => (
              <LugarDoPoquer
                key={posto.lugar}
                visao={visao}
                posto={posto}
                nome={nomeDoLugar(nomes, posto.lugar)}
                robo={robos.includes(posto.lugar)}
                caiu={conectados?.[posto.lugar] === false}
                cartas={visao.jogadores[posto.lugar]?.cartas ?? maosAbertas?.[posto.lugar] ?? null}
                jaVistas={maosAbertas !== undefined}
                valem={valem}
                tempo={tempo}
                parada={parada}
                guardar={guardar}
              />
            ))}
          </ol>

          {apostas.map(({ lugar: l, x, y }) => (
            <span key={l} className="pq-aposta-posto" style={emPosto(x, y)}>
              <Aposta valor={visao.jogadores[l]?.naRua ?? 0} guardar={(el) => guardar(pecaDaAposta(l), el)} />
            </span>
          ))}

          {eu !== undefined && visao.meuLugar !== null && <MinhaMao visao={visao} lugar={visao.meuLugar} largou={eu.situacao === 'largou'} fora={eu.colocacao !== null} destaque={destaque} guardar={guardar} />}
          {eu !== undefined && visao.meuLugar !== null && (
            <div className={classes('pq-caixa', visao.pagos.some((p) => p.vencedores.includes(visao.meuLugar ?? -1)) && 'pq-caixa--ganhou')} ref={(el) => guardar(pecaDaPlaca(visao.meuLugar ?? -1), el)}>
              <span>Suas fichas</span>
              <strong>{emNumero(eu.fichas)}</strong>
              {visao.botao === visao.meuLugar && <MarcaDoBotao />}
            </div>
          )}
          <div className="pq-caixa pq-caixa--mao">
            <span>Mão {emNumero(visao.mao)}</span>
            <strong>
              {emNumero(visao.cegas.menor)} e {emNumero(visao.cegas.maior)}
            </strong>
            <span>{visao.sobemEm === 1 ? 'As cegas sobem na próxima' : `Cegas, sobem em ${plural(visao.sobemEm, 'mão', 'mãos')}`}</span>
          </div>
          <BotaoDasMaos aberta={comTabela} controla={idDaTabela} botao={botaoDasMaos} onClick={() => setComTabela(!comTabela)} />

          {Array.from({ length: VOOS_DE_FICHA }, (_, i) => (
            <span
              key={i}
              className="pq-voo"
              aria-hidden="true"
              ref={(el) => {
                voos.current[i] = el
              }}
            >
              <PilhaDoPoquer valor={FICHA_QUE_VOA} />
            </span>
          ))}
        </div>

        <p className="un-relato" role="status" aria-live="polite">
          {relatoDaMesaDePoquer(visao, nomes)}
        </p>
        {eu !== undefined && <BarraDoPoquer visao={visao} eu={eu} lances={possiveis} nomes={nomes} encerrada={encerrada} parada={parada} tempo={tempo} onLance={onLance} />}
        {visao.fim !== null && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} textoDosPontos={textoDaColocacao} emOrdem />}
      </div>
      {comTabela && <MaosDoPoquer id={idDaTabela} onFechar={fecharTabela} />}
    </div>
  )
}

function Aposta({ valor, guardar }: { valor: number; guardar: (el: HTMLElement | null) => void }) {
  return (
    <span className={classes('pq-aposta', valor === 0 && 'pq-aposta--vazia')} ref={guardar}>
      {valor > 0 && (
        <>
          <PilhaDoPoquer valor={valor} />
          {emNumero(valor)}
        </>
      )}
    </span>
  )
}

/** Os potes já recolhidos, cada um com o seu valor; no fim da mão, quem levou cada um. */
function Potes({ visao, nomes, guardar }: { visao: VisaoPoquer; nomes: readonly string[]; guardar: GuardarPeca }) {
  const quem = (l: number): string => (l === visao.meuLugar ? 'você' : nomeDoLugar(nomes, l))
  const recolhido = visao.potes.reduce((soma, p) => soma + p.valor, 0)
  const nomeDoPote = (i: number): string => (i === 0 ? 'Pote' : 'Lateral')
  return (
    <div className="pq-potes" ref={(el) => guardar(PECA_DO_POTE, el)}>
      {visao.fase === 'fimDaMao'
        ? visao.pagos.map((p, i) => (
            <span key={i} className="pq-pote">
              {nomeDoPote(i)} <strong>{emNumero(p.valor)}</strong> para {juntarNomes(p.vencedores.map(quem))}
            </span>
          ))
        : visao.potes.map((p, i) => (
            <span key={i} className="pq-pote" title={visao.potes.length > 1 ? `Disputam: ${juntarNomes(p.lugares.map(quem))}` : undefined}>
              <PilhaDoPoquer valor={p.valor} />
              {nomeDoPote(i)} <strong>{emNumero(p.valor)}</strong>
            </span>
          ))}
      {visao.fase !== 'fimDaMao' && visao.pote > recolhido && (
        <span className="pq-pote pq-pote--total">
          {recolhido === 0 ? 'Apostas' : 'Com as apostas'} <strong>{emNumero(visao.pote)}</strong>
        </span>
      )}
    </div>
  )
}

function MinhaMao({ visao, lugar, largou, fora, destaque, guardar }: { visao: VisaoPoquer; lugar: number; largou: boolean; fora: boolean; destaque: (carta: string) => string | false; guardar: GuardarPeca }) {
  if (visao.minhaMao.length === 0) return null
  const nome = largou ? 'Você largou' : (visao.minhaForca?.nome ?? '')
  return (
    <div className={classes('pq-eu', (largou || fora) && 'pq-eu--largou')} role="group" aria-label={`Sua mão: ${visao.minhaMao.map(nomeDaCartaFrancesa).join(' e ')}${nome === '' ? '' : `; ${nome}`}`}>
      <div className="pq-eu-cartas">
        {visao.minhaMao.map((carta, i) => (
          <span key={i} className={classes('pq-carta', destaque(carta))} ref={(el) => guardar(pecaDaCarta(lugar, i), el)}>
            <CartaFrancesa carta={carta} />
          </span>
        ))}
      </div>
      {nome !== '' && <span className="pq-eu-nome">{nome}</span>}
    </div>
  )
}
