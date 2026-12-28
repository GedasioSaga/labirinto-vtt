import { useState, type CSSProperties } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { tempoDePensar } from '../../regras/cassino/poquer/cegas'
import { atalhosDoAumento, type LancePoquer } from '../../regras/cassino/poquer/estado'
import type { JogadorVisto, VisaoPoquer } from '../../regras/cassino/poquer/visao'
import { AnelDoTempo, type TempoDaVez } from './AnelDoTempo'
import { dicaDoPoquer, emNumero } from './relatoDoPoquer'
import { useTravaDoClique } from './travaDoClique'

/**
 * A barra de quem joga: à esquerda, largar e pagar; à direita, quanto apostar e o botão que aposta. Os atalhos (Mínimo,
 * Meio pote, Pote, Tudo) só movem o deslizador: quem aposta é o botão, que diz o valor. Quando não é a minha vez, a
 * barra conta o que a mesa espera, na mesma altura, para nada pular.
 */

export interface PropsDaBarraDoPoquer {
  visao: VisaoPoquer
  eu: JogadorVisto
  lances: readonly LancePoquer[]
  nomes: readonly string[]
  encerrada: boolean
  parada: boolean
  tempo: TempoDaVez | undefined
  onLance: (indice: number) => void
}

const ATALHOS = [
  ['minimo', 'Mínimo'],
  ['meioPote', 'Meio pote'],
  ['pote', 'Pote'],
  ['tudo', 'Tudo'],
] as const

function textoDoEstado(visao: VisaoPoquer, minhaVez: boolean, encerrada: boolean, parada: boolean): string {
  if (encerrada || visao.fim !== null) return 'Partida encerrada'
  if (minhaVez) return 'Sua vez'
  if (parada) return 'Mesa parada'
  if (visao.fase === 'virando') return 'Virando as cartas'
  return visao.fase === 'fimDaMao' ? 'Fim da mão' : 'Aguarde'
}

export function BarraDoPoquer({ visao, eu, lances, nomes, encerrada, parada, tempo, onLance }: PropsDaBarraDoPoquer) {
  const trava = useTravaDoClique()
  /** O valor no deslizador, só para a decisão em que ele foi escolhido. */
  const [escolha, setEscolha] = useState<{ jogada: number; para: number } | null>(null)

  const minhaVez = visao.fase === 'apostando' && lances.length > 0
  const jogar = (lance: LancePoquer, cliques: number): void => {
    const indice = lances.indexOf(lance)
    if (indice < 0 || !trava.livre(cliques)) return
    trava.jogou()
    onLance(indice)
  }
  const aumentos = lances.flatMap((l) => (l.tipo === 'aumentar' ? [l] : []))
  const escolhido = (escolha?.jogada === visao.jogada ? aumentos.find((l) => l.para === escolha.para) : undefined) ?? aumentos[0]
  const pagar = lances.find((l) => l.tipo === 'pagar')
  const deTipo = (tipo: 'desistir' | 'passar' | 'mostrar' | 'proxima'): LancePoquer | undefined => lances.find((l) => l.tipo === tipo)
  const [desistir, passar, mostrar, proxima] = [deTipo('desistir'), deTipo('passar'), deTipo('mostrar'), deTipo('proxima')]
  const atalhos = atalhosDoAumento({ aposta: visao.aposta, minimo: visao.minimo, pote: visao.pote, naRua: eu.naRua, fichas: eu.fichas })
  const escolher = (para: number): void => setEscolha({ jogada: visao.jogada, para })

  const textoDeApostar = (para: number): string => {
    if (para === atalhos.tudo) return `Apostar tudo (${emNumero(para)})`
    return visao.aposta === 0 ? `Apostar ${emNumero(para)}` : `Aumentar para ${emNumero(para)}`
  }

  return (
    <div className={classes('un-eu pq-barra', minhaVez && 'un-eu--vez')}>
      {minhaVez && <AnelDoTempo tempo={tempo} totalMs={tempoDePensar(visao.opcoes)} parada={parada} minha />}
      {(!minhaVez || tempo === undefined) && <span className="un-eu-vez">{textoDoEstado(visao, minhaVez, encerrada, parada)}</span>}
      {desistir !== undefined && (
        <button type="button" className="jm-btn" onClick={(ev) => jogar(desistir, ev.detail)}>
          Desistir
        </button>
      )}
      {passar !== undefined && (
        <button type="button" className="jm-btn jm-btn--primario pq-fixo" onClick={(ev) => jogar(passar, ev.detail)}>
          Passar
        </button>
      )}
      {pagar?.tipo === 'pagar' && (
        <button type="button" className="jm-btn jm-btn--primario pq-fixo" onClick={(ev) => jogar(pagar, ev.detail)}>
          {pagar.valor === eu.fichas ? `Pagar com tudo (${emNumero(pagar.valor)})` : `Pagar ${emNumero(pagar.valor)}`}
        </button>
      )}
      {!minhaVez && <span className="un-eu-dica">{encerrada ? '' : dicaDoPoquer(visao, lances, nomes)}</span>}
      {minhaVez && escolhido === undefined && <span className="un-eu-dica">{passar === undefined ? 'Aqui não dá mais para aumentar: pague ou desista.' : 'Ninguém mais pode apostar contra você.'}</span>}
      {escolhido !== undefined && (
        <>
          {aumentos.length > 1 ? (
            <div className="pq-quanto" role="group" aria-label="Quanto apostar">
              <span className="pq-atalhos">
                {ATALHOS.map(([qual, texto]) => (
                  <button key={qual} type="button" className="pq-atalho" aria-pressed={escolhido.para === atalhos[qual]} aria-label={`${texto}: ${emNumero(atalhos[qual])}`} onClick={() => escolher(atalhos[qual])}>
                    {texto}
                  </button>
                ))}
              </span>
              <input
                type="range"
                className="pq-deslizador"
                aria-label="Valor da aposta"
                aria-valuetext={`${emNumero(escolhido.para)} fichas`}
                min={0}
                max={aumentos.length - 1}
                step={1}
                value={aumentos.indexOf(escolhido)}
                style={{ '--pq-cheio': `${(aumentos.indexOf(escolhido) / (aumentos.length - 1)) * 100}%` } as CSSProperties}
                onChange={(ev) => escolher(aumentos[Number(ev.target.value)]?.para ?? escolhido.para)}
              />
            </div>
          ) : (
            <span className="un-eu-dica" />
          )}
          <button type="button" className={classes('jm-btn pq-apostar', escolhido.para === atalhos.tudo && 'pq-apostar--tudo')} onClick={(ev) => jogar(escolhido, ev.detail)}>
            {textoDeApostar(escolhido.para)}
          </button>
        </>
      )}
      {!encerrada && mostrar !== undefined && (
        <button type="button" className="jm-btn" onClick={(ev) => jogar(mostrar, ev.detail)}>
          Mostrar a mão
        </button>
      )}
      {!encerrada && proxima !== undefined && (
        <button type="button" className="jm-btn jm-btn--primario" onClick={(ev) => jogar(proxima, ev.detail)}>
          Próxima mão
        </button>
      )}
    </div>
  )
}
