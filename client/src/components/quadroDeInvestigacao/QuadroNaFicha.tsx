import { lazy, Suspense, useId, useState } from 'react'
import { versaoEmVigor } from '../../lib/mobilia/versoes'
import { BILHETES_POR_JOGADORA_MAX, resumoDoQuadro, VERSAO_COBERTA } from '../../regras/quadro/estado'
import { comMarca, quadroVazio } from '../../regras/quadro/mudar'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { Botao } from '../grimorio/Botao'
import { Toggle } from '../Toggle'

// A cortiça e a busca do Prelúdio só baixam com o quadro aberto.
const EditorDoQuadro = lazy(() => import('./EditorDoQuadro').then((modulo) => ({ default: modulo.EditorDoQuadro })))

/** O resumo da seção fechada. */
export function resumoDoQuadroNaFicha({ quadro }: Pick<Prop, 'quadro'>): string {
  return quadro === undefined || quadro.desligado === true ? 'Só enfeite' : resumoDoQuadro(quadro)
}

/** A seção "Quadro" do quadro de investigação (29/12/2026): liga e desliga, abre a cortiça e diz se as jogadoras prendem bilhete. */
export function QuadroNaFicha({ prop }: { prop: Prop }) {
  const updateProp = useMapStore((estado) => estado.updateProp)
  const [aberto, setAberto] = useState(false)
  const dicas = useId()
  const { quadro } = prop
  const ligado = quadro !== undefined && quadro.desligado !== true
  const coberto = versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === VERSAO_COBERTA
  return (
    <section className="lb-section">
      <div className="lb-field">
        <Toggle label="Dá para olhar" checked={ligado} describedBy={`${dicas}-olhar`} onChange={(liga) => updateProp(prop.id, { quadro: comMarca(quadro ?? quadroVazio(), 'desligado', !liga) })} />
        <p id={`${dicas}-olhar`} className="lb-field__hint">
          {!ligado
            ? quadro === undefined || quadro.itens.length === 0
              ? 'Desligado, o quadro só enfeita.'
              : 'Desligado, o quadro só enfeita. O que você prendeu continua guardado.'
            : coberto
              ? 'Coberto por um pano, ninguém olha. Troque a versão para mostrar.'
              : 'O jogador encostado olha o quadro e vê só o que você já revelou.'}
        </p>
      </div>
      {ligado && (
        <>
          <Botao variante="latao" largo aria-haspopup="dialog" onClick={() => setAberto(true)}>
            Abrir o quadro
          </Botao>
          <div className="lb-field">
            <Toggle label="Os jogadores prendem bilhetes" checked={quadro.bilhetesDelas === true} describedBy={`${dicas}-bilhetes`} onChange={(liga) => updateProp(prop.id, { quadro: comMarca(quadro, 'bilhetesDelas', liga) })} />
            <p id={`${dicas}-bilhetes`} className="lb-field__hint">
              {quadro.bilhetesDelas === true ? `Cada jogador prende até ${BILHETES_POR_JOGADORA_MAX}, e todos leem. Você tira o que quiser.` : 'Desligado, só você prende.'}
            </p>
          </div>
        </>
      )}
      {aberto && ligado && (
        <Suspense fallback={null}>
          <EditorDoQuadro propId={prop.id} quadro={quadro} aoFechar={() => setAberto(false)} />
        </Suspense>
      )}
    </section>
  )
}
