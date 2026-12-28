import type { JSX } from 'react'
import { aberturasDaFesta, ABERTO, BOLAS_POR_ABERTURA, BOLAS_POR_APOSTA, NUMERO_DA_SORTE, TRINCA_DO_EXEMPLO } from '../../../regras/cassino/pachinko/maquina'
import { PASSOS_POR_SEGUNDO } from '../../../regras/cassino/pachinko/fisica'
import { numero } from '../tela/partesDaTela'
import type { VistaDaCena } from './cena'

/** O QUE A MÁQUINA FAZ AGORA, e o que cada boca paga. A chance dos três números não aparece aqui: é só do mestre. */

const bolas = (n: number): string => `${numero(n)} ${n === 1 ? 'bola' : 'bolas'}`
const fichas = (n: number): string => `${numero(n)} ${n === 1 ? 'ficha' : 'fichas'}`
const vezes = (n: number): string => `${numero(n)} ${n === 1 ? 'vez' : 'vezes'}`

const Boca = ({ cor }: { cor: string }): JSX.Element => (
  <svg viewBox="0 0 24 20" aria-hidden="true"><path d="M1 3c0 9 5 8 5 15h12c0-7 5-6 5-15Z" fill={cor} /><ellipse cx="12" cy="3.4" rx="10" ry="2.6" fill="#1a1a2a" /></svg>
)
const Portao = (): JSX.Element => <svg viewBox="0 0 24 20" aria-hidden="true"><rect x="1" y="4" width="22" height="12" rx="1.5" fill="#d9a036" /><rect x="3" y="10" width="18" height="6" fill="#a3202a" /></svg>

const tres = (numeroDela: number): string => String(numeroDela).repeat(3)
/** Os três números como aparecem na tela da máquina. */
const Numeros = ({ mostra }: { mostra: string }): JSX.Element => <span className="pk-numeros" data-sorte={mostra === tres(NUMERO_DA_SORTE) || undefined}>{[...mostra].map((n, i) => <b key={i}>{n}</b>)}</span>

function agora({ festa, girando, reservas }: VistaDaCena): { titulo: string; resto: string } {
  if (festa !== null) return { titulo: 'Hora da festa!', resto: festa.aberturas === 1 ? 'última abertura' : `abertura ${festa.de - festa.aberturas + 1} de ${festa.de}` }
  const esperam = reservas === 0 ? '' : `${reservas} na espera`
  return girando ? { titulo: 'Os números giram', resto: esperam } : { titulo: 'Mire na boca do meio', resto: esperam }
}

export function PremiosDoPachinko({ vista, aposta, premio }: { vista: VistaDaCena; aposta: number; premio?: string }): JSX.Element {
  const { regras, festa } = vista
  const { titulo, resto } = agora(vista)
  const [grande, curta] = [aberturasDaFesta('grande', regras.aberturas), aberturasDaFesta('curta', regras.aberturas)]
  return (
    <section className="cas-premios pk-lado" aria-label="A máquina e os prêmios">
      <div className="cas-rodada pk-agora" data-festa={festa !== null || undefined}>
        <strong>{titulo}</strong>
        <span>{resto}</span>
        <div className="cas-barra"><i style={{ transform: `scaleX(${festa === null ? 0 : festa.entraram / BOLAS_POR_ABERTURA})` }} /></div>
        <p>{festa === null ? 'Cada bola na boca do meio gira os três números.' : `${festa.entraram} de ${BOLAS_POR_ABERTURA} bolas no portão. Já rendeu ${fichas(Math.floor(festa.ganhou / BOLAS_POR_APOSTA))}.`}</p>
      </div>
      <table>
        <thead><tr><th scope="col">Onde a bola cai</th><th scope="col">Paga</th></tr></thead>
        <tbody>
          <tr><th scope="row"><Boca cor="#e0525a" /> Boca do meio</th><td>{bolas(regras.meio)}</td></tr>
          <tr><th scope="row"><Boca cor="#e87aa9" /> Bocas dos lados</th><td>{bolas(regras.lados)}</td></tr>
          <tr data-aqui={festa?.aberto === true || undefined}><th scope="row"><Portao /> Portão, na festa</th><td>{bolas(regras.portao)}</td></tr>
        </tbody>
      </table>
      <ul className="pk-festas">
        <li><Numeros mostra={tres(NUMERO_DA_SORTE)} /><p>A festa grande: o portão abre {vezes(grande)}{premio !== undefined && <>, e você leva <b>{premio}</b></>}.</p></li>
        <li><Numeros mostra={tres(TRINCA_DO_EXEMPLO)} /><p>Outros três iguais: o portão abre {vezes(curta)}.</p></li>
      </ul>
      <p className="pk-nota">O portão fecha com {BOLAS_POR_ABERTURA} bolas ou em {ABERTO / PASSOS_POR_SEGUNDO} segundos. Uma aposta de {fichas(aposta)} são {BOLAS_POR_APOSTA} bolas.</p>
    </section>
  )
}
