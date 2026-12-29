import type { MudancaDaPintura } from '../lib/mobilia'
import {
  MOLDURAS_DA_PINTURA,
  ROTULO_DA_MOLDURA,
  ROTULO_DO_TAMANHO,
  TAMANHOS_DA_PINTURA,
  opcoesDaPintura,
} from '../lib/mobilia/pintura'
import type { Prop } from '../types/map'
import { VersaoComImagem } from './VersaoComImagem'

export interface PinturaControlsProps {
  prop: Prop
  onChange: (id: string, mudanca: MudancaDaPintura) => void
}

/**
 * O PAINEL DA PINTURA DE PAREDE (folha aprovada em 28/11/2026, `docs/design/pintura-objeto/`): a pintura, a moldura e
 * o tamanho num lugar só, na parte essencial do objeto. A "Imagem sua" abre o encaixe (`EncaixeDaPintura`): a
 * imagem do mestre, arrastada e aproximada dentro da janela da moldura. O tamanho troca a pegada; o resto não. A escolha da pintura
 * e o encaixe são os mesmos da bandeira e do tapete (`VersaoComImagem`).
 */
export function PinturaControls({ prop, onChange }: PinturaControlsProps) {
  const { moldura, tamanho } = opcoesDaPintura(prop.mobiliaForma)

  return (
    <>
      <VersaoComImagem prop={prop} onChange={onChange} />
      <div className="lb-field">
        <span className="lb-label">Moldura</span>
        <div className="lb-seg" role="radiogroup" aria-label="Moldura">
          {MOLDURAS_DA_PINTURA.map((opcao) => (
            <button key={opcao} type="button" role="radio" aria-checked={moldura === opcao} className="lb-seg__option" onClick={() => onChange(prop.id, { moldura: opcao })}>
              {ROTULO_DA_MOLDURA[opcao]}
            </button>
          ))}
        </div>
      </div>
      <div className="lb-field">
        <span className="lb-label">Tamanho</span>
        <div className="lb-seg" role="radiogroup" aria-label="Tamanho">
          {TAMANHOS_DA_PINTURA.map((opcao) => (
            <button key={opcao} type="button" role="radio" aria-checked={tamanho === opcao} className="lb-seg__option" onClick={() => onChange(prop.id, { tamanho: opcao })}>
              {ROTULO_DO_TAMANHO[opcao]}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
