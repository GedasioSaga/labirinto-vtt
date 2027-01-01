import { useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { escalaDoClique, escalaNaGrade, grausDaMao } from '../../regras/conjunto/gesto'
import { caixaDoConjunto, ESCALAS, meioDoGiro, type GestoDoConjunto } from '../../regras/conjunto/transformar'
import { useMapStore } from '../../stores/mapStore'
import { useSombraDoLugar } from '../../stores/sombraDoLugarStore'
import { BarrinhaNoMapa, Canto, Girar, Maior, Menor, Virar } from '../barrinhaNoMapa/BarrinhaNoMapa'
import { noMundo, useCamera, useCanvasDoMapa } from '../sobreOMapa'
import './conjunto.css'

/**
 * VÁRIAS PEÇAS ESCOLHIDAS (01/01/2027): o contorno do conjunto, os quatro cantos que o aumentam e a barrinha que o gira. No arrasto só o contorno muda; as
 * peças mudam ao soltar, num Ctrl+Z só. É tela por cima do mapa: não entra na imagem exportada nem em nada que a jogadora recebe.
 */
export function ConjuntoNoMapa() {
  const varias = useMapStore((s) => s.activeTool === 'select' && s.selection.length > 1)
  const sombra = useSombraDoLugar((s) => s.naMao !== null)
  return varias && !sombra ? <Conjunto /> : null
}

const PARADO: Omit<GestoDoConjunto, 'parado'> = { graus: 0, escala: 1 }
/** O canto que se puxa e o que fica parado, em partes da caixa. */
const CANTOS: readonly { readonly nome: string; readonly puxa: Ponto; readonly cursor: string }[] = [
  { nome: 'de cima à esquerda', puxa: [0, 0], cursor: 'nwse-resize' }, { nome: 'de cima à direita', puxa: [1, 0], cursor: 'nesw-resize' },
  { nome: 'de baixo à direita', puxa: [1, 1], cursor: 'nwse-resize' }, { nome: 'de baixo à esquerda', puxa: [0, 1], cursor: 'nesw-resize' },
]

function Conjunto() {
  const map = useMapStore((s) => s.map)
  const escolhidos = useMapStore((s) => s.selection)
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const [gesto, setGesto] = useState<GestoDoConjunto | null>(null)
  const caixa = useMemo(() => caixaDoConjunto(map, escolhidos), [map, escolhidos])
  if (caixa === null || alvo === null || alvo.parentElement === null || camera === null) return null

  const { grid } = map
  const { minX, minY, maxX, maxY } = caixa
  const { transformarEscolhidos } = useMapStore.getState()
  const mostrar = (novo: GestoDoConjunto): (() => void) => {
    setGesto(novo)
    return () => transformarEscolhidos(novo)
  }
  const largar = (): void => setGesto(null)
  const aoGirar = (angulo: number): GestoDoConjunto => {
    const graus = grausDaMao(angulo)
    return { ...PARADO, parado: meioDoGiro(caixa, graus, grid), graus }
  }
  const aoClique = (sentido: 1 | -1): void => transformarEscolhidos({ ...PARADO, parado: { x: minX, y: minY }, escala: escalaDoClique(caixa, sentido, grid) })
  const onde = (evento: { readonly clientX: number; readonly clientY: number }): Ponto | null => {
    const p = noMundo(alvo, evento)
    return p === null ? null : [p.x / grid, p.y / grid]
  }
  const emCasas: Caixa = [minX / grid, minY / grid, maxX / grid, maxY / grid]
  const meio: Ponto = [(emCasas[0] + emCasas[2]) / 2, (emCasas[1] + emCasas[3]) / 2]

  const { escala, graus, parado } = gesto ?? { ...PARADO, parado: { x: minX, y: minY } }
  const k = Math.max(ESCALAS[0], Math.min(ESCALAS[1], escala))
  const [x, y] = [parado.x + (minX - parado.x) * k, parado.y + (minY - parado.y) * k]
  const contorno: CSSProperties = {
    width: (maxX - minX) * k * camera.escala, height: (maxY - minY) * k * camera.escala,
    transformOrigin: `${(parado.x - x) * camera.escala}px ${(parado.y - y) * camera.escala}px`,
    transform: `translate(${camera.x + x * camera.escala}px, ${camera.y + y * camera.escala}px) rotate(${graus}deg)`,
  }
  return (
    <>
      {createPortal(
        <div className="lb-conjunto">
          <div className="lb-conjunto__contorno" style={contorno} data-mudando={gesto !== null || undefined}>
            {CANTOS.map(({ nome, puxa: [px, py], cursor }) => {
              const canto = { x: px === 0 ? minX : maxX, y: py === 0 ? minY : maxY }
              const fixo = { x: px === 0 ? maxX : minX, y: py === 0 ? maxY : minY }
              return (
                <Canto
                  key={nome}
                  nome={`Aumentar ou diminuir pelo canto ${nome}`}
                  estilo={{ left: `${px * 100}%`, top: `${py * 100}%`, cursor }}
                  onde={onde}
                  parado={false}
                  largar={largar}
                  levar={(de, ate, igual) => {
                    // O tanto que a mão andou na diagonal da caixa: o conjunto cresce sem entortar.
                    const [vx, vy] = [(canto.x - fixo.x) / grid, (canto.y - fixo.y) / grid]
                    const solta = 1 + ((ate[0] - de[0]) * vx + (ate[1] - de[1]) * vy) / (vx * vx + vy * vy || 1)
                    return mostrar({ ...PARADO, parado: fixo, escala: igual ? solta : escalaNaGrade(caixa, solta, grid) })
                  }}
                  pelaSeta={([sx, sy]) => transformarEscolhidos({ ...PARADO, parado: fixo, escala: escalaDoClique(caixa, sx * (px === 0 ? -1 : 1) + sy * (py === 0 ? -1 : 1) > 0 ? 1 : -1, grid) })}
                />
              )
            })}
          </div>
        </div>,
        alvo.parentElement,
      )}
      <BarrinhaNoMapa rotulo={`${escolhidos.length} peças escolhidas`} caixa={emCasas} grade={grid} andou={null} some={false}>
        {(noPonteiro) => (
          <>
            <Girar
              onde={noPonteiro}
              parado={false}
              meio={meio}
              largar={largar}
              girar={(angulo) => {
                const novo = aoGirar(angulo)
                return { mostrar: () => setGesto(novo), gravar: () => transformarEscolhidos(novo) }
              }}
            />
            <Virar aoClicar={() => transformarEscolhidos(aoGirar(Math.PI / 2))} />
            <Maior aoClicar={() => aoClique(1)} />
            <Menor aoClicar={() => aoClique(-1)} />
          </>
        )}
      </BarrinhaNoMapa>
    </>
  )
}
