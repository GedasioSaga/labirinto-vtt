import { useId, useRef } from 'react'
import { abreEFechaLigado, passagemFechada, passagemQuebrada, segundosParaAbrir, somDaPassagem } from '../../regras/abreEFecha/estado'
import { DANO_DA_PASSAGEM, LETRAS_DA_CHAVE, SEGUNDOS_DA_PASSAGEM } from '../../regras/abreEFecha/tabela'
import { nomeDaPassagem } from '../../regras/abreEFecha/textos'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { MovidaPor } from '../aoAcionar/MovidaPor'
import { ControleParado } from '../controleParado/ControleParado'
import { Toggle } from '../Toggle'
import { ChaveDoAcervo } from './ChaveDoAcervo'

/**
 * "ABRE E FECHA" na ficha do objeto (ideia 8 do dono, 26/12/2026; regra em `regras/abreEFecha/`): o ÚNICO lugar que abre, fecha e diz
 * quem move a grade, a jaula e o portão. O seletor de Versão e o "Barra a passagem" saem de cena com ela ligada. A chave é um nome só:
 * digitado, ou tirado do Acervo por `ChaveDoAcervo.tsx`.
 */
export function AbreEFechaDoObjeto({ prop }: { prop: Prop }) {
  const mover = useMapStore((s) => s.moverPassagem)
  const mudar = useMapStore((s) => s.mudarPassagem)
  const consertar = useMapStore((s) => s.consertarPassagem)
  const ids = useId()
  const estado = useRef<HTMLDivElement>(null)
  const ligado = abreEFechaLigado(prop)
  const { trancado = false, chave = '', jogador = false, naoEmpurra = false, dano } = prop.abreEFecha ?? {}
  const fechada = passagemFechada(prop)
  const quebrada = passagemQuebrada(prop)
  const nome = nomeDaPassagem(prop)
  const segundos = segundosParaAbrir(prop)
  const som = Math.round(somDaPassagem(prop) * 100)
  const tempo = `${segundos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`
  return (
    <section className="lb-section">
      <Toggle label="Abre e fecha" checked={ligado} describedBy={`${ids}-liga`} onChange={(liga) => mudar(prop.id, { desligado: liga ? undefined : true })} />
      <p className="lb-field__hint" id={`${ids}-liga`}>
        {ligado ? 'Fechada, barra a passagem e deixa ver através. Aberta, deixa passar.' : 'Desligado, o objeto só enfeita.'}
      </p>
      {ligado && (
        <>
          <MovidaPor alvo={{ tipo: 'objeto', id: prop.id }} />
          <div className="lb-field" ref={estado}>
            <span className="lb-label" id={`${ids}-estado`}>
              Agora
            </span>
            <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-estado`}>
              {([
                ['Aberta', false],
                ['Fechada', true],
              ] as const).map(([rotulo, valor]) => (
                <button key={rotulo} type="button" role="radio" aria-checked={fechada === valor} disabled={quebrada} className="lb-seg__option" onClick={() => fechada !== valor && mover(prop.id)}>
                  {rotulo}
                </button>
              ))}
            </div>
            {quebrada && (
              <ControleParado botao="Consertar" aoResolver={() => consertar(prop.id)} controle={estado}>
                Arrombada: não fecha mais.
              </ControleParado>
            )}
          </div>
          <Toggle label="O jogador encostado move" checked={jogador} describedBy={`${ids}-jogador`} onChange={(liga) => mudar(prop.id, { jogador: liga ? true : undefined })} />
          <p className="lb-field__hint" id={`${ids}-jogador`}>
            {jogador ? `Encostado, ele lê “Abrir ${nome}” e move com a mão.` : 'Só você e a alavanca movem.'}
          </p>
          {jogador && (
            <>
              <Toggle label="Trancada" checked={trancado} describedBy={`${ids}-tranca`} onChange={(liga) => mudar(prop.id, { trancado: liga ? true : undefined })} />
              <p className="lb-field__hint" id={`${ids}-tranca`}>
                {trancado ? 'Quem tenta lê “Está trancado”. Você e a alavanca continuam abrindo.' : 'Abre na mão, sem chave.'}
              </p>
              {trancado && (
                <div className="lb-field">
                  <label className="lb-label" htmlFor={`${ids}-chave`}>
                    Abre com o item
                  </label>
                  <input
                    id={`${ids}-chave`}
                    className="lb-input"
                    type="text"
                    maxLength={LETRAS_DA_CHAVE}
                    placeholder="Chave da masmorra"
                    defaultValue={chave}
                    key={chave}
                    onBlur={(evento) => mudar(prop.id, { chave: evento.target.value })}
                    onKeyDown={(evento) => evento.key === 'Enter' && evento.currentTarget.blur()}
                  />
                  <p className="lb-field__hint">O nome igual ao da mochila. Vazio, só você e a alavanca abrem.</p>
                  <ChaveDoAcervo chave={chave} aoEscolher={(nome) => mudar(prop.id, { chave: nome })} />
                </div>
              )}
            </>
          )}
          <Toggle label="Empurra quem está embaixo" checked={!naoEmpurra} describedBy={`${ids}-empurra`} onChange={(liga) => mudar(prop.id, { naoEmpurra: liga ? undefined : true })} />
          <p className="lb-field__hint" id={`${ids}-empurra`}>
            {naoEmpurra ? 'Fecha por cima: quem está no vão fica preso nele.' : 'Ao fechar, a ficha no vão vai para o lado livre mais perto.'}
          </p>
          <Toggle label="Pergunta o dano" checked={dano !== undefined} describedBy={`${ids}-dano`} onChange={(liga) => mudar(prop.id, { dano: liga ? DANO_DA_PASSAGEM.padrao : undefined })} />
          <p className="lb-field__hint" id={`${ids}-dano`}>
            {dano === undefined ? 'Pegou alguém: sem dano.' : `Pegou alguém: a sua Caixa oferece “Dano ${dano}”. Nada sai sem o seu clique.`}
          </p>
          {dano !== undefined && (
            <Regua id={`${ids}-quanto`} rotulo="Dano" mostra={String(dano)} valor={dano} min={1} max={DANO_DA_PASSAGEM.maximo} passo={1} aoMudar={(valor) => mudar(prop.id, { dano: valor }, 'dano')} />
          )}
          <Regua id={`${ids}-tempo`} rotulo="Abre em" mostra={tempo} valor={segundos} min={SEGUNDOS_DA_PASSAGEM.minimo} max={SEGUNDOS_DA_PASSAGEM.maximo} passo={0.1} aoMudar={(valor) => mudar(prop.id, { segundos: valor }, 'segundos')} />
          <Regua id={`${ids}-som`} rotulo="Som" mostra={som === 0 ? 'mudo' : `${som}%`} valor={som} min={0} max={100} passo={5} aoMudar={(valor) => mudar(prop.id, { som: valor / 100 }, 'som')} />
        </>
      )}
    </section>
  )
}

interface ReguaProps {
  id: string
  rotulo: string
  mostra: string
  valor: number
  min: number
  max: number
  passo: number
  aoMudar: (valor: number) => void
}

function Regua({ id, rotulo, mostra, valor, min, max, passo, aoMudar }: ReguaProps) {
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{mostra}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={min} max={max} step={passo} value={valor} aria-valuetext={mostra} onChange={(evento) => aoMudar(Number(evento.target.value))} />
    </div>
  )
}

/** O resumo da seção fechada. */
export function resumoDoAbreEFecha(prop: Prop): string {
  if (!abreEFechaLigado(prop)) return 'Desligado'
  if (passagemQuebrada(prop)) return 'Arrombada'
  const estado = passagemFechada(prop) ? 'Fechada' : 'Aberta'
  return prop.abreEFecha?.trancado === true && prop.abreEFecha.jogador === true ? `${estado}, trancada` : estado
}
