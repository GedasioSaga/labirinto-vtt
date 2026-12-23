/**
 * "AVISAR QUE DÁ PARA USAR" na ficha do objeto que se aciona e da alavanca (23/12/2026): nada, um contorno de luz, uma seta
 * ou os dois. Mostra o que vale agora; mexer grava a escolha desta peça, que vence a da página Cena. Sem evento ligado não
 * há o que avisar, e no lugar dos controles fica o que falta fazer.
 */
import { useRef } from 'react'
import { AVISO_NOVO, escolhaDoAviso, semAvisoPorque, type PecaComAviso, type SemAvisoPorque } from '../../regras/avisoDeUso'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { AvisoDeUso } from '../../types/mapa/avisoDeUso'
import { CampoSeg } from '../grimorio/CampoSeg'
import { AvisoDeUsoCampos, DESENHOS_DO_AVISO } from './AvisoDeUsoCampos'

const TEXTOS = {
  titulo: 'Avisar que dá para usar',
  nada: 'Nada',
  semEvento: 'Ligue um evento acima. Depois escolha aqui se os jogadores veem um contorno de luz, uma seta ou os dois.',
  sobreNada: 'Os jogadores não veem nada de diferente: só quem procura descobre.',
  seguindo: 'Seguindo a página Cena. Mexer aqui muda só este.',
  propria: 'Escolha só deste: vence a da página Cena.',
  seguir: 'Seguir a Cena',
  usado: 'Um jogador já usou: o aviso sumiu.',
  mostrar: 'Mostrar de novo',
} as const

const SEM_AVISO: Record<Exclude<SemAvisoPorque, 'semEvento'>, string> = {
  oculta: 'Agora não aparece: com “Oculto para jogadores” ligado, eles não ficam sabendo que isto existe.',
  ocultaNoEditor: 'Agora não aparece: com “Oculto no editor” ligado, os jogadores também não veem isto.',
  soOMestre: 'Agora não aparece: só o mestre aciona, e os jogadores não ficam sabendo que há evento.',
  gasto: 'Agora não aparece: o evento já se gastou e não faz mais nada.',
}

const OPCOES = [{ valor: 'nada' as const, rotulo: TEXTOS.nada }, ...DESENHOS_DO_AVISO]

export function AvisoDeUsoDaPeca({ acionavel }: { acionavel: AcionavelDoMapa }) {
  const objeto = useMapStore((s) => (acionavel.tipo === 'objeto' ? s.map.props.find((p) => p.id === acionavel.id) : undefined))
  const pino = useMapStore((s) => (acionavel.tipo === 'pino' ? s.map.pins.find((p) => p.id === acionavel.id) : undefined))
  const daCena = useMapStore((s) => s.map.avisosDeUso)
  // "Nada" e de volta: a cor e a distância escolhidas voltam junto.
  const ultimo = useRef<AvisoDeUso>(daCena ?? AVISO_NOVO)
  const alvo: PecaComAviso | null = objeto !== undefined ? { tipo: 'objeto', peca: objeto } : pino !== undefined ? { tipo: 'pino', peca: pino } : null
  if (alvo === null) return null

  const porque = semAvisoPorque(alvo)
  if (porque === 'semEvento') {
    return (
      <div className="lb-field" data-aviso-de-uso="">
        <span className="lb-field__title">{TEXTOS.titulo}</span>
        <p className="lb-field__hint">{TEXTOS.semEvento}</p>
      </div>
    )
  }

  const { mudarAvisoDeUso, mostrarAvisoDeNovo } = useMapStore.getState()
  const propria = alvo.peca.avisoDeUso
  const aviso = escolhaDoAviso(propria, daCena)
  const mudar = (novo: AvisoDeUso, juntar?: string) => mudarAvisoDeUso(acionavel, novo, juntar)
  const escolher = (jeito: AvisoDeUso['jeito']) => {
    if (aviso.jeito !== 'nada') ultimo.current = aviso
    mudar(jeito === 'nada' ? { jeito } : { ...ultimo.current, jeito })
  }
  return (
    <div className="lb-field lb-aviso-de-uso" data-aviso-de-uso="">
      <CampoSeg rotulo={TEXTOS.titulo} opcoes={OPCOES} valor={aviso.jeito} onChange={escolher} />
      {porque !== null && <p className="lb-field__hint">{SEM_AVISO[porque]}</p>}
      {aviso.jeito === 'nada' && porque === null && <p className="lb-field__hint">{TEXTOS.sobreNada}</p>}
      {daCena !== undefined && (
        <div className="lb-aviso-de-uso__linha">
          <p className="lb-field__hint">{propria === undefined ? TEXTOS.seguindo : TEXTOS.propria}</p>
          {propria !== undefined && (
            <button type="button" className="lb-btn lb-btn--ghost" onClick={() => mudarAvisoDeUso(acionavel, null)}>
              {TEXTOS.seguir}
            </button>
          )}
        </div>
      )}
      {aviso.jeito !== 'nada' && aviso.someDepois === true && alvo.peca.avisoUsado === true && (
        <div className="lb-aviso-de-uso__linha">
          <p className="lb-field__hint" role="status">
            {TEXTOS.usado}
          </p>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => mostrarAvisoDeNovo(acionavel)}>
            {TEXTOS.mostrar}
          </button>
        </div>
      )}
      {aviso.jeito !== 'nada' && <AvisoDeUsoCampos aviso={aviso} mudar={mudar} dono={acionavel.id} />}
    </div>
  )
}
