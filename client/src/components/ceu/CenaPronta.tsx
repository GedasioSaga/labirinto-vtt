import { useState } from 'react'
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { contarEGravar, levarAoFim } from '../../stores/mapa/levasNaTela'
import { useMapStore } from '../../stores/mapStore'
import './ceu.css'

const HORAS: readonly { readonly hora: HoraDaCena; readonly nome: string }[] = [{ hora: 'dia', nome: 'De dia' }, { hora: 'noite', nome: 'De noite' }]

interface CenaProntaProps {
  readonly id: string
  readonly nome: string
  /** "Bairro pronto"; ausente = "Base pronta". */
  readonly masculino?: true
  /** O que ela traz, numa frase. */
  readonly traz: string
  /** O recado quando algum cadeado a segura. */
  readonly presa: string
  /** Põe a cena e devolve os avisos; `null` = um cadeado segurou. */
  readonly onPor: (hora: HoraDaCena) => readonly string[] | null
  /** A conta da cena pesada, feita no quadro de antes. */
  readonly antesDePor?: (hora: HoraDaCena) => void
}

/** Uma cena pronta: dois botões, um por hora. Entra por cima da cena, e um Ctrl+Z tira tudo. */
function CenaPronta({ id, nome, masculino, traz, presa, onPor, antesDePor }: CenaProntaProps) {
  const comoFica = `${nome} ${masculino === true ? 'pronto' : 'pronta'}`
  const [recado, setRecado] = useState('')
  const por = (hora: HoraDaCena): void => {
    const avisos = onPor(hora)
    setRecado(avisos === null ? presa : [`${comoFica}.`, ...avisos].join(' '))
  }
  return (
    <div className="lb-field">
      <span className="lb-label" id={id}>{comoFica}</span>
      <div className="ceu-exemplo" role="group" aria-labelledby={id}>
        {HORAS.map(({ hora, nome: daHora }) => (
          <button key={hora} type="button" className="lb-btn lb-btn--block" onClick={() => (antesDePor === undefined ? por(hora) : void contarEGravar(() => antesDePor(hora), () => por(hora)))}>
            {daHora}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">{traz} Entra por cima do que já existe, e Ctrl+Z tira tudo.</p>
      <p className="lb-field__hint" role="status">{recado}</p>
    </div>
  )
}

/** As cenas prontas da ferramenta Chão: a base no céu, a base de transmissão, a quadra dieselpunk e o bairro do gerador (30 e 31/12/2026). */
export function CenasProntas() {
  const porBaseNoCeu = useMapStore((s) => s.porBaseNoCeu)
  const porBaseDeTransmissao = useMapStore((s) => s.porBaseDeTransmissao)
  const porQuadraDieselpunk = useMapStore((s) => s.porQuadraDieselpunk)
  const porBairroDoGerador = useMapStore((s) => s.porBairroDoGerador)
  const adiantarBairroDoGerador = useMapStore((s) => s.adiantarBairroDoGerador)
  function porAQuadra(hora: HoraDaCena): readonly string[] | null {
    const avisos = porQuadraDieselpunk(hora, true)
    void levarAoFim()
    return avisos
  }
  return (
    <>
      <CenaPronta id="lb-ceu-cena" nome="Base no céu" traz="Plataformas, pontes, prédios e cascatas." presa="O terreno está preso pelo cadeado." onPor={porBaseNoCeu} />
      <CenaPronta id="lb-transmissao-cena" nome="Base de transmissão" traz="Uma base murada à beira do mar, com torre-farol, antenas e sala de rádio." presa="Uma das camadas que ela usa está presa pelo cadeado." onPor={porBaseDeTransmissao} />
      <CenaPronta id="lb-dieselpunk-cena" nome="Quadra dieselpunk" traz="Uma fábrica e um arranha-céu onde se entra, a avenida, o trem que cruza e o pátio das chaminés." presa="Uma das camadas que ela usa está presa pelo cadeado." onPor={porAQuadra} />
      <CenaPronta id="lb-frostpunk-cena" nome="Bairro do gerador" masculino traz="O gerador numa cratera de neve com as casas em volta, as caldeiras, a estufa, os silos e a muralha com o portão." presa="Uma das camadas que ele usa está presa pelo cadeado." onPor={(hora) => porBairroDoGerador(hora, true)} antesDePor={adiantarBairroDoGerador} />
    </>
  )
}
