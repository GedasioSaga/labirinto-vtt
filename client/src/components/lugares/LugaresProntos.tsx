import { useEffect, useId } from 'react'
import { LETRAS_DO_NOME, NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { lugaresVivos } from '../../regras/lugares/vivos'
import { TETO_DA_SEMENTE_DO_LUGAR, useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import { pegarOLugar, porOLugar } from '../../stores/lugares/fazerOLugar'
import { meioDaTela } from '../../stores/lugares/naTela'
import { useMapStore } from '../../stores/mapStore'
import { ehCena } from '../../types/mapa/lugares'
import { Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { CollapsibleSection } from '../CollapsibleSection'
import { CamposDoLugar } from './CamposDoLugar'
import { CartaoDoLugar } from './CartaoDoLugar'
import { MiniaturaDoLugar } from './MiniaturaDoLugar'
import { TEMAS, temaDoTipo, TIPOS_DO_TEMA } from './temas'
import '../cidade/cidade.css'
import './lugares.css'

/**
 * LUGARES PRONTOS (P61): um lugar inteiro num clique, de passeio, do dieselpunk ou do frostpunk, ou uma cena pronta, onde ele apontar ou no terreno livre mais perto do meio da tela. Um Ctrl+Z tira
 * tudo. Embaixo, os que já estão no mapa, cada um com o cartão dele (`CartaoDoLugar.tsx`).
 */
export function LugaresProntos() {
  const { escolhas, nome, pedido, atendido, recado, mudar, nomear, sortearOutra, atender } = useFerramentaDosLugares()
  const lugares = useMapStore((s) => lugaresVivos(s.map))
  const [idDaSemente, idDoNome] = [useId(), useId()]
  const tema = temaDoTipo(escolhas.tipo)
  const cena = ehCena(escolhas.tipo)
  useEffect(atender, [pedido, atender])
  return (
    <CollapsibleSection id="lugares-prontos" title="Lugares prontos" defaultOpen={false} headingLevel={3} lazy openRequest={atendido} contagem={lugares?.length}>
      <Escolha rotulo="Tema" opcoes={TEMAS} valor={tema} aoEscolher={(novo) => mudar({ tipo: TIPOS_DO_TEMA[novo][0] })} />
      <div className="lb-field">
        <GrupoDeEscolha
          rotulo="Lugar"
          className="lb-lugares__cartoes"
          opcaoClassName="lb-lugares__cartao"
          opcoes={TIPOS_DO_TEMA[tema].map((tipo) => ({ valor: tipo, nome: NOME_DO_TIPO[tipo] }))}
          valor={escolhas.tipo}
          aoEscolher={(tipo) => mudar({ tipo })}
          desenhar={(tipo) => <><MiniaturaDoLugar tipo={tipo} /><span>{NOME_DO_TIPO[tipo]}</span></>}
        />
      </div>
      <CamposDoLugar escolhas={escolhas} mudar={mudar} />
      <div className="lb-field">
        <label className="lb-label" htmlFor={idDoNome}>{cena ? 'Nome na lista' : 'Nome na placa'}</label>
        <input id={idDoNome} className="lb-input" type="text" autoComplete="off" maxLength={LETRAS_DO_NOME} placeholder={cena ? NOME_DO_TIPO[escolhas.tipo] : 'Sorteado com a semente'} value={nome} onChange={(evento) => nomear(evento.target.value)} />
      </div>
      {!cena && (
        <div className="lb-field">
          <label className="lb-label" htmlFor={idDaSemente}>Semente</label>
          <div className="lb-lugares__semente">
            <input
              id={idDaSemente}
              className="lb-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={escolhas.semente}
              onChange={(evento) => mudar({ semente: Number(evento.target.value.replace(/[^0-9]/g, '').slice(0, String(TETO_DA_SEMENTE_DO_LUGAR - 1).length)) })}
            />
            <button type="button" className="lb-btn" onClick={sortearOutra}>Sortear</button>
          </div>
          <p className="lb-field__hint">O mesmo número repete o mesmo lugar, com as mesmas escolhas.</p>
        </div>
      )}
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={pegarOLugar}>Pôr no mapa</button>
      <p className="lb-field__hint">A sombra dele anda com o mouse: clique onde ele vai ficar. Vermelha, não cabe ali. O que já está no mapa fica como está.</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => void porOLugar(meioDaTela())}>Pôr no lugar livre mais perto</button>
      <p className="lb-field__hint" role="status">{recado}</p>
      {lugares !== undefined && lugares.length > 0 && (
        <ul className="lb-lugares__lista" aria-label="Lugares neste mapa">
          {lugares.map((lugar) => <CartaoDoLugar key={lugar.id} lugar={lugar} />)}
        </ul>
      )}
    </CollapsibleSection>
  )
}
