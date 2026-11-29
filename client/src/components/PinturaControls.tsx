import { useState } from 'react'
import type { MudancaDaPintura } from '../lib/mobilia'
import {
  MOLDURAS_DA_PINTURA,
  ROTULO_DA_MOLDURA,
  ROTULO_DO_TAMANHO,
  TAMANHOS_DA_PINTURA,
  VERSAO_IMAGEM_SUA,
  normalizarImagemDaPintura,
  opcoesDaPintura,
} from '../lib/mobilia/pintura'
import { versaoEmVigor, versoesDoMovel } from '../lib/mobilia/versoes'
import type { Prop } from '../types/map'
import { EncaixeDaPintura } from './EncaixeDaPintura'
import './PinturaControls.css'

export interface PinturaControlsProps {
  prop: Prop
  onChange: (id: string, mudanca: MudancaDaPintura) => void
}

/**
 * O PAINEL DA PINTURA DE PAREDE (folha aprovada em 28/11/2026, `docs/design/pintura-objeto/`): a pintura, a moldura e
 * o tamanho num lugar só, na parte essencial do objeto. A "Imagem sua" abre o encaixe (`EncaixeDaPintura`): a
 * imagem do mestre, arrastada e aproximada dentro da janela da moldura. O tamanho troca a pegada; o resto não.
 */
export function PinturaControls({ prop, onChange }: PinturaControlsProps) {
  const [encaixando, setEncaixando] = useState(false)
  const versoes = versoesDoMovel('pintura')
  if (versoes === undefined) return null
  const versao = versaoEmVigor('pintura', prop.mobiliaVersao)
  const { moldura, tamanho } = opcoesDaPintura(prop.mobiliaForma)
  const imagem = normalizarImagemDaPintura('pintura', prop.mobiliaImagem)

  function escolherVersao(id: string) {
    if (id !== VERSAO_IMAGEM_SUA) {
      onChange(prop.id, { versao: id })
      return
    }
    // A imagem já guardada volta na hora; o encaixe abre para trocar ou reenquadrar.
    if (imagem !== undefined) onChange(prop.id, { versao: id })
    setEncaixando(true)
  }

  return (
    <>
      <div className="lb-field">
        <span className="lb-label">{versoes.rotulo}</span>
        <div className="lb-seg lb-seg--grid" role="radiogroup" aria-label={versoes.rotulo}>
          {versoes.opcoes.map((opcao) => (
            <button
              key={opcao.id}
              type="button"
              role="radio"
              aria-checked={versao === opcao.id}
              className="lb-seg__option"
              onClick={() => escolherVersao(opcao.id)}
            >
              {opcao.nome}
            </button>
          ))}
        </div>
        {versao === VERSAO_IMAGEM_SUA && (
          <button type="button" className="lb-btn lb-btn--ghost lb-pintura__encaixar" onClick={() => setEncaixando(true)}>
            {imagem === undefined ? 'Escolher a imagem…' : 'Trocar ou encaixar a imagem…'}
          </button>
        )}
      </div>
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
      {encaixando && (
        <EncaixeDaPintura
          prop={prop}
          aoEncaixar={(nova) => {
            onChange(prop.id, { versao: VERSAO_IMAGEM_SUA, imagem: nova })
            setEncaixando(false)
          }}
          aoFechar={() => setEncaixando(false)}
        />
      )}
    </>
  )
}
