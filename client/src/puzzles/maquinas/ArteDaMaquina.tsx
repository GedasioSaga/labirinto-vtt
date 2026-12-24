import { useState, type CSSProperties } from 'react'
import type { ModeloDeMaquina } from '../tipos'
import { urlDaMaquina } from './imagens'
import { ALTURA_DO_QUADRO, LARGURA_DO_QUADRO, medidaDaParte, VISUAL_DA_MAQUINA, type ParteDaMaquina } from './maquinas'
import './curvas.css'
import './maquinas.css'

/**
 * A ARTE DE UM VISUAL DE MÁQUINA: a base pintada, as partes que se mexem ao resolver, as luzes e a inscrição gravada na
 * placa. Só desenha: quem diz que resolveu é a classe do quadro (`is-resolvido`, `is-abrindo`), como nos modelos em SVG.
 * Pelo túnel a imagem pode demorar: até ela chegar, o quadro diz que está carregando, em vez de ficar preto.
 */

/** As variáveis que as regras do CSS leem. O TypeScript só conhece as propriedades de fábrica. */
type EstiloComVariaveis = CSSProperties & Record<`--qmq-${string}`, string>

const emX = (px: number, de = LARGURA_DO_QUADRO): string => `${((px / de) * 100).toFixed(3)}%`
const emY = (px: number, de = ALTURA_DO_QUADRO): string => `${((px / de) * 100).toFixed(3)}%`
const emCqw = (px: number): string => `${((px / LARGURA_DO_QUADRO) * 100).toFixed(3)}cqw`

/** A letra que cabe na placa: cada letra ocupa por volta de 0,56 da altura. */
const LARGURA_DA_LETRA = 0.56

function movimentoDaParte(parte: ParteDaMaquina): EstiloComVariaveis {
  return {
    '--qmq-vai': parte.vai ?? 'none',
    '--qmq-fim': parte.para ?? parte.vai ?? 'none',
    '--qmq-curva': `var(--qmq-curva-${parte.curva ?? 'trem'})`,
    '--qmq-dura': `${parte.duraMs ?? 0}ms`,
    '--qmq-atraso': `${parte.atrasoMs ?? 0}ms`,
  }
}

function Parte({ modelo, parte }: { modelo: ModeloDeMaquina; parte: ParteDaMaquina }) {
  const medida = medidaDaParte(modelo, parte.id)
  const src = urlDaMaquina(modelo, parte.id)
  if (medida === null || src === null) return null
  const [x, y, largura, altura, cx, cy] = medida
  const [vx, vy, vl, va] = parte.vao ?? [0, 0, LARGURA_DO_QUADRO, ALTURA_DO_QUADRO]
  const imagem = (
    <img
      src={src}
      alt=""
      draggable={false}
      className={parte.acende === true ? 'qmq-parte qmq-parte--acende' : 'qmq-parte'}
      data-parte={parte.id}
      style={{
        left: emX(x - vx, vl),
        top: emY(y - vy, va),
        width: emX(largura, vl),
        height: emY(altura, va),
        transformOrigin: `${emX(cx - x, largura)} ${emY(cy - y, altura)}`,
        ...movimentoDaParte(parte),
      }}
    />
  )
  if (parte.vao === undefined) return imagem
  return (
    <span className="qmq-vao" style={{ left: emX(vx), top: emY(vy), width: emX(vl), height: emY(va) }}>
      {imagem}
    </span>
  )
}

export function ArteDaMaquina({ modelo, inscricao }: { modelo: ModeloDeMaquina; inscricao: string }) {
  const visual = VISUAL_DA_MAQUINA[modelo]
  const placa = visual.inscricao
  const texto = inscricao.trim()
  const letra = Math.min(placa.letra, placa.largura / (Math.max(1, Array.from(texto).length) * LARGURA_DA_LETRA))
  const [chegada, setChegada] = useState<{ modelo: ModeloDeMaquina; pronta: boolean } | null>(null)
  // A imagem de outro modelo não conta: trocar o visual no editor volta a esperar.
  const daVez = chegada?.modelo === modelo ? chegada : null
  const arte = (
    <div className={daVez?.pronta === true ? 'qpz__arte qmq' : 'qpz__arte qmq is-carregando'} data-maquina={modelo} aria-hidden="true">
      <img
        className="qmq-base"
        src={urlDaMaquina(modelo, 'base') ?? undefined}
        alt=""
        draggable={false}
        fetchPriority="high"
        onLoad={() => setChegada({ modelo, pronta: true })}
        onError={() => setChegada({ modelo, pronta: false })}
      />
      {modelo === 'comporta' && <Agua src={urlDaMaquina('comporta', 'agua')} vao={visual.partes[0]?.vao} />}
      {visual.partes.map((parte) => (
        <Parte key={parte.id} modelo={modelo} parte={parte} />
      ))}
      {visual.luzes.map((luz, i) => (
        <span
          key={i}
          className="qmq-luz"
          style={{ left: emX(luz.x), top: emY(luz.y), width: emCqw(luz.raio * 2), background: `radial-gradient(circle closest-side, ${luz.cor}, transparent)`, animationDelay: `${luz.atrasoMs}ms` }}
        />
      ))}
      {texto !== '' && (
        <span className="qmq-inscricao" style={{ left: emX(placa.x), top: emY(placa.y), fontSize: emCqw(letra), color: placa.cor, textShadow: `0 0.09cqw 0 ${placa.brilho}` }}>
          {texto}
        </span>
      )}
    </div>
  )
  if (daVez?.pronta === true) return arte
  return (
    <>
      {arte}
      <p key={daVez === null ? 'espera' : 'falha'} className="qmq-aviso" role="status">
        {daVez === null ? 'Carregando a imagem.' : 'A imagem não carregou. Os encaixes funcionam assim mesmo.'}
      </p>
    </>
  )
}

/** A água que a comporta solta: uma folha de riscos que cai sem emenda atrás da grade, dentro do vão. */
function Agua({ src, vao }: { src: string | null; vao: ParteDaMaquina['vao'] }) {
  if (src === null || vao === undefined) return null
  const [x, y, largura, altura] = vao
  return (
    <span className="qmq-vao qmq-agua" style={{ left: emX(x), top: emY(y), width: emX(largura), height: emY(altura) }}>
      <span className="qmq-agua__queda" style={{ backgroundImage: `url(${src})` }} />
    </span>
  )
}
