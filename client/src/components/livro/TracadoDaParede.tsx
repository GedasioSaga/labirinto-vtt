import { TECLA_DO_TRACADO, useTracadoDaParede, type EmendaDaCurva, type TracadoDaParede as Tracado } from '../../stores/tracadoDaParede'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { Nota } from '../grimorio/Nota'
import { FORMAS } from '../formaDoTraco/dicas'
import { BrushIcon, CurveIcon, EllipseIcon, LineIcon, RegularPolygonIcon, RoomIcon } from '../icons'

const JEITOS: readonly OpcaoDoSeg<Tracado>[] = [
  { valor: 'reta', rotulo: 'Reta', icone: <LineIcon size={20} />, atalho: TECLA_DO_TRACADO.reta },
  { valor: 'curva', rotulo: 'Curva', icone: <CurveIcon size={20} />, atalho: TECLA_DO_TRACADO.curva },
  { valor: 'mao', rotulo: 'À mão', icone: <BrushIcon size={20} />, atalho: TECLA_DO_TRACADO.mao },
  { valor: 'retangulo', rotulo: 'Retângulo', icone: <RoomIcon size={20} />, atalho: TECLA_DO_TRACADO.retangulo },
  { valor: 'circulo', rotulo: 'Círculo', icone: <EllipseIcon size={20} />, atalho: TECLA_DO_TRACADO.circulo },
  { valor: 'poligono', rotulo: 'Polígono', icone: <RegularPolygonIcon size={20} />, atalho: TECLA_DO_TRACADO.poligono },
]

const EMENDAS: readonly OpcaoDoSeg<EmendaDaCurva>[] = [
  { valor: 'quina', rotulo: 'Com quina' },
  { valor: 'suave', rotulo: 'Suave' },
]

/** O gesto de cada jeito. A reta é a de sempre, e a cabeça da ficha já diz como. */
const DICA: Readonly<Record<Tracado, string | null>> = {
  reta: null,
  curva: 'Arraste de ponta a ponta, solte, mova o mouse para dar a barriga e clique. Shift faz um arco de círculo, Enter deixa reta e Esc desiste.',
  mao: 'Desenhe a parede no mapa: ao soltar, o traço vira uma parede suave.',
  retangulo: FORMAS.retangulo.dica,
  circulo: FORMAS.circulo.dica,
  poligono: FORMAS.poligono.dica,
}

/** COMO A PAREDE É TRAÇADA (31/12/2026), na ficha da ferramenta Parede. */
export function TracadoDaParede() {
  const { tracado, emenda, setTracado, setEmenda } = useTracadoDaParede()
  const dica = DICA[tracado]
  return (
    <>
      <CampoSeg rotulo="Traçar" forma="grade" opcoes={JEITOS} valor={tracado} onChange={setTracado} />
      {dica !== null && <Nota>{dica}</Nota>}
      {tracado === 'curva' && <CampoSeg rotulo="Ao sair da ponta de outra parede" opcoes={EMENDAS} valor={emenda} onChange={setEmenda} />}
    </>
  )
}
