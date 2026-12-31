import { useState } from 'react'
import { Acoes, Botao } from '../../../components/grimorio/Botao'
import { comLugarEmTodos, quemRecebeOLugar } from '../../../regras/pinos/lugarNoPino'
import { useMapStore } from '../../../stores/mapStore'

const pinos = (n: number): string => (n === 1 ? '1 pino' : `${n} pinos`)

/** "USAR ISTO EM TODOS": pergunta na própria linha o que vai junto, diz em quantos pinos deste mapa, e volta com um Ctrl+Z. */
export function UsarEmTodos({ pinId }: { pinId: string }) {
  const [perguntando, setPerguntando] = useState(false)
  const [feito, setFeito] = useState<number | null>(null)
  const comTudo = useMapStore((s) => quemRecebeOLugar(s.map, pinId, true).length)
  const soJeito = useMapStore((s) => quemRecebeOLugar(s.map, pinId, false).length)
  const aplicar = (comAAnimacao: boolean, quantos: number): void => {
    useMapStore.getState().mudarPinosNoMapa((map) => comLugarEmTodos(map, pinId, comAAnimacao))
    setPerguntando(false)
    setFeito(quantos)
  }
  if (comTudo + soJeito === 0) return <p className="gr-nota">Quando outro pino deste mapa tiver imagem, estas escolhas podem ir para ele também.</p>
  return (
    <div className="lb-em-todos">
      {perguntando ? (
        <>
          <p className="gr-nota">O que vai para os outros pinos deste mapa? A linha escrita em cada um fica como está.</p>
          <Acoes coluna>
            <Botao tamanho="p" disabled={soJeito === 0} onClick={() => aplicar(false, soJeito)}>
              Só as escolhas ({pinos(soJeito)})
            </Botao>
            <Botao tamanho="p" disabled={comTudo === 0} onClick={() => aplicar(true, comTudo)}>
              As escolhas e a animação ({pinos(comTudo)})
            </Botao>
            <Botao tamanho="p" variante="fantasma" onClick={() => setPerguntando(false)}>
              Cancelar
            </Botao>
          </Acoes>
        </>
      ) : (
        <Botao
          tamanho="p"
          onClick={() => {
            setFeito(null)
            setPerguntando(true)
          }}
        >
          Usar isto em todos
        </Botao>
      )}
      <p className="gr-nota" role="status">
        {feito !== null && `Pronto em ${pinos(feito)}. Ctrl+Z desfaz.`}
      </p>
    </div>
  )
}
