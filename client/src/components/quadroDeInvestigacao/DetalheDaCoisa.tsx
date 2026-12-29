import { useState } from 'react'
import { fioEntre } from '../../regras/quadro/mudar'
import { LEGENDA_DA_FOTO_MAX, PALAVRA_DO_FIO_MAX, TEXTO_DO_BILHETE_MAX } from '../../regras/quadro/leitura'
import type { QuadroInteiro } from '../../regras/quadro/doMestre'
import { soONome } from '../../regras/reveladoNoPino'
import { revelarPeloMapa, usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { ItemDoQuadro, QuadroDaPeca, QuemVeNoQuadro } from '../../types/mapa/quadro'
import { Botao } from '../grimorio/Botao'
import { CampoQueGuarda } from './CampoQueGuarda'
import { nomeDaCoisa, tipoDaCoisa } from './nomes'
import { QuemVe } from './QuemVe'

interface DetalheDaCoisaProps {
  coisa: ItemDoQuadro
  quadro: QuadroDaPeca
  inteiro: QuadroInteiro
  nomes: readonly string[]
  ligando: boolean
  aoMudarTexto: (texto: string) => void
  aoMudarQuemVe: (vistoPor: QuemVeNoQuadro | undefined) => void
  aoLigar: () => void
  aoMudarPalavra: (fioId: string, palavra: string) => void
  aoTirarFio: (fioId: string) => void
  aoTirar: () => void
}

/** A segunda trava do cartão: o quadro não revela o Prelúdio sozinho, e o botão diz o que falta. */
function FaltaRevelarONome({ verbeteId }: { verbeteId: string }) {
  const mesa = usePreludioNaMesa((estado) => estado.mesa)
  const podeRevelar = usePreludioNaMesa((estado) => estado.revelar !== null)
  const [revelando, setRevelando] = useState(false)
  const quem = mesa?.quemLe(soONome(verbeteId))
  if (quem === 'todos') return null
  if (quem === 'sem-campanha') return <p className="gr-nota">Os jogadores não veem este cartão: ele não está em nenhuma campanha. Marque uma no Prelúdio.</p>
  return (
    <div className="qi-falta">
      <p className="gr-nota">{quem === 'alguns' ? 'Só aparece para quem já conhece o nome no Prelúdio.' : 'Só aparece quando o nome for revelado no Prelúdio.'}</p>
      {podeRevelar && (
        <Botao
          tamanho="p"
          disabled={revelando}
          onClick={() => {
            setRevelando(true)
            void revelarPeloMapa([soONome(verbeteId)]).finally(() => setRevelando(false))
          }}
        >
          Revelar o nome a todos
        </Botao>
      )}
    </div>
  )
}

/** A coluna do quadro com uma coisa escolhida: o texto, quem vê, os barbantes e o tirar. */
export function DetalheDaCoisa({ coisa, quadro, inteiro, nomes, ligando, aoMudarTexto, aoMudarQuemVe, aoLigar, aoMudarPalavra, aoTirarFio, aoTirar }: DetalheDaCoisaProps) {
  const naTela = inteiro.coisas.find(({ id }) => id === coisa.id)
  if (naTela === undefined) return null
  const outras = inteiro.coisas.flatMap((outra) => {
    const fio = outra.id === coisa.id ? undefined : fioEntre(quadro, coisa.id, outra.id)
    return fio === undefined ? [] : [{ fio, outra }]
  })
  return (
    <section className="qi-detalhe" aria-label={tipoDaCoisa(naTela)}>
      <h3>{coisa.tipo === 'cartao' ? nomeDaCoisa(naTela) : tipoDaCoisa(naTela)}</h3>
      {coisa.tipo === 'bilhete' && coisa.de !== undefined && <p className="gr-nota">{coisa.de} prendeu este bilhete.</p>}
      {coisa.tipo === 'foto' && <CampoQueGuarda key={coisa.id} rotulo="Legenda" valor={coisa.legenda ?? ''} aoGuardar={aoMudarTexto} maxLength={LEGENDA_DA_FOTO_MAX} placeholder="Sem legenda" />}
      {coisa.tipo === 'bilhete' && <CampoQueGuarda key={coisa.id} rotulo="Texto" valor={coisa.texto} aoGuardar={aoMudarTexto} maxLength={TEXTO_DO_BILHETE_MAX} multilinha />}
      <QuemVe vistoPor={coisa.vistoPor} nomes={nomes} aoMudar={aoMudarQuemVe} />
      {coisa.tipo === 'cartao' && coisa.vistoPor !== undefined && <FaltaRevelarONome key={coisa.verbeteId} verbeteId={coisa.verbeteId} />}
      <div className="qi-barbantes">
        <Botao largo aria-pressed={ligando} onClick={aoLigar}>
          Ligar com barbante
        </Botao>
        {ligando && (
          <p className="gr-nota" role="status">
            Toque na outra coisa. Esc desiste.
          </p>
        )}
        {outras.length > 0 && (
          <ul>
            {outras.map(({ fio, outra }) => (
              <li key={fio.id}>
                <CampoQueGuarda rotulo={`Até: ${nomeDaCoisa(outra)}`} valor={fio.palavra ?? ''} aoGuardar={(palavra) => aoMudarPalavra(fio.id, palavra)} maxLength={PALAVRA_DO_FIO_MAX} placeholder="Palavra no barbante" />
                <Botao tamanho="p" aria-label={`Tirar o barbante até ${nomeDaCoisa(outra)}`} onClick={() => aoTirarFio(fio.id)}>
                  Tirar
                </Botao>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Botao variante="perigo" largo onClick={aoTirar}>
        Tirar do quadro
      </Botao>
    </section>
  )
}
