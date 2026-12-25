import type { CSSProperties } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { ModeloDeMaquina } from '../tipos'
import { urlDaMaquina } from './imagens'
import { ALTURA_DO_QUADRO, LARGURA_DO_QUADRO, medidaDaParte, VISUAL_DA_MAQUINA, type ParteDaMaquina, type QuedaDaMaquina } from './maquinas'
import { useImagensDaMaquina } from './useImagensDaMaquina'
import './curvas.css'
import './maquinas.css'

/**
 * A ARTE DE UM VISUAL DE MÁQUINA: a base pintada, as partes que se mexem ao resolver, as luzes e a inscrição gravada na
 * placa. Só desenha: quem diz que resolveu é a classe do quadro (`is-resolvido`, `is-abrindo`), como nos modelos em SVG.
 * Pelo túnel as imagens podem demorar: até a última responder, o quadro diz que está carregando, em vez de aparecer com
 * um buraco. A que falhou some, e o aviso fica.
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
    ...(parte.de === undefined ? undefined : { '--qmq-de': parte.de }),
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
      className={classes('qmq-parte', parte.acende === true && 'qmq-parte--acende', parte.soma === true && 'qmq-parte--soma')}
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
  const chegada = useImagensDaMaquina(modelo)
  const semBase = chegada?.falharam.has('base') === true
  const arte = (
    <div className={chegada === null || semBase ? 'qpz__arte qmq is-carregando' : 'qpz__arte qmq'} data-maquina={modelo} aria-hidden="true">
      <img className="qmq-base" src={urlDaMaquina(modelo, 'base') ?? undefined} alt="" draggable={false} fetchPriority="high" />
      {visual.quedas?.map((queda) => queda.naFrente !== true && <Queda key={queda.id} modelo={modelo} queda={queda} />)}
      {visual.partes.map((parte) => chegada?.falharam.has(parte.id) !== true && <Parte key={parte.id} modelo={modelo} parte={parte} />)}
      {visual.quedas?.map((queda) => queda.naFrente === true && <Queda key={queda.id} modelo={modelo} queda={queda} />)}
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
  if (chegada?.falharam.size === 0) return arte
  return (
    <>
      {arte}
      <p key={chegada === null ? 'espera' : 'falha'} className="qmq-aviso" role="status">
        {chegada === null ? 'Carregando a imagem.' : `${semBase ? 'A imagem' : 'Uma parte da imagem'} não carregou. Os encaixes funcionam assim mesmo.`}
      </p>
    </>
  )
}

/** O que a máquina solta (a água, a farinha): uma folha de riscos que cai sem emenda dentro do vão. */
function Queda({ modelo, queda }: { modelo: ModeloDeMaquina; queda: QuedaDaMaquina }) {
  const src = urlDaMaquina(modelo, queda.id)
  if (src === null) return null
  const [x, y, largura, altura] = queda.vao
  const { atrasoMs, passoMs, voltas } = queda
  const ritmo: EstiloComVariaveis = {
    ...(atrasoMs === undefined ? undefined : { '--qmq-queda-atraso': `${atrasoMs}ms` }),
    ...(passoMs === undefined ? undefined : { '--qmq-queda-passo': `${passoMs}ms` }),
    ...(voltas === undefined ? undefined : { '--qmq-queda-voltas': `${voltas}` }),
  }
  return (
    <span className={queda.desfaz === true ? 'qmq-vao qmq-agua qmq-agua--desfaz' : 'qmq-vao qmq-agua'} style={{ left: emX(x), top: emY(y), width: emX(largura), height: emY(altura), ...ritmo }}>
      <span className="qmq-agua__queda" style={{ backgroundImage: `url(${src})` }} />
    </span>
  )
}

/**
 * A luz do fim, por cima dos encaixes: as peças que os jogadores puseram se acendem junto com a sala. Em faixas, cada
 * pedaço mostra só a sua parte da mesma imagem.
 */
export function LuzDoFimDaMaquina({ modelo }: { modelo: ModeloDeMaquina }) {
  const { fim } = VISUAL_DA_MAQUINA[modelo]
  const src = fim === undefined ? null : urlDaMaquina(modelo, 'luz')
  if (fim === undefined || src === null) return null
  const faixas = fim.faixas ?? [{ ate: LARGURA_DO_QUADRO, atrasoMs: fim.atrasoMs }]
  return (
    <div className="qmq-fim" aria-hidden="true">
      {faixas.map((faixa, i) => {
        const de = i === 0 ? 0 : faixas[i - 1].ate
        return <span key={faixa.ate} className="qmq-fim__faixa" style={{ backgroundImage: `url(${src})`, clipPath: faixas.length === 1 ? undefined : `inset(0 ${emX(LARGURA_DO_QUADRO - faixa.ate)} 0 ${emX(de)})`, animationDelay: `${faixa.atrasoMs}ms`, animationDuration: `${fim.duraMs}ms` }} />
      })}
    </div>
  )
}
