import type { MouseEvent, Ref } from 'react'
import { create } from 'zustand'
import type { Desfeito, GuardadoNoPreludio } from '../../preludio/mesa/guardarNoPreludio'
import { Botao } from '../grimorio/Botao'

/**
 * "GUARDAR NO PRELÚDIO" (28/12/2026), na ficha do boneco sem página: um clique cria a página do personagem com o nome, a
 * imagem e a ficha que ele já tem. Quem faz é `preludio/mesa/guardarNoPreludio.ts`, que só baixa com o clique. Depois a
 * linha vira a do boneco com página, com o que aconteceu e o Desfazer.
 */

const NAO_BAIXOU = 'Esta parte do programa não carregou. Feche o aplicativo, abra de novo e tente outra vez.'

/** Só o último, e só desta sessão. Numa loja, e não no componente: abrir uma parte da ficha desmonta a linha, e o Desfazer sumiria. */
type UltimoGuardado = { readonly tokenId: string } & (
  | { readonly t: 'guardando' }
  | { readonly t: 'recusado'; readonly motivo: string }
  | { readonly t: 'feito'; readonly verbeteId: string; readonly frase: string; readonly desfazer: () => Promise<Desfeito> }
  | { readonly t: 'desfeito'; readonly frase: string }
)
const useUltimoGuardado = create<{ ultimo: UltimoGuardado | null }>()(() => ({ ultimo: null }))
const lembrar = (ultimo: UltimoGuardado) => useUltimoGuardado.setState({ ultimo })

/** O segundo clique de um duplo cai no botão que tomou o lugar do primeiro: não conta. */
export const umClique = (fazer: () => void) => (evento: MouseEvent) => {
  if (evento.detail <= 1) fazer()
}

async function guardar(tokenId: string): Promise<void> {
  if (useUltimoGuardado.getState().ultimo?.t === 'guardando') return
  lembrar({ tokenId, t: 'guardando' })
  const guardado = await import('../../preludio/mesa/guardarNoPreludio').then(
    ({ guardarNoPreludio }) => guardarNoPreludio(tokenId),
    (): GuardadoNoPreludio => ({ ok: false, motivo: NAO_BAIXOU }),
  )
  lembrar(guardado.ok ? { tokenId, t: 'feito', verbeteId: guardado.verbeteId, frase: guardado.frase, desfazer: guardado.desfazer } : { tokenId, t: 'recusado', motivo: guardado.motivo })
}

interface GuardarNoPreludioProps {
  readonly tokenId: string
  /** O clique foi nesta tela: o foco segue para o botão que toma o lugar deste. */
  readonly aoClicar: () => void
  readonly ref: Ref<HTMLButtonElement>
}

export function GuardarNoPreludio({ tokenId, aoClicar, ref }: GuardarNoPreludioProps) {
  const ultimo = useUltimoGuardado((estado) => estado.ultimo)
  const deste = ultimo?.tokenId === tokenId ? ultimo : null
  const guardando = ultimo?.t === 'guardando'
  return (
    <div className="lb-pino-ligado lb-boneco-no-preludio" role="group" aria-label="Página no Prelúdio">
      <div className="lb-boneco-no-preludio__quem">
        <div className="lb-pino-ligado__de">No Prelúdio</div>
        <div className="lb-pino-ligado__caminho">Sem página</div>
      </div>
      <Botao
        ref={ref}
        variante="fantasma"
        tamanho="p"
        disabled={guardando}
        onClick={umClique(() => {
          aoClicar()
          void guardar(tokenId)
        })}
      >
        {deste?.t === 'guardando' ? 'Guardando…' : 'Guardar no Prelúdio'}
      </Botao>
      {deste?.t === 'recusado' && (
        <p className="lb-boneco-no-preludio__frase" role="alert">
          {deste.motivo}
        </p>
      )}
      {(deste?.t === 'desfeito' || deste?.t === 'feito') && (
        <p className="lb-boneco-no-preludio__frase" role="status">
          {deste.frase}
        </p>
      )}
    </div>
  )
}

/** O Desfazer e o que aconteceu, enquanto o boneco ainda aponta para a página que nasceu dele. */
export function DepoisDeGuardar({ tokenId, verbeteId, aoClicar }: { readonly tokenId: string; readonly verbeteId: string; readonly aoClicar: () => void }) {
  const ultimo = useUltimoGuardado((estado) => estado.ultimo)
  if (ultimo?.t !== 'feito' || ultimo.tokenId !== tokenId || ultimo.verbeteId !== verbeteId) return null
  const desfazer = async () => {
    aoClicar()
    const { ok, frase } = await ultimo.desfazer()
    lembrar(ok ? { tokenId, t: 'desfeito', frase } : { ...ultimo, frase })
  }
  return (
    <>
      <Botao variante="fantasma" tamanho="p" aria-label="Desfazer o Guardar no Prelúdio" onClick={umClique(() => void desfazer())}>
        Desfazer
      </Botao>
      <p className="lb-boneco-no-preludio__frase" role="status">
        {ultimo.frase}
      </p>
    </>
  )
}
