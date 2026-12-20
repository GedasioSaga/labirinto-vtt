/**
 * "ACIONAR AGORA" (automação dos acionáveis, fatia d2; plano §4, passo 6): o mestre testa a lista na hora. Roda pelo
 * app do mestre (`acionarDoMestre`, pela fachada `servicos/automacao.ts`: a tela não importa `doApp/` nem `net/`), o
 * mesmo caminho do toque do jogador, mas forçado (quem aciona, perto, trava e emperrada não contam). O que mudou no mapa
 * é UM passo do Ctrl+Z; a frase embaixo diz o que fez ("Fechou a Grande Comporta.") ou por que não fez nada.
 */
import { useState } from 'react'
import { fraseDoAcionarAgora } from '../../regras/automacao/fraseDoFeito'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { acionarDoMestre } from '../../servicos/automacao'
import { automacaoDe, useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { AutomacaoDoAcionavel } from '../../types/map'
import { IconeDoLivro } from '../livro/icones'
import type { NomesDaFicha } from './nomesDeFora'
import * as R from './rotulosDoAoAcionar'

/** Fora do Ctrl+Z do mapa: o estado e o relógio (como no painel deles), a esteira e o que tem atraso. */
function temAlgoForaDoDesfazer(automacao: AutomacaoDoAcionavel): boolean {
  return automacao.efeitos.some((e) => e.ligado && (e.tipo === 'estado' || e.tipo === 'relogio' || e.tipo === 'esteira' || (e.atrasoS ?? 0) > 0))
}

export function AcionarAgora({ acionavel, nomes, desligado }: { acionavel: AcionavelDoMapa; nomes: NomesDaFicha; desligado: boolean }) {
  const [resultado, setResultado] = useState<{ texto: string; feito: boolean; dica?: string } | null>(null)
  const acionar = () => {
    const { map } = useMapStore.getState()
    const automacao = automacaoDe(map, acionavel)
    const previa = fraseDoAcionarAgora(automacao, nomes.estados, (efeito) => nomeDoAlvo(map, efeito, nomes))
    if ('recusa' in previa || automacao === undefined) {
      setResultado({ texto: 'recusa' in previa ? previa.recusa : '', feito: false })
      return
    }
    const feita = acionarDoMestre({ acionavel })
    setResultado(feita === null ? { texto: 'Nada a rodar.', feito: false } : { texto: previa.frase, feito: true, dica: temAlgoForaDoDesfazer(automacao) ? R.DESFAZ_SO_O_MAPA : R.DESFAZ_TUDO })
  }
  return (
    <div className="lb-ao-acionar__agora">
      <button type="button" className="gr-bt" disabled={desligado} title={R.DICA_DO_ACIONAR} onClick={acionar}>
        <IconeDoLivro nome="play" />
        {R.ACIONAR_AGORA}
      </button>
      <p className="lb-ao-acionar__feito" role="status" data-feito={resultado?.feito === true ? '' : undefined}>
        {resultado !== null && (
          <>
            {resultado.texto}
            {resultado.dica !== undefined && <small> {resultado.dica}</small>}
          </>
        )}
      </p>
    </div>
  )
}
