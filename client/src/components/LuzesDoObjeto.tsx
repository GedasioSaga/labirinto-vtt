import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoLiga } from './grimorio/CampoLiga'
import { CampoTexto } from './grimorio/CampoTexto'
import { letreiroDoTipo } from '../lib/mobilia/letreiros'
import { FORCA_DAS_LUZES, lampadasDoTipo, luminosoEmVigor, tetoDoCampoDoLetreiro, versaoAcesa } from '../lib/mobilia/luminosos'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import type { LuminosoDoObjeto, Prop } from '../types/mapa/objetos'

const POR_CENTO = 100

interface LuzesDoObjetoProps {
  prop: Prop
  /** Só o que mudou; um arrasto na força e as letras seguidas no texto são um passo do Ctrl+Z. */
  onMudar: (mudanca: LuminosoDoObjeto) => void
}

/** AS LUZES E O LETREIRO na ficha do objeto (26/12/2026, o Cassino; o giroflex, as telas e a placa de rua em 28/12/2026; `lib/mobilia/luminosos.ts`). */
export function LuzesDoObjeto({ prop, onMudar }: LuzesDoObjetoProps) {
  const { texto, forca, ligado } = luminosoEmVigor(prop)
  const versao = normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)
  const lampadas = lampadasDoTipo(prop.mobilia, versao)
  const acesa = versaoAcesa(prop.mobilia, versao)
  const daRoleta = lampadas?.corre === 'bola'
  return (
    <>
      {texto !== null && <CampoTexto rotulo={letreiroDoTipo(prop.mobilia)?.rotulo ?? 'Texto do letreiro'} valor={texto} maxLength={tetoDoCampoDoLetreiro(prop.mobilia)} onChange={(novo) => onMudar({ texto: novo })} />}
      {/* Na versão parada não há luz andando: o interruptor não mudaria nada na tela. */}
      {lampadas !== null && acesa && (
        <>
          <CampoLiga rotulo={daRoleta ? 'Bolinha correndo' : (lampadas.nome ?? 'Luzes andando')} ligado={ligado} onChange={(liga) => onMudar({ desligado: !liga })} />
          {ligado && !daRoleta && (
            <CampoFaixa
              rotulo={lampadas.rotuloDaForca ?? 'Força das luzes'}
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
