import { useLayoutEffect, useMemo, useRef } from 'react'
import { PASSO_DO_TAMANHO, formaDe, formaDoLugar, meioDaForma } from '../../regras/mundo/naMao'
import { useMapStore } from '../../stores/mapStore'
import { type PalcoDoMundo, useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { Apagar, Copiar, Girar, Maior, Menor, Mover } from '../barrinhaNoMapa/BarrinhaNoMapa'

/** Longe o bastante da forma para não cobrir os pontos que se puxam. */
const LONGE_PX = 20, BEIRA_PX = 8
/** Quanto cada seta do teclado anda, em `u`. */
const PASSO_DA_SETA = 12

/** A barrinha ao lado do que ele escolheu no mapa do mundo: a mesma do Relevo e da Caverna, com a câmera daqui. */
export function BarrinhaDoMundo({ palco }: { palco: PalcoDoMundo }) {
  const mundo = useTelaDoMundo((s) => s.mundo), escolhido = useTelaDoMundo((s) => s.escolhido), verComo = useTelaDoMundo((s) => s.verComo), gestos = useMapStore((s) => s.map.mundo?.gestos)
  const forma = useMemo(() => {
    if (!mundo || !escolhido || verComo) return null
    const l = escolhido.lugar === undefined ? undefined : mundo.lugares.find((q) => q.id === escolhido.lugar)
    return escolhido.feito ? formaDe(escolhido.feito, mundo, gestos ?? []) : l ? formaDoLugar(l) : null
  }, [mundo, escolhido, verComo, gestos])
  const area = useRef<HTMLDivElement>(null), barra = useRef<HTMLDivElement>(null), pode = forma?.pode, aparece = Boolean(pode && Object.values(pode).some(Boolean))
  useLayoutEffect(() => {
    const { current: dela } = barra, { current: fora } = area
    if (!aparece || !dela || !fora) return undefined
    let ultima = '', largura = 0, altura = 0, L = 0, A = 0, x0 = 0, y0 = 0
    const medir = (): void => { ultima = ''; largura = dela.offsetWidth; altura = dela.offsetHeight; L = fora.clientWidth; A = fora.clientHeight; x0 = fora.offsetLeft; y0 = fora.offsetTop }
    medir()
    const vigia = new ResizeObserver(medir)
    vigia.observe(fora); vigia.observe(dela)
    const parar = palco.seguir((caixa) => {
      // A mão está puxando no mapa: a barrinha sai da frente.
      fora.toggleAttribute('data-some', caixa === null)
      if (!caixa) return
      const cabe = (v: number, lado: number, minha: number): number => Math.max(BEIRA_PX, Math.min(v, lado - minha - BEIRA_PX)), emCima = caixa[1] - y0 - LONGE_PX - altura
      const lugar = `translate(${Math.round(cabe((caixa[0] + caixa[2]) / 2 - x0 - largura / 2, L, largura))}px, ${Math.round(cabe(emCima >= BEIRA_PX ? emCima : caixa[3] - y0 + LONGE_PX, A, altura))}px)`
      if (lugar !== ultima) { ultima = lugar; dela.style.transform = lugar }
    })
    return () => { parar(); vigia.disconnect() }
  }, [palco, aparece, forma?.nome])
  if (!forma || !pode || !aparece) return null
  const { x, y } = meioDaForma(forma), largar = (): void => palco.ensaiar(null)
  return (
    <div ref={area} className="lb-forma">
      <div ref={barra} className="lb-forma__barra" role="toolbar" aria-label={`O que fazer com: ${forma.nome}`}>
        {pode.mover && (
          <Mover onde={palco.onde} parado={false} largar={largar} dica="Pegue e arraste. As setas do teclado andam um pouco."
            mover={([dx, dy]) => { palco.ensaiar({ tipo: 'andou', dx, dy }); return () => palco.mexerNoEscolhido({ tipo: 'andou', dx, dy }) }}
            pelaSeta={([sx, sy]) => palco.mexerNoEscolhido({ tipo: 'andou', dx: sx * PASSO_DA_SETA, dy: sy * PASSO_DA_SETA })} />
        )}
        {pode.girar && <Girar onde={palco.onde} parado={false} largar={largar} meio={[x, y]} girar={(angulo) => ({ mostrar: () => palco.ensaiar({ tipo: 'girou', angulo }), gravar: () => palco.mexerNoEscolhido({ tipo: 'girou', angulo }) })} />}
        {pode.crescer && <Maior aoClicar={() => palco.mexerNoEscolhido({ tipo: 'cresceu', fator: PASSO_DO_TAMANHO })} />}
        {pode.crescer && <Menor aoClicar={() => palco.mexerNoEscolhido({ tipo: 'cresceu', fator: 1 / PASSO_DO_TAMANHO })} />}
        {pode.copiar && <Copiar aoClicar={palco.copiarEscolhido} />}
        {pode.apagar && <Apagar aoClicar={palco.apagarEscolhido} />}
      </div>
    </div>
  )
}
