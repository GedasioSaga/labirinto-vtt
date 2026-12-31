import { useEffect, useMemo, useRef } from 'react'
import { corDoTetoOuPadrao, jaEAForma, MODELO_PADRAO_DO_TETO, type ModeloDoTeto } from '../../lib/telhado/paletas'
import { formaQueCabe, materialDaForma } from '../../regras/telhado/catalogo'
import { lerPlanta } from '../../regras/telhado/planta'
import { sortearTelhado, telhadoPronto, TELHADOS_PRONTOS } from '../../regras/telhado/prontos'
import { useMapStore } from '../../stores/mapStore'
import { FORMAS_DO_TELHADO, type FormaDoTelhado as Forma } from '../../types/mapa/telhados'
import { corAoTrocarDeModelo } from '../EstiloDoTelhado'
import { CampoSeg } from '../grimorio/CampoSeg'
import { pedirMiniatura } from './miniaturas'
import * as R from './rotulosDoTelhado'
import './telhado.css'

/**
 * A FORMA DO TELHADO da sala: os telhados prontos, o Sortear, a volta ao de fábrica e os 16 cartões, cada um com o próprio
 * desenho na cor de agora. O cartão da forma que não cabe diz no que ela vira; a escolhida diz também por quê.
 */
export function FormaDoTelhado({ salaId }: { salaId: string }) {
  const sala = useMapStore((s) => s.map.regions.find((r) => r.id === salaId))
  const grade = useMapStore((s) => s.map.grid)
  const mudarTelhado = useMapStore((s) => s.mudarTelhado)
  const vestirTelhado = useMapStore((s) => s.vestirTelhado)
  const telhadoDeFabrica = useMapStore((s) => s.telhadoDeFabrica)
  const pontos = sala?.points
  const planta = useMemo(() => (pontos === undefined || pontos.length < 3 ? null : lerPlanta(pontos)), [pontos])
  if (sala?.room === undefined || planta === null) return null

  const { room } = sala
  const modelo = room.modeloDoTeto ?? MODELO_PADRAO_DO_TETO
  const cor = corDoTetoOuPadrao(modelo, room.corDoTeto)
  const semForma = jaEAForma(modelo) ? modelo : undefined
  const escolhida = room.telhado?.forma ?? 'quatroAguas'
  const cabe = formaQueCabe(escolhida, planta, grade)
  const deFabrica = room.telhado === undefined && room.modeloDoTeto === undefined && room.corDoTeto === undefined && room.chamine !== true

  return (
    <div className="lb-forma-do-telhado">
      <div className="gr-campo" role="group" aria-label={R.PRONTOS}>
        <span className="gr-campo__rot">{R.PRONTOS}</span>
        <div className="gr-chips">
          {TELHADOS_PRONTOS.map((nome) => (
            <button key={nome} type="button" className="gr-chip" onClick={() => vestirTelhado(salaId, telhadoPronto(nome, planta))}>
              {R.NOME_DO_PRONTO[nome]}
            </button>
          ))}
        </div>
        <div className="lb-forma-do-telhado__acoes">
          <button type="button" className="gr-bt gr-bt--p" onClick={() => vestirTelhado(salaId, sortearTelhado(planta, grade, Math.random))}>
            {R.SORTEAR}
          </button>
          <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" disabled={deFabrica} onClick={() => telhadoDeFabrica(salaId)}>
            {R.DE_FABRICA}
          </button>
        </div>
      </div>
      <CampoSeg<Forma>
        rotulo={R.FORMA}
        forma="grade"
        opcoes={FORMAS_DO_TELHADO.map((valor) => {
          const material = materialDaForma(valor, semForma === undefined ? modelo : MODELO_PADRAO_DO_TETO)
          const aqui = formaQueCabe(valor, planta, grade)
          return {
            valor,
            rotulo: R.NOME_DA_FORMA[valor],
            icone: <DesenhoDaForma forma={valor} modelo={material} cor={corAoTrocarDeModelo(modelo, cor, material)} vira={aqui.motivo === undefined ? null : R.viraOutra(aqui.forma)} />,
          }
        })}
        valor={semForma === undefined ? escolhida : undefined}
        // A cúpula e a lona são materiais: sair delas pede a forma mesmo quando é a de fábrica.
        onChange={(forma) => mudarTelhado(salaId, { forma })}
      />
      <p className="gr-nota" role="status" hidden={semForma === undefined && cabe.motivo === undefined}>
        {semForma !== undefined ? R.JA_E_A_FORMA[semForma] : cabe.motivo === undefined ? '' : R.entrouOutra(cabe.motivo, cabe.forma)}
      </p>
    </div>
  )
}

function DesenhoDaForma({ forma, modelo, cor, vira }: { forma: Forma; modelo: ModeloDoTeto; cor: string; vira: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    // Sem 2D (jsdom nos testes): o cartão fica com o nome, sem desenho.
    const g = canvas === null || typeof ImageData === 'undefined' ? null : canvas.getContext('2d')
    if (canvas === null || g === null) return
    return pedirMiniatura(forma, modelo, cor, (imagem) => {
      canvas.width = imagem.largura
      canvas.height = imagem.altura
      g.putImageData(new ImageData(new Uint8ClampedArray(imagem.pixels), imagem.largura, imagem.altura), 0, 0)
    })
  }, [forma, modelo, cor])
  return (
    <span className="lb-forma-do-telhado__desenho" data-vira={vira ?? undefined} aria-hidden="true">
      <canvas ref={ref} />
    </span>
  )
}
