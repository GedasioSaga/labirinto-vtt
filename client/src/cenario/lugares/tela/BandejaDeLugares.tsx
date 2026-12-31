import { useId, useState } from 'react'
import { andarPelosRadios, classes } from '../../../lib/primitivosDaTela'
import { LUGARES, infoDoLugar, type IdDoLugar } from '../dados'
import { MiniDoLugar } from './MiniDoLugar'
import './escolhas.css'

/** O que está escolhido na bandeja: uma das catorze, a moldura que o programa já tinha, ou nada. */
export type EscolhaNaBandeja = IdDoLugar | 'nenhuma' | 'antes'

export interface BandejaDeLugaresProps {
  valor: EscolhaNaBandeja
  /** A que combina com este pino. */
  combina: IdDoLugar
  imagem: string | null
  cor?: string
  aoEscolher: (escolha: EscolhaNaBandeja) => void
  /** A moldura só anima imagem, e só no pino "!". Ausente = nem aparece. */
  moldura?: 'pode' | 'sem imagem'
  /** No cartão do pino: três por linha, sem o tipo escrito, numa janela que rola. */
  compacta?: boolean
}

const FRASE = {
  nenhuma: { nome: 'Nenhuma', frase: 'O pino abre direto no cartão.' },
  antes: { nome: 'A moldura de antes', frase: 'A imagem entra numa moldura e a câmera passeia por ela. É a animação que o programa já tinha.' },
} as const

/** A BANDEJA: cada animação com a imagem deste pino. Escolher a que combina é deixar no automático: ela acompanha o pino se ele mudar. */
export function BandejaDeLugares({ valor, combina, imagem, cor, aoEscolher, moldura, compacta = false }: BandejaDeLugaresProps) {
  const fraseId = useId()
  const [olhando, setOlhando] = useState<EscolhaNaBandeja | null>(null)
  const naFrase = olhando ?? valor
  const { nome, frase } = naFrase === 'nenhuma' || naFrase === 'antes' ? FRASE[naFrase] : infoDoLugar(naFrase)
  const semImagem = moldura === 'sem imagem'
  // Item desligado não recebe foco: sem isto o Tab pularia a bandeja inteira.
  const focavel = valor === 'antes' && semImagem ? 'nenhuma' : valor
  const item = (id: EscolhaNaBandeja) => ({
    type: 'button' as const,
    role: 'radio',
    'data-valor': id,
    'aria-checked': valor === id,
    'aria-describedby': fraseId,
    tabIndex: id === focavel ? 0 : -1,
    onClick: () => aoEscolher(id),
    onPointerEnter: () => setOlhando(id),
    onPointerLeave: () => setOlhando(null),
    onFocus: () => setOlhando(id),
    onBlur: () => setOlhando(null),
  })
  return (
    <div className={classes('lb-bandeja-lugares', compacta && 'lb-bandeja-lugares--compacta')}>
      <div className="lb-bandeja-lugares__couro" role="radiogroup" aria-label="Animação do lugar" onKeyDown={andarPelosRadios}>
        <button {...item('nenhuma')} className="lb-item-lugar">
          <span className="lb-mini-lugar lb-mini-lugar--vazia" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8" />
              <path d="m6.500 6.500 11 11" />
            </svg>
          </span>
          <span className="lb-item-lugar__nome">Nenhuma</span>
          <span className="lb-item-lugar__tipo">Só o cartão</span>
        </button>
        {LUGARES.map(({ id, nome: chama, tipo }) => (
          <button key={id} {...item(id)} className="lb-item-lugar" data-combina={id === combina || undefined}>
            <MiniDoLugar id={id} imagem={imagem} cor={id === valor ? cor : undefined} />
            <span className="lb-item-lugar__nome">{chama}</span>
            <span className="lb-item-lugar__tipo">{tipo}</span>
            {id === combina && <span className="lb-item-lugar__selo">Combina</span>}
          </button>
        ))}
        {moldura !== undefined && (
          <button {...item('antes')} className="lb-item-lugar" disabled={semImagem}>
            <span className="lb-mini-lugar lb-mini-lugar--moldura" aria-hidden="true">
              {imagem !== null && <img src={imagem} alt="" />}
            </span>
            <span className="lb-item-lugar__nome">A moldura de antes</span>
            <span className="lb-item-lugar__tipo">{semImagem ? 'Precisa de imagem' : 'Panorâmica e estilos'}</span>
          </button>
        )}
      </div>
      <p id={fraseId} className="lb-bandeja-lugares__frase">
        <strong>{nome}</strong> {frase}
        {naFrase === combina && ' Combina com este pino.'}
      </p>
    </div>
  )
}
