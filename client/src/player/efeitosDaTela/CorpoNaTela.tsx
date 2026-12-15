import type { CSSProperties } from 'react'
import type { EfeitosDoCorpo } from '../../regras/corpoNaTela'
import './corpoNaTela.css'

/**
 * O CORPO NA TELA, a cor: a borda vermelha que pulsa (vida baixa) e o verde do veneno, numa camada de DOM por cima do
 * mapa e por baixo do painel, sem pegar toque (`pointer-events: none`). O tremor e o balanço moram na câmera
 * (`corpoNaCamera.ts`), nunca aqui: CSS que mexe o canvas tira o clique do lugar.
 *
 * As duas camadas ficam montadas e só a opacidade muda: o efeito que acende entra em 0,6 s e o que apaga sai em
 * 0,4 s, sem pular. A batida só anima com a borda acesa. Com movimento reduzido, a batida para e fica a cor.
 */
export function CorpoNaTela({ efeitos }: { efeitos: EfeitosDoCorpo }) {
  const borda: CSSProperties = { opacity: efeitos.pulso }
  const verde: CSSProperties = { opacity: efeitos.verde }
  return (
    <div className="pp-corpo" aria-hidden="true" data-corpo-na-tela="" data-pulso={efeitos.pulso.toFixed(2)} data-verde={efeitos.verde.toFixed(2)} data-balanco={efeitos.balanco.toFixed(2)}>
      <div className="pp-corpo__verde" style={verde} data-acesa={efeitos.verde > 0 ? '' : undefined} />
      <div className="pp-corpo__borda" style={borda} data-acesa={efeitos.pulso > 0 ? '' : undefined}>
        <div className="pp-corpo__batida" />
      </div>
    </div>
  )
}
