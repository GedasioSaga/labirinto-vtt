import { useState, type CSSProperties, type ReactElement } from 'react'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { minimoDeEmpurroes, problemaDaSalaAMao } from '../../../puzzles/estatuas/estatuas'
import { ESTATUAS_MAX, type EstatuasDoPuzzle, type SalaAMaoDasEstatuas } from '../../../puzzles/tipos'

/**
 * A SALA DAS ESTÁTUAS MONTADA À MÃO (29/11, 4ª leva): a grade de pintar da
 * ficha, como a do labirinto da bolinha. Cada casa é um botão que pinta com o
 * pincel escolhido: estátua (onde ela começa), marca, pilar ou apagar. Pôr de
 * novo o que já está ali tira; o pilar tira a estátua e a marca da casa. São de
 * 1 a 3 estátuas e o mesmo número de marcas. Embaixo, o que a busca em largura
 * diz: o mínimo de movimentos, ou por que a sala não vale (então o jogador
 * começa pela sorteada).
 */

type Pincel = 'estatua' | 'marca' | 'pilar' | 'apagar'

const OPCOES_DO_PINCEL: readonly { valor: Pincel; rotulo: string }[] = [
  { valor: 'estatua', rotulo: 'Estátua' },
  { valor: 'marca', rotulo: 'Marca' },
  { valor: 'pilar', rotulo: 'Pilar' },
  { valor: 'apagar', rotulo: 'Apagar' },
]

function sem(casas: readonly number[], casa: number): number[] {
  return casas.filter((c) => c !== casa)
}

function com(casas: readonly number[], casa: number): number[] {
  return [...sem(casas, casa), casa].sort((a, b) => a - b)
}

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** O que a casa tem, para o leitor de tela. */
function nomeDaCasa(mao: SalaAMaoDasEstatuas, casa: number): string {
  if (mao.pilares.includes(casa)) return 'pilar'
  const estatua = mao.comeco.includes(casa)
  const marca = mao.marcas.includes(casa)
  return estatua && marca ? 'estátua sobre a marca' : estatua ? 'estátua' : marca ? 'marca' : 'vazia'
}

/** A nota embaixo da grade: o mínimo, ou por que a sala não vale. */
function notaDaSala(estatuas: EstatuasDoPuzzle, mao: SalaAMaoDasEstatuas): { texto: string; perigo: boolean } {
  const problema = problemaDaSalaAMao(estatuas)
  if (problema === 'contagem') {
    return { texto: `Ponha o mesmo número de estátuas e de marcas, de 1 a 3 (agora: ${plural(mao.comeco.length, 'estátua', 'estátuas')} e ${plural(mao.marcas.length, 'marca', 'marcas')}). Até lá, o jogador começa pela sala sorteada.`, perigo: true }
  }
  if (problema === 'resolvida') return { texto: 'Toda marca já tem estátua: a sala começaria resolvida, e o jogador começa pela sorteada. Tire uma estátua da marca.', perigo: true }
  if (problema === 'sem_solucao') {
    return {
      texto: estatuas.puxar
        ? 'Nem empurrando nem puxando as estátuas chegam às marcas: esta sala não tem solução, e o jogador começa pela sorteada. Mude uma casa.'
        : 'Só empurrando, as estátuas não chegam às marcas: esta sala não tem solução, e o jogador começa pela sorteada. Mude uma casa ou ligue o puxar.',
      perigo: true,
    }
  }
  const minimo = minimoDeEmpurroes(mao.comeco, { lado: estatuas.lado, pilares: mao.pilares, marcas: mao.marcas }, estatuas.puxar) ?? 0
  return { texto: `Resolve em ${plural(minimo, 'movimento', 'movimentos')}, no mínimo. ${mao.pilares.length === 0 ? 'Sem pilares' : plural(mao.pilares.length, 'pilar', 'pilares')} nesta sala.`, perigo: false }
}

export function GradeDaSala({ estatuas, mao, trocar }: { estatuas: EstatuasDoPuzzle; mao: SalaAMaoDasEstatuas; trocar: (mudanca: Partial<EstatuasDoPuzzle>) => void }) {
  const [pincel, setPincel] = useState<Pincel>('estatua')
  const [cheia, setCheia] = useState(false)
  const { lado } = estatuas

  const tocarNaCasa = (casa: number) => {
    setCheia(false)
    if (pincel === 'apagar') {
      trocar({ mao: { pilares: sem(mao.pilares, casa), marcas: sem(mao.marcas, casa), comeco: sem(mao.comeco, casa) } })
      return
    }
    if (pincel === 'pilar') {
      trocar({ mao: mao.pilares.includes(casa) ? { ...mao, pilares: sem(mao.pilares, casa) } : { pilares: com(mao.pilares, casa), marcas: sem(mao.marcas, casa), comeco: sem(mao.comeco, casa) } })
      return
    }
    const lista = pincel === 'estatua' ? mao.comeco : mao.marcas
    let nova: number[]
    if (lista.includes(casa)) nova = sem(lista, casa)
    else if (lista.length >= ESTATUAS_MAX) {
      setCheia(true)
      return
    } else nova = com(lista, casa)
    const pilares = sem(mao.pilares, casa)
    trocar({ mao: pincel === 'estatua' ? { ...mao, pilares, comeco: nova } : { ...mao, pilares, marcas: nova } })
  }

  const casas: ReactElement[] = []
  for (let casa = 0; casa < lado * lado; casa++) {
    const coluna = (casa % lado) + 1
    const linha = Math.floor(casa / lado) + 1
    casas.push(
      <button
        key={casa}
        type="button"
        className="pze-es__casa"
        data-estatua={mao.comeco.includes(casa) || undefined}
        data-marca={mao.marcas.includes(casa) || undefined}
        data-pilar={mao.pilares.includes(casa) || undefined}
        aria-label={`Casa ${coluna}, ${linha}: ${nomeDaCasa(mao, casa)}`}
        onClick={() => tocarNaCasa(casa)}
      />,
    )
  }
  const nota = notaDaSala(estatuas, mao)

  return (
    <div className="gr-campo">
      <CampoSeg rotulo="Pincel das casas" opcoes={OPCOES_DO_PINCEL} valor={pincel} onChange={setPincel} />
      <span className="gr-campo__rot">Clique nas casas para pintar com o pincel: a estátua marca onde ela começa. Pintar de novo o que já está na casa tira.</span>
      <div className="pze-es" data-material={estatuas.material} style={{ '--pze-es-lado': lado } as CSSProperties} role="group" aria-label={`A sala das estátuas, ${lado} por ${lado}`}>
        {casas}
      </div>
      {cheia && (
        <p className="pze-nota pze-nota--perigo" role="status">
          No máximo {ESTATUAS_MAX} estátuas e {ESTATUAS_MAX} marcas: tire uma antes de pôr outra.
        </p>
      )}
      <p className={nota.perigo ? 'pze-nota pze-nota--perigo' : 'pze-nota'} role="status">
        {nota.texto}
      </p>
    </div>
  )
}
