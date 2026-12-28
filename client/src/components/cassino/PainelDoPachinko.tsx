import type { JSX } from 'react'
import type { MinigameCassino } from '../../minigames/cassino/tipos'
import { GIROS_DA_NOITE } from '../../regras/cassino/noites'
import { BOLAS_POR_APOSTA } from '../../regras/cassino/pachinko/maquina'
import { MAOS, type Mao, type MedidaDasNoites } from '../../regras/cassino/pachinko/noites'
import { vaoDaBoca } from '../../regras/cassino/pachinko/mesa'
import { AJUSTES, AJUSTES_DO_PACHINKO, ehEfeito, escolhasDoPachinko, mexeuNoJogo, opcoesDasEscolhas, type AjusteDoPachinko, type EscolhasDoPachinko } from '../../regras/cassino/pachinko/opcoes'
import { NumeroComPassos } from '../aoAcionar/LinhaDoEfeito'
import { Botao } from '../grimorio/Botao'
import { GrupoAvancado } from '../grimorio/Nota'
import { Deslizante } from '../livro/BrilhoESomDoObjetoFicha'
import { useContaDoPachinko } from './useContaDoPachinko'
import './painelDoKeno.css'
import './painelDoPachinko.css'

/**
 * O PACHINKO no painel do mestre (`PainelDoCassino`): quanto a casa leva com cada mão, os números da máquina e os efeitos dela. Só o
 * mestre vê as contas, e elas se refazem com o número que ele acabou de mexer.
 */

interface MudaOPachinko {
  minigame: MinigameCassino
  onChange(minigame: MinigameCassino): void
}

const NOME_DA_MAO: Readonly<Record<Mao, string>> = { boa: 'Boa', media: 'Média', ruim: 'Ruim' }
const MEDIA = MAOS.indexOf('media')
const DO_JOGO = AJUSTES.filter((qual) => !ehEfeito(qual))
const DOS_EFEITOS = AJUSTES.filter(ehEfeito)

const numero = (n: number): string => n.toLocaleString('pt-BR')
const bolas = (n: number): string => `${numero(n)} ${n === 1 ? 'bola' : 'bolas'}`
const porCento = (n: number): string => `${n}%`
const emMm = (n: number): string => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mm`
/** Quanto cada − e + anda, e como o número se lê. */
const JEITO: Readonly<Partial<Record<AjusteDoPachinko, { passo: number; mostra: (n: number) => string }>>> = {
  ritmo: { passo: 5, mostra: (n) => `${(n / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} s` },
  peso: { passo: 5, mostra: porCento },
  quique: { passo: 5, mostra: porCento },
  folga: { passo: 1, mostra: (n) => emMm(vaoDaBoca(n)) },
  aberturas: { passo: 1, mostra: (n) => (n === 1 ? '1 vez' : `${n} vezes`) },
}
const EM_BOLAS = { passo: 1, mostra: bolas }

const comEscolhas = ({ pachinko: _antes, ...resto }: MinigameCassino, escolhas: EscolhasDoPachinko): MinigameCassino => {
  const pachinko = opcoesDasEscolhas(escolhas)
  return pachinko === undefined ? resto : { ...resto, pachinko }
}

function oQueACasaLeva({ devolve }: MedidaDasNoites): string {
  const fica = Math.round(100 - devolve)
  return fica > 0 ? `a casa fica com ${fica}` : fica === 0 ? 'a casa não fica com nada' : `a casa perde ${-fica}`
}

/** `fichas` = com quanto a pessoa chega. */
export function CasaDoPachinko({ minigame, onChange, fichas }: MudaOPachinko & { fichas: number }): JSX.Element {
  const { apostaMinima, pachinko } = minigame
  const medidas = useContaDoPachinko(minigame, fichas)
  const noite = `Uma noite são ${GIROS_DA_NOITE} apostas de ${numero(apostaMinima)} (${bolas(GIROS_DA_NOITE * BOLAS_POR_APOSTA)}), chegando com ${numero(fichas)} fichas.`
  const escolhas = escolhasDoPachinko(pachinko)
  return (
    <>
      <span className="lb-label" role="status">
        {medidas === null ? 'Só você vê: jogando noites de mentira com estes números. Leva alguns segundos.' : <>Só você vê: de cada 100 fichas apostadas, {oQueACasaLeva(medidas[MEDIA])}. A festa grande sai em cerca de 1 a cada {numero(Math.round(medidas[MEDIA].umEm))} bolas na boca do meio.</>}
      </span>
      {medidas !== null && (
        <>
          <span className="lb-label">{noite} A mão de quem joga conta:</span>
          <table className="pk-contas">
            <thead><tr><th scope="col">Mão</th><th scope="col">Bolas no meio</th><th scope="col">Noites no lucro</th></tr></thead>
            <tbody>
              {medidas.map(({ meio, lucro }, i) => <tr key={MAOS[i]}><th scope="row">{NOME_DA_MAO[MAOS[i]]}</th><td>{Math.round(meio)} de 100</td><td>{Math.round(lucro)} de 100</td></tr>)}
            </tbody>
          </table>
        </>
      )}
      <GrupoAvancado rotulo="Ajuste fino">
        {DO_JOGO.map((qual) => {
          const { nome, explica } = AJUSTES_DO_PACHINKO[qual]
          const { passo, mostra } = JEITO[qual] ?? EM_BOLAS
          return (
            <div key={qual} className="pp-ajuste">
              <span className="lb-label" aria-hidden="true">{nome}</span>
              <NumeroComPassos rotulo={nome} valor={escolhas[qual]} faixa={AJUSTES_DO_PACHINKO[qual]} passo={passo} mostrar={mostra} onChange={(valor) => onChange(comEscolhas(minigame, { ...escolhas, [qual]: valor }))} />
              {explica !== '' && <small>{explica}</small>}
            </div>
          )
        })}
        <span className="lb-label">Quem já está jogando pega o número novo quando a mesa dela esvazia.</span>
        {mexeuNoJogo(pachinko) && (
          <Botao onClick={() => onChange(comEscolhas(minigame, { ...escolhasDoPachinko(), ...Object.fromEntries(DOS_EFEITOS.map((qual) => [qual, escolhas[qual]])) }))}>Voltar aos números de fábrica</Botao>
        )}
      </GrupoAvancado>
    </>
  )
}

/** Cada efeito da mesa, com a força dele: zero desliga só aquele. */
export function EfeitosDoPachinko({ minigame, onChange }: MudaOPachinko): JSX.Element {
  const escolhas = escolhasDoPachinko(minigame.pachinko)
  return (
    <GrupoAvancado rotulo="As bolas e os números">
      {DOS_EFEITOS.map((qual) => (
        <Deslizante key={qual} rotulo={AJUSTES_DO_PACHINKO[qual].nome} valor={escolhas[qual]} mostra={escolhas[qual] === 0 ? 'Desligado' : porCento(escolhas[qual])} min={0} max={100} passo={5} onChange={(valor) => onChange(comEscolhas(minigame, { ...escolhas, [qual]: valor }))} />
      ))}
    </GrupoAvancado>
  )
}
