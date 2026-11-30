import { useId, useMemo } from 'react'
import type { FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { comoJson, requisitoSoltoLido } from '../../../lib/batalha/requisitos/ler'
import type { ValorJson } from '../../../lib/batalha/requisitos/modelo'
import { ESTADOS_DO_SO_SE_MAX, lerSoSe, tiposDoSoSe, type OndeDoSoSe, type SoSe as SoSeLista } from '../../../lib/batalha/requisitos/soSe'
import { fontesDaFicha, listasDaFicha } from '../editor/requisitosDoCartao'
import { LinhaDoRequisito } from './BlocoDosRequisitos'
import { Marcar } from './controles'
import { requisitoNovo, TIPOS_NA_TELA } from './requisitosNaTela'

/**
 * Laboratório L4 (SOS): o "Só se" (no golpe) e o "Enquanto" (na passiva), o MESMO componente nos dois lugares (uma
 * coisa, um lugar). Até 3 estados da lista dos requisitos, todos valendo, em frase, com os campos de cada um; nada
 * gasta. Desmarcado = vale sempre (a técnica e a ficha de antes seguem iguais).
 */

interface SoSeProps {
  onde: OndeDoSoSe
  /** Os estados lidos; ausente = vale sempre. */
  estados: SoSeLista | undefined
  ficha: FichaDaPrevia
  /** O cartão que está sendo montado (a busca das técnicas o deixa de fora). */
  cartaoId: string
  /** O que ele liga, para o rótulo ("Multiplicador 1", "Raça"). */
  de: string
  onChange: (estados: SoSeLista | undefined) => void
}

/** A lista como a mecânica a guarda, já lida; a edição em frase volta pelo mesmo leitor (o que ele recusa não entra). */
function lidaDe(pecas: readonly ValorJson[], onde: OndeDoSoSe): SoSeLista | undefined {
  const leitura = lerSoSe(pecas, onde)
  return leitura.ok ? leitura.soSe : undefined
}

export function SoSe({ onde, estados, ficha, cartaoId, de, onChange }: SoSeProps) {
  const seletorId = useId()
  const { personagem, sistema } = ficha
  const fontes = useMemo(() => fontesDaFicha(personagem, sistema, Object.values(personagem.abas).flat(), cartaoId), [personagem, sistema, cartaoId])
  const listas = useMemo(() => listasDaFicha(personagem, ficha.condicoes), [personagem, ficha.condicoes])
  const tipos = useMemo(() => TIPOS_NA_TELA.filter((t) => tiposDoSoSe(onde).includes(t.tipo)), [onde])
  const nome = onde === 'golpe' ? 'Só se' : 'Enquanto'
  const lista: ValorJson[] = (estados ?? []).map((estado) => comoJson(estado))
  const primeiro = tipos[0]
  const gravar = (pecas: readonly ValorJson[]) => {
    if (pecas.length === 0) return onChange(undefined)
    const lida = lidaDe(pecas, onde)
    if (lida !== undefined) onChange(lida)
  }
  const trocar = (indice: number, peca: ValorJson) => gravar(lista.map((atual, j) => (j === indice ? peca : atual)))
  const tirar = (indice: number) => gravar(lista.filter((_, j) => j !== indice))
  const por = (tipo: string) => {
    const t = tipos.find((candidato) => candidato.tipo === tipo)
    if (t !== undefined) gravar([...lista, requisitoNovo(t, fontes)])
  }
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo" data-sose={onde}>
      <Marcar rotulo={`${nome}… (${de})`} marcado={estados !== undefined} onChange={(sim) => gravar(sim && primeiro !== undefined ? [requisitoNovo(primeiro, fontes)] : [])} />
      {estados !== undefined && (
        <>
          <ul className="lb-req__lins" aria-label={`${nome}: ${de}`}>
            {lista.map((peca, indice) => {
              const lida = requisitoSoltoLido(peca, `s${indice + 1}`)
              return (
                <LinhaDoRequisito
                  key={`${indice}-${lista.length}`}
                  peca={peca}
                  lida={typeof lida === 'string' ? undefined : lida}
                  fontes={fontes}
                  listas={listas}
                  semGasto
                  onChange={(nova) => trocar(indice, nova)}
                  onTirar={() => tirar(indice)}
                />
              )
            })}
          </ul>
          {lista.length < ESTADOS_DO_SO_SE_MAX && (
            <span className="lb-mec__texto">
              <label htmlFor={seletorId} className="lb-mec__numero-rotulo">
                e também
              </label>
              <select id={seletorId} className="lb-input lb-input--compact" value="" onChange={(evento) => por(evento.target.value)}>
                <option value="">+ estado (todos valendo)</option>
                {tipos.map((t) => (
                  <option key={t.tipo} value={t.tipo}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </span>
          )}
          <p className="lb-field__hint">{onde === 'golpe' ? 'Conferido em cada alvo na hora do golpe; o que o app não sabe (sem frente, sem mapa) não liga.' : 'Conferido a cada leitura da passiva: liga e desliga com o estado.'}</p>
        </>
      )}
    </div>
  )
}
