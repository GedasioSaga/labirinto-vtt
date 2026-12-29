import { useEffect, useRef } from 'react'
import { nomeDoPiso } from '../../lib/pisos'
import { useMapStore } from '../../stores/mapStore'
import { useRevisaoDasFrestas } from '../../stores/revisaoDasFrestas'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { Nota } from '../grimorio/Nota'
import { ChevronDownIcon, ChevronUpIcon } from '../icons'
import './frestasDoMapa.css'

const TAMANHO_DA_SETA = 16

/** "1 fresta", "12 frestas". */
const frestas = (n: number): string => `${n} ${n === 1 ? 'fresta' : 'frestas'}`

/** O que a procura achou, em uma frase. */
function oQueAchou(achadas: number, ficam: number): string {
  if (achadas === 0) return ficam === 0 ? 'Nenhuma fresta neste mapa.' : 'Nenhuma fresta que dê para fechar neste mapa.'
  return `${frestas(achadas)} neste mapa. ${achadas === 1 ? 'Por ela' : 'Por elas'} passam a luz e a visão.`
}

/** Por que as outras não entram na conta: o mestre fecha à mão, se quiser. */
function porQueFicam(ficam: number): string {
  const quantas = ficam === 1 ? '1 vão pequeno fica como está' : `${ficam} vãos pequenos ficam como estão`
  return `${quantas}, em cinza no mapa: a parede dali é de Sala, de desenho ou da planta da casa, está travada, é curta demais, já está presa em outra, segura uma porta ou uma das duas é escondida dos jogadores.`
}

function textoDoBotao(marcadas: number, achadas: number): string {
  if (marcadas < achadas) return `Fechar ${marcadas} de ${achadas}`
  return achadas === 1 ? 'Fechar a fresta' : `Fechar as ${achadas}`
}

/**
 * FECHAR AS FRESTAS DESTE MAPA (28/12/2026), no fim da ficha da ferramenta Parede. O primeiro clique só procura e marca no mapa
 * (`pixi/frestasNoEditor.ts`); o mestre passa por elas, desliga as que não quer e fecha as outras num Ctrl+Z só.
 */
export function FrestasDoMapa() {
  const walls = useMapStore((s) => s.map.walls)
  const mapaId = useMapStore((s) => s.map.id)
  const { achado, atual, puladas, fechadas, procurar, irPara, pular, todas, fechar, sair } = useRevisaoDasFrestas()
  // O foco fica aqui quando o botão clicado some da tela.
  const caixa = useRef<HTMLDivElement>(null)

  // Outro mapa na tela, ou a ferramenta largada: a revisão acaba.
  useEffect(() => sair, [mapaId, sair])

  // Parede desenhada, puxada ou desfeita com a revisão aberta: a lista é a do mapa de agora.
  useEffect(() => {
    const revisao = useRevisaoDasFrestas.getState()
    if (revisao.paredes === null || revisao.paredes === walls) return
    if (revisao.achado === null) revisao.sair()
    else revisao.procurar()
  }, [walls])

  const abrir = (): void => {
    procurar()
    irPara(0)
    caixa.current?.focus()
  }

  if (achado === null) {
    return (
      <div className="lb-frestas" ref={caixa} tabIndex={-1}>
        <Botao largo onClick={abrir}>
          Fechar as frestas deste mapa
        </Botao>
        <Nota>Acha os cantos em que as paredes param a menos de 1/3 de casa uma da outra. Mostra antes de mexer.</Nota>
        <p className="lb-frestas__conta" role="status">
          {fechadas !== null && `${frestas(fechadas)} ${fechadas === 1 ? 'fechada' : 'fechadas'}. Ctrl+Z desfaz.`}
        </p>
      </div>
    )
  }

  const achadas = achado.frestas.length
  const marcadas = achadas - puladas.size
  const daVez = achado.frestas[atual]
  return (
    <div className="lb-frestas" ref={caixa} tabIndex={-1}>
      <p className="lb-frestas__conta" role="status">
        {oQueAchou(achadas, achado.ficam.length)}
      </p>
      {daVez !== undefined && (
        <>
          <div className="lb-frestas__passo">
            <Botao soIcone tamanho="p" className="lb-frestas__seta" aria-label="Fresta anterior" title="Fresta anterior" disabled={achadas < 2} onClick={() => irPara(atual - 1)}>
              <ChevronUpIcon size={TAMANHO_DA_SETA} />
            </Botao>
            <span aria-live="polite">
              {atual + 1} de {achadas} · {nomeDoPiso(daVez.piso)}
            </span>
            <Botao soIcone tamanho="p" className="lb-frestas__seta" aria-label="Próxima fresta" title="Próxima fresta" disabled={achadas < 2} onClick={() => irPara(atual + 1)}>
              <ChevronDownIcon size={TAMANHO_DA_SETA} />
            </Botao>
          </div>
          <CampoLiga rotulo="Fechar esta" ligado={!puladas.has(daVez.id)} onChange={(ligado) => pular(daVez.id, !ligado)} />
          {achadas > 1 && (
            <Botao tamanho="p" variante="fantasma" onClick={() => todas(marcadas < achadas)}>
              {marcadas < achadas ? 'Marcar todas' : 'Desmarcar todas'}
            </Botao>
          )}
        </>
      )}
      {achado.ficam.length > 0 && <Nota>{porQueFicam(achado.ficam.length)}</Nota>}
      <Acoes>
        {achadas > 0 && (
          <Botao
            variante="primario"
            disabled={marcadas === 0}
            onClick={() => {
              fechar()
              caixa.current?.focus()
            }}
          >
            {textoDoBotao(marcadas, achadas)}
          </Botao>
        )}
        <Botao
          onClick={() => {
            sair()
            caixa.current?.focus()
          }}
        >
          {achadas > 0 ? 'Cancelar' : 'Voltar'}
        </Botao>
      </Acoes>
    </div>
  )
}
