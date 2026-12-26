import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoLiga } from './grimorio/CampoLiga'
import { CampoTexto } from './grimorio/CampoTexto'
import { FORCA_DAS_LUZES, TETO_DO_CAMPO_DO_LETREIRO, lampadasDoTipo, luminosoEmVigor, versaoAcesa } from '../lib/mobilia/luminosos'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import type { LuminosoDoObjeto, Prop } from '../types/mapa/objetos'

const POR_CENTO = 100

interface LuzesDoObjetoProps {
  prop: Prop
  /** Só o que mudou; um arrasto na força e as letras seguidas no texto são um passo do Ctrl+Z. */
  onMudar: (mudanca: LuminosoDoObjeto) => void
}

/** AS LUZES QUE ANDAM E O LETREIRO na ficha do objeto (26/12/2026, o Cassino; `lib/mobilia/luminosos.ts`). */
export function LuzesDoObjeto({ prop, onMudar }: LuzesDoObjetoProps) {
  const { texto, forca, ligado } = luminosoEmVigor(prop)
  const lampadas = lampadasDoTipo(prop.mobilia)
  const acesa = versaoAcesa(prop.mobilia, normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao))
  const daRoleta = lampadas?.corre === 'bola'
  return (
    <>
      {texto !== null && <CampoTexto rotulo="Texto do letreiro" valor={texto} maxLength={TETO_DO_CAMPO_DO_LETREIRO} onChange={(novo) => onMudar({ texto: novo })} />}
      {/* Na versão parada não há luz andando: o interruptor não mudaria nada na tela. */}
      {lampadas !== null && acesa && (
        <>
          <CampoLiga rotulo={daRoleta ? 'Bolinha correndo' : 'Luzes andando'} ligado={ligado} onChange={(liga) => onMudar({ desligado: !liga })} />
          {ligado && !daRoleta && (
            <CampoFaixa
              rotulo="Força das luzes"
              valor={Math.round(forca * POR_CENTO)}
              min={FORCA_DAS_LUZES.minima * POR_CENTO}
              max={FORCA_DAS_LUZES.maxima * POR_CENTO}
              passo={5}
              unidade="%"
              onChange={(nova) => onMudar({ forca: nova / POR_CENTO })}
            />
          )}
        </>
      )}
    </>
  )
}
