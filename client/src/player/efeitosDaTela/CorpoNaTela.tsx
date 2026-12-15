import type { CSSProperties } from 'react'
import type { EfeitosDoCorpo } from '../../regras/corpoNaTela'
import './corpoNaTela.css'

/**
 * O CORPO NA TELA, a cor: a borda vermelha que pulsa (vida baixa) e o verde do veneno, numa camada de DOM por cima do
 * mapa e por baixo do painel, sem pegar toque (`pointer-events: none`). O tremor e o balanço moram na câmera
 * (`corpoNaCamera.ts`), nunca aqui: CSS que mexe o canvas tira o clique do lugar.
 *
 * As camadas ficam montadas e só a opacidade muda: o efeito que acende entra em 0,6 s e o que apaga sai em 0,4 s,
 * sem pular. A batida só anima com a borda acesa. Com movimento reduzido, a batida para e fica a cor.
 *
 * O verde é miolo + beira (`corpoNaTela.css`). Vida baixa e veneno juntos: a beira apaga e a faixa da borda fica só
 * com o vermelho, por cima do miolo verde (conselho, volta 2: verde sob o vermelho virava marrom).
 */
export function CorpoNaTela({ efeitos }: { efeitos: EfeitosDoCorpo }) {
  const borda: CSSProperties = { opacity: efeitos.pulso }
  const verde: CSSProperties = { opacity: efeitos.verde }
  const forcaDaBeira = efeitos.pulso > 0 ? 0 : efeitos.verde
  const beira: CSSProperties = { opacity: forcaDaBeira }
  return (
    <div className="pp-corpo" aria-hidden="true" data-corpo-na-tela="" data-pulso={efeitos.pulso.toFixed(2)} data-verde={efeitos.verde.toFixed(2)} data-balanco={efeitos.balanco.toFixed(2)}>
      <div className="pp-corpo__verde" style={verde} data-acesa={efeitos.verde > 0 ? '' : undefined} />
      <div className="pp-corpo__beira" style={beira} data-acesa={forcaDaBeira > 0 ? '' : undefined} />
      <div className="pp-corpo__borda" style={borda} data-acesa={efeitos.pulso > 0 ? '' : undefined}>
        <div className="pp-corpo__batida" />
      </div>
    </div>
  )
}
