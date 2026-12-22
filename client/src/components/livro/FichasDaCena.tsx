import { useId, type KeyboardEvent } from 'react'
import { GROSSURA_DA_MOLDURA, MOLDURAS, SAIDA_DO_ANEL } from '../../lib/molduras'
import { visualNovoDasFichas } from '../../lib/visualDasFichas'
import { useMapStore } from '../../stores/mapStore'
import type { IdDaMoldura } from '../../types/mapa/visualDasFichas'
import { MiniaturaDaMoldura } from '../MiniaturaDaMoldura'
import { Toggle } from '../Toggle'
import './fichasDaCena.css'

/** Os textos das molduras moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Visual das fichas',
  chave: 'Molduras desenhadas',
  ligado: 'Cada ficha ganha um aro desenhado, e a cor dela vai no friso. Os jogadores veem igual. Na batalha, a cor do lado toma o lugar da moldura.',
  desligado: 'Desligado, cada ficha tem o aro liso de sempre.',
  moldura: 'Moldura da cena',
  semMoldura: 'Aro simples',
  soUma: 'Para trocar a de uma ficha só: botão direito nela, Moldura.',
  grossura: 'Grossura',
  sai: 'Sai do anel',
  sobreASaida: 'A cabeça do personagem passa por cima do aro. Só aparece em imagem com fundo transparente.',
} as const

/** De 5 em 5: mais fino que isto não se nota na ficha. */
const PASSO = 5
/** Colunas da grade; a mesma conta está em `.gr-molduras__grade` (fichasDaCena.css). */
const COLUNAS = 3

const ESCOLHAS: readonly { id: IdDaMoldura | null; nome: string }[] = [{ id: null, nome: TEXTOS.semMoldura }, ...MOLDURAS]

/** Quanto cada seta anda na grade; as outras teclas ficam com a página. */
const SETAS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUNAS, ArrowUp: -COLUNAS }

/**
 * AS MOLDURAS DA CENA (22/12/2026, item 33) na página "Esta cena" do Livro: a chave, a moldura de quem não escolheu a sua, a
 * grossura e quanto o personagem sai do anel. Desligar guarda a escolha. Cada arrasto de um deslizante é um passo só no
 * desfazer.
 */
export function FichasDaCena() {
  const visual = useMapStore((s) => s.map.visualDasFichas)
  const mudar = useMapStore((s) => s.mudarVisualDasFichas)
  const sobreId = useId()
  const molduraId = useId()
  const grossuraId = useId()
  const saiId = useId()
  const ligado = visual?.ligado === true
  const escolhida = visual?.moldura ?? null
  const grossura = visual?.grossura ?? GROSSURA_DA_MOLDURA.padrao
  const sai = visual?.sai ?? SAIDA_DO_ANEL.padrao

  /** O mapa de antes não tem moldura escolhida: ligar já traz a do mapa novo, senão a chave não mudaria nada na tela. */
  const ligar = (liga: boolean) => {
    const { moldura, grossura: g, sai: s } = visualNovoDasFichas()
    mudar(visual === undefined && liga ? { ligado: true, moldura, grossura: g, sai: s } : { ligado: liga })
  }

  const andar = (event: KeyboardEvent<HTMLDivElement>) => {
    const passo = SETAS[event.key]
    if (passo === undefined) return
    event.preventDefault()
    const agora = ESCOLHAS.findIndex((escolha) => escolha.id === escolhida)
    const alvo = agora + passo
    if (alvo < 0 || alvo >= ESCOLHAS.length) return
    mudar({ moldura: ESCOLHAS[alvo].id ?? undefined })
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[alvo]?.focus()
  }

  return (
    <div className="lb-field gr-molduras" data-fichas-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={ligado} describedBy={sobreId} onChange={ligar} />
      <p id={sobreId} className="lb-field__hint">
        {ligado ? TEXTOS.ligado : TEXTOS.desligado}
      </p>
      {ligado && (
        <>
          <span id={molduraId} className="lb-field__title">
            {TEXTOS.moldura}
          </span>
          <div className="gr-molduras__grade" role="radiogroup" aria-labelledby={molduraId} onKeyDown={andar}>
            {ESCOLHAS.map(({ id, nome }) => (
              <button key={nome} type="button" role="radio" aria-checked={escolhida === id} tabIndex={escolhida === id ? 0 : -1} className="gr-molduras__opcao" onClick={() => mudar({ moldura: id ?? undefined })}>
                <span className="gr-molduras__aro" aria-hidden="true">
                  {id === null ? <span className="lb-minis__aroliso" /> : <MiniaturaDaMoldura id={id} />}
                </span>
                <span className="gr-molduras__nome">{nome}</span>
              </button>
            ))}
          </div>
          <p className="lb-field__hint">{TEXTOS.soUma}</p>
          <div className="lb-regua-da-chave">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={grossuraId}>
                {TEXTOS.grossura}
              </label>
              <span className="lb-num">{grossura}%</span>
            </div>
            <input
              id={grossuraId}
              className="lb-range"
              type="range"
              min={GROSSURA_DA_MOLDURA.minimo}
              max={GROSSURA_DA_MOLDURA.maximo}
              step={PASSO}
              value={grossura}
              aria-valuetext={`${grossura}%`}
              onChange={(event) => mudar({ grossura: Number(event.target.value) }, 'fichas-grossura')}
            />
          </div>
          <div className="lb-regua-da-chave">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={saiId}>
                {TEXTOS.sai}
              </label>
              <span className="lb-num">{sai === 0 ? 'Não' : `${sai}%`}</span>
            </div>
            <input
              id={saiId}
              className="lb-range"
              type="range"
              min={SAIDA_DO_ANEL.minimo}
              max={SAIDA_DO_ANEL.maximo}
              step={PASSO}
              value={sai}
              aria-valuetext={sai === 0 ? 'Não' : `${sai}%`}
              onChange={(event) => mudar({ sai: Number(event.target.value) }, 'fichas-sai')}
            />
            {/* À vista, e não no balão das dicas (`lib/dicaDoPainel.ts`): sem ela, a régua parece não fazer nada na ficha de retrato. */}
            <p className="lb-field__hint">{TEXTOS.sobreASaida}</p>
          </div>
        </>
      )}
    </div>
  )
}
