import { useId, useMemo, useState } from 'react'
import { comOutroJeito, GRUPOS_DE_RITMO } from '../../lib/ritmoDaLuz'
import type { RitmoDaLuz, TipoDeRitmoDaLuz } from '../../types/mapa/luzes'
import { AmostraDaLuz } from './AmostraDaLuz'
import './luzViva.css'

type Opcao = TipoDeRitmoDaLuz | 'parada'

/** Curtas de propósito: cabem nas três linhas ao lado da amostra, e a lista não pula quando o mouse passa por ela. */
const O_QUE_FAZ: Readonly<Record<Opcao, string>> = {
  parada: 'O brilho não muda.',
  crepita: 'Treme sem se repetir, como fogo.',
  vela: 'Chama pequena, com um tremor de vez em quando.',
  tocha: 'Chama grande ao vento: treme forte e balança.',
  brasa: 'Acende e baixa devagar, vermelha quando baixa.',
  pulsa: 'Sobe e desce sem parar.',
  respira: 'Enche e esvazia devagar, como quem dorme.',
  coracao: 'Duas batidas e uma pausa.',
  ondas: 'Anéis de luz saem do meio, como pedra na água.',
  redemoinho: 'Braços de luz girando sem parar, como um portal.',
  fantasma: 'Manchas de luz que se mexem devagar, como névoa.',
  arcoiris: 'Passa por todas as cores.',
  sirene: 'Acende e apaga em partes iguais, como alarme.',
  giratoria: 'Dois fachos dando a volta, como luz de viatura.',
  falha: 'De vez em quando cai e volta, como lâmpada velha.',
  neon: 'Firme, com um soluço às vezes, como letreiro.',
  relampago: 'Escuro e, de repente, um clarão. Às vezes dois.',
  musica: 'Bate com o som do programa. Sem som, respira.',
}

const POR_LINHA = 3
/** Quantas do fim do grupo vão de duas em duas, para nenhuma linha acabar com uma opção sozinha: 4 viram 2 e 2; 7, 3, 2 e 2. */
const deDuasEmDuas = (quantas: number): number => 2 * ((POR_LINHA - (quantas % POR_LINHA)) % POR_LINHA)

export interface EscolhaDaAnimacaoProps {
  /** Ausente = parada. */
  ritmo: RitmoDaLuz | undefined
  /** `#rrggbb`: a amostra usa a cor da luz. */
  cor: string
  disabled: boolean
  onEscolher: (tipo: TipoDeRitmoDaLuz | undefined) => void
}

/**
 * O RITMO escolhido (22/12/2026, item 12): as animações juntas pelo assunto e, em cima, a amostra da que está marcada.
 * Passar o mouse por outra (ou chegar nela pelo teclado) mostra a amostra dela antes de escolher.
 */
export function EscolhaDaAnimacao({ ritmo, cor, disabled, onEscolher }: EscolhaDaAnimacaoProps) {
  const id = useId()
  const [espiada, setEspiada] = useState<Opcao | null>(null)
  const escolhida: Opcao = ritmo?.tipo ?? 'parada'
  const mostrada = espiada ?? escolhida
  // A escolhida aparece com os ajustes dela; a espiada, como ela fica se for a escolhida.
  const naAmostra = useMemo(() => (mostrada === 'parada' ? undefined : mostrada === ritmo?.tipo ? ritmo : comOutroJeito(ritmo, mostrada)), [mostrada, ritmo])
  const opcao = (qual: Opcao, nome: string, larga = false) => (
    <button
      key={qual}
      type="button"
      role="radio"
      aria-checked={escolhida === qual}
      disabled={disabled}
      className={larga ? 'lb-seg__option lb-animacao__larga' : 'lb-seg__option'}
      onClick={() => onEscolher(qual === 'parada' ? undefined : qual)}
      onPointerEnter={(evento) => {
        if (evento.pointerType === 'mouse') setEspiada(qual)
      }}
      onPointerLeave={() => setEspiada(null)}
      onFocus={() => setEspiada(qual)}
      onBlur={() => setEspiada(null)}
    >
      {nome}
    </button>
  )
  return (
    <div className="lb-field">
      <span className="lb-label" id={`${id}-nome`}>
        Ritmo
      </span>
      <div className="lb-animacao">
        <AmostraDaLuz ritmo={naAmostra} cor={cor} />
        <p className="lb-field__hint lb-field__hint--fixa" aria-hidden="true">
          {O_QUE_FAZ[mostrada]}
        </p>
      </div>
      <p className="lb-sr-only" id={`${id}-dica`}>
        {O_QUE_FAZ[escolhida]}
      </p>
      <div className="lb-seg lb-animacao__opcoes" role="radiogroup" aria-labelledby={`${id}-nome`} aria-describedby={`${id}-dica`}>
        {opcao('parada', 'Parada')}
        {GRUPOS_DE_RITMO.map(({ nome, tipos }) => (
          <div key={nome} className="lb-animacao__grupo">
            <span className="lb-animacao__assunto">{nome}</span>
            {tipos.map(({ tipo, nome: nomeDoTipo }, i) => opcao(tipo, nomeDoTipo, i >= tipos.length - deDuasEmDuas(tipos.length)))}
          </div>
        ))}
      </div>
    </div>
  )
}
