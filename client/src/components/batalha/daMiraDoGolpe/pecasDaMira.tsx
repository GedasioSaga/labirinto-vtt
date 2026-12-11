/**
 * AS PEÇAS PEQUENAS DA MIRA: os chips "um ou outro" das opções, a pergunta na hora, a miniatura do alvo e as marcas
 * sobre as fichas do mapa (com a consulta da posição na tela). Saíram de `MiraDoGolpe.tsx` no corte da Fase 3; a mira
 * reexporta o que exportava, então importe de lá, como sempre.
 */

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PerguntaNaHora } from '../../../lib/batalha/perguntaNaHora'
import { iniciais } from '../../FichaPecas'
import { useImagemDaMesa } from '../../ImagemDaMesa'
import type { OpcaoNaTela } from '../dadosDoMenu'

/** S4: a posição da ficha na tela (coordenadas da janela), pela câmera; `null` = fora da tela. */
export type ConsultaDaFicha = (tokenId: string) => { x: number; y: number; raio: number } | null

/**
 * Tipos de habilidade F4: os chips "um ou outro" (rádio, setas trocam) e,
 * embaixo, o texto da escolhida, para ler o que ela faz antes de lançar. Os
 * mesmos chips servem ao Ativar da passiva com opções (Melodia).
 */
export function ChipsDaOpcao({ idBase, opcoes, escolhida, onEscolher }: { idBase: string; opcoes: readonly OpcaoNaTela[]; escolhida: OpcaoNaTela | null; onEscolher: (chave: string) => void }) {
  const texto = escolhida?.texto.trim() ?? ''
  return (
    <fieldset className="bt-escolha" aria-describedby={texto === '' ? undefined : `${idBase}-opcao-texto`}>
      <legend>Opção · um ou outro</legend>
      <div className="bt-escolha__chips">
        {opcoes.map((opcao) => (
          <label key={opcao.chave} className="bt-escolha__chip" title={opcao.texto === '' ? undefined : opcao.texto}>
            <input type="radio" className="bt-sr" name={`${idBase}-opcao`} checked={escolhida?.chave === opcao.chave} onChange={() => onEscolher(opcao.chave)} />
            {opcao.rotulo}
          </label>
        ))}
      </div>
      {texto !== '' && (
        <p className="bt-escolha__texto" id={`${idBase}-opcao-texto`}>
          {texto}
        </p>
      )}
    </fieldset>
  )
}

/**
 * F2 (fatia B): uma pergunta na hora da técnica ("Acertou ponto vital?"):
 * opções em chips de rádio, como os do "um ou outro" (setas trocam); número
 * num campo com o mínimo e o máximo da pergunta.
 */
export function PerguntaDaMira({ idBase, pergunta, resposta, onResponder }: { idBase: string; pergunta: PerguntaNaHora; resposta: string | number | undefined; onResponder: (chave: string, valor: string | number) => void }) {
  if (pergunta.tipo === 'numero') {
    return (
      <label className="bt-escolha">
        <span>{pergunta.texto}</span>
        <input
          type="number"
          inputMode="numeric"
          min={pergunta.minimo}
          max={pergunta.maximo}
          value={typeof resposta === 'number' ? resposta : pergunta.minimo}
          onChange={(evento) => {
            const numero = Number.parseInt(evento.target.value, 10)
            if (Number.isInteger(numero) && numero >= pergunta.minimo && numero <= pergunta.maximo) onResponder(pergunta.chave, numero)
          }}
        />
      </label>
    )
  }
  return (
    <fieldset className="bt-escolha">
      <legend>{pergunta.texto}</legend>
      <div className="bt-escolha__chips">
        {/* L10 (PCU): a resposta que quem usa não paga fica apagada, com o motivo no título. */}
        {pergunta.opcoes.map((opcao) => (
          <label key={opcao.valor} className="bt-escolha__chip" data-apagada={opcao.motivo === undefined ? undefined : 'sim'} title={opcao.motivo}>
            <input type="radio" className="bt-sr" name={`${idBase}-pergunta-${pergunta.chave}`} checked={resposta === opcao.valor} disabled={opcao.motivo !== undefined} onChange={() => onResponder(pergunta.chave, opcao.valor)} />
            {opcao.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * A miniatura redonda do alvo, à esquerda do nome: a foto (forma, token ou
 * retrato, pelo resolvedor da tela) ou, sem ela, as iniciais no disco da cor
 * da equipe, no anel da mesma cor. Foto que não carrega volta às iniciais.
 * Decorativa (o nome já está no rótulo): fica fora da leitura de tela.
 */
export function MiniaturaDoAlvo({ imagem, nome, cor, caiu }: { imagem: string | null | undefined; nome: string; cor: string | null | undefined; caiu: boolean }) {
  const src = useImagemDaMesa()(imagem)
  const [falhou, setFalhou] = useState<string | null>(null)
  const estilo = cor ? ({ '--lado': cor } as CSSProperties) : undefined
  return (
    <span className="bt-alvo__foto" style={estilo} data-caiu={caiu ? 'sim' : undefined} aria-hidden="true">
      {src !== null && falhou !== src ? <img src={src} alt="" draggable={false} onError={() => setFalhou(src)} /> : <span className="bt-alvo__iniciais">{iniciais(nome)}</span>}
    </span>
  )
}

/**
 * As marcas da mira sobre as fichas do mapa (S4): anel em quem pode ser alvo,
 * anel de papel em quem está marcado. A câmera anda: a posição é relida a
 * cada quadro enquanto a mira está aberta (poucas fichas, só transform).
 */
export function MarcasDaMira({ consulta, tokenIds, marcados, foco, variante }: { consulta: ConsultaDaFicha; tokenIds: readonly string[]; marcados: ReadonlySet<string>; foco: string | null; variante?: 'quem' }) {
  const camada = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let quadro = 0
    const desenhar = () => {
      const raiz = camada.current
      if (raiz !== null) {
        // A consulta dá px da JANELA; a camada é `fixed` com `inset: 0` no bloco dela, que nem sempre é a janela:
        // na visão de teste a tela do jogador tem `contain` e começa embaixo da barra de cima (40 px), e a marca
        // caía essa altura abaixo da ficha. A posição vira px da camada.
        const base = raiz.getBoundingClientRect()
        for (const marca of Array.from(raiz.children) as HTMLElement[]) {
          const posicao = consulta(marca.dataset.alvo ?? '')
          if (posicao === null) {
            marca.style.opacity = '0'
            continue
          }
          const lado = posicao.raio * 2 + 12
          marca.style.opacity = '1'
          marca.style.width = `${lado}px`
          marca.style.height = `${lado}px`
          marca.style.transform = `translate(${posicao.x - base.left - lado / 2}px, ${posicao.y - base.top - lado / 2}px)`
        }
      }
      quadro = window.requestAnimationFrame(desenhar)
    }
    quadro = window.requestAnimationFrame(desenhar)
    return () => window.cancelAnimationFrame(quadro)
  }, [consulta])
  return (
    <div ref={camada} className="bt-marcas-da-mira" aria-hidden="true">
      {tokenIds.map((tokenId) => (
        <span key={tokenId} className={variante === 'quem' ? 'bt-marca-mira bt-marca-mira--quem' : 'bt-marca-mira'} data-alvo={tokenId} data-foco={marcados.has(tokenId) || foco === tokenId ? 'sim' : 'nao'} style={{ opacity: 0 }} />
      ))}
    </div>
  )
}
