/** MAIS ESCOLHAS, aba Aparência: a forma, a cor, o material, o ícone com busca, o tamanho e o que aparece embaixo. */
import { useState, type CSSProperties } from 'react'
import { FORMAS, IDS_DE_FORMA, IDS_DE_MATERIAL, MATERIAIS } from '../../regras/pinos/formas'
import { GRUPOS_DE_ICONES, ICONES, IDS_DE_ICONE, procurarIcones } from '../../regras/pinos/icones'
import { CORES_DO_PINO_NOVO, TAMANHO_DO_PINO } from '../../regras/pinos/intencoes'
import { comEstilo } from '../../regras/pinos/mudar'
import { corDaPeca } from '../../regras/pinos/vista'
import { useMeusPinos } from '../../stores/meusPinosStore'
import { useToastStore } from '../../stores/toastStore'
import type { Pin } from '../../types/map'
import type { FormaDoPino } from '../../types/mapa/pinosDeIntencao'
import { Bloco, BotaoDePino, Glifo, Liga, MiniDoPino, Traco, caraDe } from './pecas'

/** Cristal e brilho são só luz: não levam material. */
const COM_MATERIAL: ReadonlySet<FormaDoPino> = new Set(['alfinete', 'placa', 'bandeira', 'papel', 'runa', 'moeda', 'lacre'])

type ComCor = CSSProperties & { '--cor': string }
export const corDe = (cor: string): ComCor => ({ '--cor': cor })

export type MudarOPino = (muda: (pin: Pin) => Pin, chave?: string) => void

export function AparenciaDoPino({ pin, mudar }: { pin: Pin; mudar: MudarOPino }) {
  const [busca, setBusca] = useState('')
  const [cara, estilo] = [caraDe(pin), pin.estilo]
  if (cara === null || estilo === undefined) return null
  const cor = corDaPeca(pin)
  const tamanho = pin.escala ?? 1
  const daPaleta = CORES_DO_PINO_NOVO.includes(cor)
  const icone = (id: string) => (
    <button key={id} type="button" className="pn-icone" aria-label={ICONES[id].n} title={ICONES[id].n} aria-pressed={estilo.icone === id} onClick={() => mudar((p) => comEstilo(p, { icone: id, fotoNaCabeca: undefined }))}>
      <Glifo id={id} />
    </button>
  )
  const achados = busca.trim() === '' ? null : procurarIcones(busca)
  return (
    <>
      <div className="pn-previa">
        <div style={{ transform: `scale(${(0.55 + tamanho * 0.32).toFixed(2)})` }}>
          <MiniDoPino {...cara} lado={132} margem={6} />
        </div>
      </div>
      <Bloco nome="Forma">
        <div className="pn-formas">
          {IDS_DE_FORMA.map((forma) => (
            <button key={forma} type="button" className="pn-forma" aria-label={FORMAS[forma].nome} title={FORMAS[forma].nome} aria-pressed={estilo.forma === forma} onClick={() => mudar((p) => comEstilo(p, { forma }))}>
              <MiniDoPino {...cara} forma={forma} lado={58} margem={3} />
            </button>
          ))}
        </div>
      </Bloco>
      <Bloco nome="Cor">
        <div className="pn-cores">
          {CORES_DO_PINO_NOVO.map((c) => (
            <button key={c} type="button" className="pn-cor" aria-label={`Cor ${c}`} aria-pressed={cor === c} style={corDe(c)} onClick={() => mudar((p) => ({ ...p, cor: c }))} />
          ))}
          <label className="pn-cor pn-cor--livre" title="Qualquer cor" style={corDe(daPaleta ? 'transparent' : cor)} data-escolhida={daPaleta ? undefined : ''}>
            <Traco nome="mais" />
            <input type="color" aria-label="Qualquer cor" value={cor} onChange={(e) => mudar((p) => ({ ...p, cor: e.target.value }), `pino-cor:${pin.id}`)} />
          </label>
        </div>
      </Bloco>
      {COM_MATERIAL.has(estilo.forma) && (
        <Bloco nome="Material">
          <div className="pn-materiais">
            {IDS_DE_MATERIAL.map((material) => (
              <button key={material} type="button" className="pn-material" aria-pressed={estilo.material === material} onClick={() => mudar((p) => comEstilo(p, { material }))}>
                <MiniDoPino {...cara} material={material} lado={40} />
                <span>{MATERIAIS[material].nome}</span>
              </button>
            ))}
          </div>
        </Bloco>
      )}
      {estilo.forma !== 'brilho' && (
        <Bloco nome="Ícone">
          <div className="pn-busca">
            <Traco nome="busca" />
            <input className="pn-gr-texto" type="search" placeholder="Procurar: chave, fogo, barco" aria-label="Procurar ícone" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="pn-icones pn-rola">
            {achados === null ? (
              GRUPOS_DE_ICONES.map((grupo, i) => (
                <div key={grupo}>
                  <h4 className="pn-icones__grupo">{grupo}</h4>
                  <div className="pn-icones__grade">{IDS_DE_ICONE.filter((id) => ICONES[id].g === i).map(icone)}</div>
                </div>
              ))
            ) : achados.length > 0 ? (
              <div className="pn-icones__grade">{achados.map(icone)}</div>
            ) : (
              <p className="pn-gr-nota">Nenhum ícone para “{busca}”. Tente outra palavra ou use uma imagem sua.</p>
            )}
          </div>
          {pin.image !== null && <Liga rotulo="Usar a imagem no lugar do ícone" ligada={estilo.fotoNaCabeca === true} aoMudar={(v) => mudar((p) => comEstilo(p, { fotoNaCabeca: v ? true : undefined }))} />}
        </Bloco>
      )}
      <Bloco nome="Tamanho e nome">
        <label className="pn-gr-campo">
          <span className="pn-gr-campo__rot">Tamanho</span>
          <input
            className="pn-gr-faixa"
            type="range"
            min={TAMANHO_DO_PINO.minimo}
            max={TAMANHO_DO_PINO.maximo}
            step={TAMANHO_DO_PINO.passo}
            value={tamanho}
            onChange={(e) => mudar((p) => ({ ...p, escala: Number(e.target.value) }), `pino-tamanho:${pin.id}`)}
          />
        </label>
        <Liga rotulo="Nome embaixo do pino" ligada={estilo.semNome !== true} aoMudar={(v) => mudar((p) => comEstilo(p, { semNome: v ? undefined : true }))} />
        <Liga rotulo="Sombra no chão" ligada={estilo.semSombra !== true} aoMudar={(v) => mudar((p) => comEstilo(p, { semSombra: v ? undefined : true }))} />
        <Liga rotulo="Balança de leve" ligada={estilo.parado !== true} aoMudar={(v) => mudar((p) => comEstilo(p, { parado: v ? undefined : true }))} />
      </Bloco>
      <Bloco nome="Guardar para usar de novo">
        <p className="pn-gr-nota">Guarda a cara, as frases e quem vê. O nome, o texto e a imagem ficam só neste pino.</p>
        <BotaoDePino
          traco="estrela"
          onClick={() => {
            useMeusPinos.getState().guardar(pin, pin.nome ?? FORMAS[estilo.forma].nome)
            useToastStore.getState().push('info', 'Guardado na bandeja, em Meus pinos.')
          }}
        >
          Guardar em Meus pinos
        </BotaoDePino>
      </Bloco>
    </>
  )
}
