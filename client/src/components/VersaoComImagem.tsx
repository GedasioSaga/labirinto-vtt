import { useState } from 'react'
import type { MudancaDaPintura } from '../lib/mobilia'
import { VERSAO_IMAGEM_SUA, normalizarImagemDaPintura } from '../lib/mobilia/pintura'
import { versaoEmVigor, versoesDoMovel } from '../lib/mobilia/versoes'
import type { Prop } from '../types/map'
import { EncaixeDaPintura } from './EncaixeDaPintura'
import './PinturaControls.css'

interface VersaoComImagemProps {
  prop: Prop
  onChange: (id: string, mudanca: MudancaDaPintura) => void
}

/**
 * A VERSÃO DE QUEM ACEITA A IMAGEM DO MESTRE (a pintura de parede em 28/11/2026; a bandeira comprida e o tapete com barra em
 * 29/12/2026; a torre-farol e o círculo de pouso em 30/12/2026): as versões de fábrica e a "Imagem sua", que abre o encaixe (`EncaixeDaPintura`). A imagem encaixada fica guardada
 * no objeto: voltar à "Imagem sua" depois de outra versão a traz de novo.
 */
export function VersaoComImagem({ prop, onChange }: VersaoComImagemProps) {
  const [encaixando, setEncaixando] = useState(false)
  const versoes = versoesDoMovel(prop.mobilia)
  if (versoes === undefined) return null
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  const imagem = normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)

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
        <div className={`lb-seg ${versoes.opcoes.length === 4 ? 'lb-seg--pairs' : 'lb-seg--grid'}`} role="radiogroup" aria-label={versoes.rotulo}>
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
