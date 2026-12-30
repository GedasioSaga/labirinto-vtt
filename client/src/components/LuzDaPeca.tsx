import { ALCANCE_DA_LUZ, FORCA_DA_LUZ, luzEmVigor, type MudancaDaLuz } from '../lib/mobilia/luzDaPeca'
import type { Prop } from '../types/map'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'
import { Regua } from './cidade/Regua'
import './cidade/cidade.css'
import './luzDaPeca.css'

const emCasas = (v: number): string => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'casa' : 'casas'}`
const emPorcento = (v: number): string => `${Math.round(v * 100)}%`

/**
 * A LUZ DA PEÇA que ilumina: a cor, a força e até onde ela chega. O mesmo bloco na ficha do objeto e no cartão da Caverna.
 * `semForca`: a ficha já mostra a força em outro campo, o da lâmpada (`LuzesDoObjeto`) ou o do efeito (`EfeitosDaPeca`).
 */
export function LuzDaPeca({ prop, semForca = false, onMudar }: {
  readonly prop: Pick<Prop, 'id' | 'mobilia' | 'mobiliaVersao' | 'luminoso' | 'luz'>
  readonly semForca?: boolean
  /** Só o que mudou; `juntar`: o arrasto inteiro é um passo do Ctrl+Z. */
  readonly onMudar: (muda: MudancaDaLuz, juntar?: string) => void
}) {
  const vigor = luzEmVigor(prop)
  if (vigor === null) return null
  const id = `lb-luz-da-peca-${prop.id}`
  return (
    <>
      <div className="lb-field lb-luz-da-peca-cor">
        <label className="lb-label" htmlFor={`${id}-cor`}>Cor da luz</label>
        <CampoDeCorComPipeta id={`${id}-cor`} value={vigor.cor} onChange={(cor) => onMudar({ cor }, 'cor')} rotuloDaPipeta="Pegar do mapa a cor da luz" />
        {vigor.corEscolhida && <button type="button" className="lb-btn" onClick={() => onMudar({ cor: null })}>Voltar à da peça</button>}
      </div>
      {!semForca && <Regua id={`${id}-forca`} rotulo="Força da luz" limites={[FORCA_DA_LUZ.minimo, FORCA_DA_LUZ.maximo]} passo={0.05} dizer={emPorcento} valor={vigor.forca} aoMudar={(forca, juntar) => onMudar({ forca }, juntar)} />}
      <Regua id={`${id}-alcance`} rotulo="Alcance da luz" limites={[ALCANCE_DA_LUZ.minimo, ALCANCE_DA_LUZ.maximo]} passo={ALCANCE_DA_LUZ.passo} dizer={emCasas} valor={vigor.alcance} aoMudar={(alcance, juntar) => onMudar({ alcance }, juntar)} />
    </>
  )
}
