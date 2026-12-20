/**
 * O AVISO DO MODELO PRONTO SOBRE O MAPA (automação dos acionáveis, fatia d2): enquanto o modelo pede os alvos, o mesmo
 * aviso do "Ligar a um evento" diz o que clicar agora ("Agora na água que sobe"), quantos já foram na vaga de vários
 * alvos, o "Pronto" (Enter) a partir do mínimo e o Cancelar (Esc). Montado por `LigarAoEventoNoMapa.tsx`.
 */
import { useEffect } from 'react'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useModeloEmCursoStore } from '../../stores/modeloEmCursoStore'
import { cancelarModelo, DONO_DO_MODELO, prontoNaVaga } from './modeloNoMapa'
import * as R from './rotulosDoAoAcionar'

export function AvisoDoModelo() {
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DO_MODELO)
  const curso = useModeloEmCursoStore((s) => s.curso)
  const ativo = armado && curso !== null
  useEffect(() => {
    if (!ativo) return
    const teclar = (evento: KeyboardEvent) => {
      // Só o modelo ouve: o Esc do editor tiraria a seleção, e a ficha da alavanca sumiria junto.
      if (evento.key !== 'Escape' && evento.key !== 'Enter') return
      evento.preventDefault()
      evento.stopPropagation()
      if (evento.key === 'Escape') cancelarModelo()
      else prontoNaVaga()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [ativo])
  if (!ativo) return null
  const vaga = curso.modelo.vagas[curso.vaga]
  if (vaga === undefined) return null
  const feitos = curso.escolhas[curso.vaga]?.length ?? 0
  const varios = vaga.maximo > 1
  return (
    <div className="lb-ligar-aviso" role="status">
      <span>
        <small className="lb-ligar-aviso__modelo">{curso.modelo.nome}</small>
        {vaga.pergunta}
        {varios && <span className="lb-ligar-aviso__conta"> · {R.contaDaVaga(feitos, vaga.maximo)}</span>}
      </span>
      {varios && (
        <button type="button" className="lb-btn" disabled={feitos < vaga.minimo} onClick={prontoNaVaga}>
          {R.PRONTO} <kbd>Enter</kbd>
        </button>
      )}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={cancelarModelo}>
        {R.CANCELAR} <kbd>Esc</kbd>
      </button>
    </div>
  )
}
