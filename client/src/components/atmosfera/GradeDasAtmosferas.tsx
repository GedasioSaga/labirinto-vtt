import { useEffect, useId, useRef } from 'react'
import { vetorDoVento, ventoDoMapa } from '../../lib/ambiente'
import { fracoesDaCor } from '../../lib/corDoAmbiente'
import { movimentoReduzido } from '../../lib/movimento'
import { IDS_DAS_ATMOSFERAS, numerosNaTela, RECEITAS } from '../../regras/atmosfera/receitas'
import type { AtmosferaSalva, EscolhaDaAtmosfera, IdDaAtmosfera, NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { andarPelosRadios } from '../grimorio/comum'
import { criarMiniaturas, type CelulaDaMiniatura, type MiniaturasDaAtmosfera } from './miniaturas'

const T = { grade: 'Atmosfera', minhas: 'As minhas' } as const

/** O chão da miniatura, de dia: a base da cor do cartão sem desenho. */
const CHAO = '#93906f'
/** A cor do cartão enquanto não há desenho: o chão com a luz da atmosfera. Nunca branca, nem na Limpo, cuja luz é branca. */
function corDoCartao({ corDaLuz, luz }: NumerosDaAtmosfera): string {
  const daLuz = fracoesDaCor(corDaLuz)
  return `rgb(${fracoesDaCor(CHAO).map((v, i) => Math.round(v * (1 - luz + luz * daLuz[i]) * 255)).join(', ')})`
}

interface OpcaoDaGrade {
  readonly chave: string
  readonly nome: string
  readonly frase: string
  readonly escolha: EscolhaDaAtmosfera
  readonly escolhida: boolean
  readonly aoEscolher: () => void
}

interface GradeDasAtmosferasProps {
  /** A pronta que aparece marcada; `null` = nenhuma. */
  readonly pronta: IdDaAtmosfera | null
  /** O id da guardada que está em uso, se é uma. */
  readonly salvaEmUso: string | null
  readonly salvas: readonly AtmosferaSalva[]
  readonly onEscolher: (pronta: IdDaAtmosfera) => void
  readonly onEscolherSalva: (salva: AtmosferaSalva) => void
}

/** As doze prontas e as que o mestre guardou, cada uma com a miniatura viva dela. Um clique põe na cena. */
export function GradeDasAtmosferas({ pronta, salvaEmUso, salvas, onEscolher, onEscolherSalva }: GradeDasAtmosferasProps) {
  const caixa = useRef<HTMLDivElement | null>(null)
  const vivas = useRef<MiniaturasDaAtmosfera | null>(null)
  const minhasId = useId()
  const prontas = IDS_DAS_ATMOSFERAS.map((id): OpcaoDaGrade => ({
    chave: id, nome: RECEITAS[id].nome, frase: RECEITAS[id].frase, escolha: { pronta: id }, escolhida: salvaEmUso === null && id === pronta, aoEscolher: () => onEscolher(id),
  }))
  const minhas = salvas.map((salva): OpcaoDaGrade => ({
    chave: salva.id, nome: salva.nome, frase: `Feita de ${RECEITAS[salva.escolha.pronta].nome}`, escolha: salva.escolha, escolhida: salva.id === salvaEmUso, aoEscolher: () => onEscolherSalva(salva),
  }))
  const temEscolhida = [...prontas, ...minhas].some((o) => o.escolhida)

  useEffect(() => {
    if (caixa.current === null) return
    vivas.current = criarMiniaturas(caixa.current, movimentoReduzido)
    return () => {
      vivas.current?.destruir()
      vivas.current = null
    }
  }, [])

  useEffect(() => {
    const alvo = caixa.current
    if (alvo === null) return
    const escolhas = new Map([...IDS_DAS_ATMOSFERAS.map((id) => [id, { pronta: id }] as const), ...salvas.map((s) => [s.id, s.escolha] as const)].map(([chave, escolha]): [string, EscolhaDaAtmosfera] => [chave, escolha]))
    const celulas = [...alvo.querySelectorAll<HTMLElement>('[data-figura]')].flatMap((figura): CelulaDaMiniatura[] => {
      const escolha = escolhas.get(figura.dataset.figura ?? '')
      return escolha === undefined ? [] : [{ figura, n: numerosNaTela(escolha), vento: vetorDoVento(RECEITAS[escolha.pronta].vento ?? ventoDoMapa({})) }]
    })
    vivas.current?.definir(celulas)
  }, [salvas])

  const opcao = ({ chave, nome, frase, escolha, escolhida, aoEscolher }: OpcaoDaGrade, indice: number) => (
    <button
      key={chave} type="button" role="radio" className="lb-atm__opcao" aria-checked={escolhida} title={frase} data-atmosfera-pronta={chave}
      tabIndex={escolhida || (!temEscolhida && indice === 0) ? 0 : -1} onClick={aoEscolher}
    >
      <span className="lb-atm__figura" data-figura={chave} style={{ backgroundColor: corDoCartao(numerosNaTela(escolha)) }} />
      <span className="lb-atm__nome">{nome}</span>
    </button>
  )
  return (
    <div ref={caixa} role="radiogroup" aria-label={T.grade} className="lb-atm__galeria" onKeyDown={andarPelosRadios}>
      <div className="lb-atm__grade">{prontas.map(opcao)}</div>
      {minhas.length > 0 && (
        <>
          <h4 className="lb-atm__divisa" id={minhasId}>{T.minhas}</h4>
          <div className="lb-atm__grade" role="group" aria-labelledby={minhasId}>{minhas.map((o) => opcao(o, 1))}</div>
        </>
      )}
    </div>
  )
}
