import type { ReactNode } from 'react'
import { ROTULO_DA_CAIXA, TIPOS_DE_CAIXA, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import { IconeDaCaixa } from './icones'

/** O LADO DA FOLHA, sem nada escolhido: as cinco caixas (clique ou arraste), o que o grupo joga e as teclas. */

export const MIME_DA_CAIXA = 'application/x-labirinto-caixa-do-fluxo'

const PARA_QUE: Readonly<Record<TipoDeCaixa, string>> = {
  cena: 'Um lugar, com o mapa dela',
  escolha: 'O que o grupo decide',
  encontro: 'Uma luta ou um perigo',
  pista: 'Algo que eles descobrem',
  fim: 'Onde a sessão pode parar',
}

const TECLAS: readonly (readonly [string, string])[] = [
  ['Setas', 'andar pelas caixas'],
  ['Enter, ou digitar', 'escrever o nome'],
  ['N', 'criar a próxima'],
  ['L', 'ligar a outra caixa'],
  ['P', 'o grupo passou aqui'],
  ['1 a 5', 'trocar o tipo'],
  ['Shift + seta', 'mover a caixa'],
  ['Delete', 'apagar'],
  ['Ctrl + Z', 'desfazer'],
]

interface LadoDoFluxoProps {
  editavel: boolean
  /** O grupo já passou por alguma caixa: o jogo vem antes das caixas de pôr na folha. */
  jogando: boolean
  /** Oferece Arrumar quando uma seta fica atrás de uma caixa. */
  avisaDasSetas: boolean
  aoAvisarDasSetas: (avisa: boolean) => void
  aoCriar: (tipo: TipoDeCaixa) => void
  aoArrastar: (tipo: TipoDeCaixa | null) => void
  children?: ReactNode
}

export function LadoDoFluxo({ editavel, jogando, avisaDasSetas, aoAvisarDasSetas, aoCriar, aoArrastar, children }: LadoDoFluxoProps) {
  return (
    <>
      {jogando && children}
      {editavel && (
        <section className="fx-bloco" aria-labelledby="fx-por-na-folha">
          <h3 id="fx-por-na-folha" className="pr-trilho__titulo">
            Pôr na folha
          </h3>
          <ul className="fx-paleta">
            {TIPOS_DE_CAIXA.map((tipo) => (
              <li key={tipo}>
                <button
                  type="button"
                  className={`fx-paleta__item fx-tipo--${tipo}`}
                  draggable
                  title="Clique, ou arraste até a folha"
                  onClick={() => aoCriar(tipo)}
                  onDragStart={(evento) => {
                    evento.dataTransfer.setData(MIME_DA_CAIXA, tipo)
                    evento.dataTransfer.effectAllowed = 'copy'
                    aoArrastar(tipo)
                  }}
                  onDragEnd={() => aoArrastar(null)}
                >
                  <IconeDaCaixa tipo={tipo} />
                  <span className="fx-paleta__nome">{ROTULO_DA_CAIXA[tipo]}</span>
                  <small>{PARA_QUE[tipo]}</small>
                </button>
              </li>
            ))}
          </ul>
          <label className="fx-passou">
            <input type="checkbox" checked={avisaDasSetas} onChange={(evento) => aoAvisarDasSetas(evento.target.checked)} />
            Avisar quando uma seta ficar atrás de uma caixa
          </label>
        </section>
      )}
      {!jogando && children}
      <details className="fx-teclas">
        <summary>Teclas da folha</summary>
        <dl>
          {TECLAS.map(([tecla, faz]) => (
            <div key={tecla}>
              <dt>{tecla}</dt>
              <dd>{faz}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  )
}
