/**
 * O CARTÃO DE PAPEL do pino novo na tela da jogadora: a imagem em destaque, o texto (inteiro ou por partes) e, no pé, a nota que só ela lê, o
 * resolvido, o chamar o grupo e o diário. Os botões de hoje (passar, pegar, comprar, jogar) seguem no meio, no `PlayerPinCard`.
 */
import { useEffect, useRef, useState } from 'react'
import { MiniDoPino, Traco, caraDe } from '../../components/pinos/pecas'
import type { JeitoDeMostrar } from '../../net/protocoloDosPinos'
import { partesDoTexto } from '../../regras/pinos/frases'
import { NOTA_DO_PINO_MAX } from '../../regras/pinos/limites'
import type { Pin } from '../../types/map'
import { useDoPinoNovo } from './doPinoNovo'
import './carta.css'

export interface AcoesDoPinoNovo {
  jeito: JeitoDeMostrar
  anotar: (nota: string) => void
  resolver: (resolvido: boolean) => void
  chamar: () => void
  guardar: () => void
}
type PinoNoPapel = Pick<Pin, 'id' | 'description' | 'image' | 'nome' | 'cor' | 'estilo' | 'naMesa' | 'falasVisiveis'>
/** Um pedaço do que se lê: a fala do "?" leva a etiqueta e quem disse. */
interface Parte {
  texto: string
  quem?: string
}
const partesDo = ({ description, falasVisiveis }: PinoNoPapel): Parte[] =>
  falasVisiveis === undefined ? partesDoTexto(description).map((texto) => ({ texto })) : falasVisiveis.map(({ etiqueta, quem, texto }) => ({ texto, quem: quem === undefined ? etiqueta : `${etiqueta}, ${quem}` }))

/** A cabeça e o texto. `foto` já passou pela conferência do `PlayerPinCard`: só data URL. */
export function CorpoDoPapel({ pin, foto, longe, jeito }: { pin: PinoNoPapel; foto: string | null; longe: boolean; jeito: JeitoDeMostrar }) {
  const [parte, setParte] = useState(0)
  const [inteira, setInteira] = useState(jeito === 'foto')
  const cara = caraDe({ estilo: pin.estilo, cor: pin.cor, image: null })
  const trancado = pin.naMesa?.trancado === true
  const partes = partesDo(pin)
  const porPartes = jeito === 'partes' && partes.length > 1
  const mostra = porPartes ? partes.slice(0, parte + 1) : partes
  return (
    <>
      {foto !== null && !trancado && (
        <button type="button" className="pn-carta__foto" aria-label="Ver a imagem inteira" onClick={() => setInteira(true)}>
          <img src={foto} alt="Imagem deixada pelo mestre neste ponto" />
        </button>
      )}
      <div className="pn-carta__topo">
        {cara !== null && <MiniDoPino {...cara} lado={52} margem={1} />}
        <h2>{pin.nome ?? (trancado ? 'Trancado' : '')}</h2>
      </div>
      {longe ? (
        <p className="pn-carta__texto">Chegue mais perto para ler.</p>
      ) : trancado ? (
        <p className="pn-carta__texto">Está trancado. Qual é o segredo?</p>
      ) : (
        mostra.map(({ texto, quem }, i) => (
          <p key={i} className="pn-carta__texto" data-chega={porPartes && i === parte && parte > 0 ? '' : undefined}>
            {quem !== undefined && <span className="pn-carta__quem">{quem}</span>}
            {texto}
          </p>
        ))
      )}
      {porPartes && parte < partes.length - 1 && (
        <button type="button" className="pn-bt-lacre pn-carta__segue" onClick={() => setParte(parte + 1)}>
          Continuar
          <span className="pn-carta__pontos">{`${parte + 1} de ${partes.length}`}</span>
        </button>
      )}
      {inteira && foto !== null && (
        <button type="button" className="pn-inteira" aria-label="Fechar a imagem inteira" autoFocus onClick={() => setInteira(false)}>
          <img src={foto} alt="Imagem deixada pelo mestre neste ponto" />
        </button>
      )}
    </>
  )
}

/** O pé só existe no que ela já leu: anotar num pino fechado contaria que ele guarda algo. */
export function PeDoPapel({ pin, acoes }: { pin: PinoNoPapel; acoes: AcoesDoPinoNovo }) {
  const guardada = pin.naMesa?.nota ?? ''
  const [nota, setNota] = useState(guardada)
  const mandada = useRef(guardada)
  useEffect(() => {
    // Chegou a que ela mandou: o que ela escreveu depois disso fica.
    const antes = mandada.current
    mandada.current = guardada
    setNota((agora) => (agora.trim() === antes ? guardada : agora))
  }, [guardada])
  const resolvido = pin.naMesa?.resolvido === true
  const guardar = (): void => {
    const limpa = nota.trim()
    if (limpa === mandada.current) return
    mandada.current = limpa
    acoes.anotar(limpa)
  }
  // Fechar com Esc ou tocando fora tira o campo da tela sem o "blur": a nota vai na saída.
  const naSaida = useRef(guardar)
  naSaida.current = guardar
  useEffect(() => () => naSaida.current(), [])
  if (pin.naMesa === undefined || pin.naMesa.estado === 'novo' || pin.naMesa.trancado === true) return null
  return (
    <>
      <label className="pn-carta__nota">
        <span>Sua nota, só você lê</span>
        <textarea rows={1} maxLength={NOTA_DO_PINO_MAX} placeholder="Escreva uma lembrança" value={nota} onChange={(e) => setNota(e.target.value)} onBlur={guardar} onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()} />
      </label>
      <div className="pn-carta__pe">
        <button type="button" className="pn-carta__bt" aria-pressed={resolvido} onClick={() => acoes.resolver(!resolvido)}>
          <Traco nome="certo" />
          {resolvido ? 'Resolvido' : 'Marcar como resolvido'}
        </button>
        <button type="button" className="pn-carta__bt" onClick={acoes.chamar}>
          <Traco nome="chama" />
          Chamar o grupo
        </button>
        <button type="button" className="pn-carta__bt" onClick={acoes.guardar}>
          <Traco nome="livro" />
          Guardar no diário
        </button>
      </div>
      {resolvido && (
        <span className="pn-carimbo" aria-hidden="true">
          Resolvido
        </span>
      )}
    </>
  )
}

const AVISO_MS = 3600

export function AvisoDoPino() {
  const aviso = useDoPinoNovo((s) => s.aviso)
  useEffect(() => {
    if (aviso === null) return
    const some = setTimeout(() => useDoPinoNovo.setState({ aviso: null }), AVISO_MS)
    return () => clearTimeout(some)
  }, [aviso])
  if (aviso === null) return null
  return (
    <p key={aviso.vez} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
      {aviso.texto}
    </p>
  )
}
