import { useId, useState } from 'react'
import { viewportCenterWorld } from '../../pixi/world'
import { corDoPano, CREME_DO_LUGAR, TINTAS_DO_LUGAR } from '../../regras/lugares/cores'
import { LETRAS_DO_NOME, NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { PRESO } from '../../regras/lugares/cadeado'
import { SEM_ESPACO } from '../../regras/lugares/montar'
import { lugaresVivos, nomeEscrito } from '../../regras/lugares/vivos'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import { useAdventureStore } from '../../stores/adventureStore'
import { TETO_DA_SEMENTE_DO_LUGAR, useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import type { LugarFeito } from '../../stores/mapa/fatiaDosLugares'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import { CORES_DO_LUGAR, TIPOS_DE_LUGAR, type EntradaDoLugar, type GenteDoLugar, type LugarNoMapa, type TamanhoDoLugar } from '../../types/mapa/lugares'
import { Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { CollapsibleSection } from '../CollapsibleSection'
import { MiniaturaDoLugar } from './MiniaturaDoLugar'
import '../cidade/cidade.css'
import './lugares.css'

/**
 * LUGARES PRONTOS (P61): um lugar de passeio inteiro num clique, no terreno livre mais perto do meio da tela. Um Ctrl+Z tira tudo. Embaixo, os
 * que já estão no mapa: o nome da placa, ir até lá, refazer e tirar.
 */

const TAMANHOS: readonly { readonly id: TamanhoDoLugar; readonly nome: string }[] = [{ id: 'pequeno', nome: 'Pequeno' }, { id: 'medio', nome: 'Médio' }, { id: 'grande', nome: 'Grande' }]
const ENTRADAS: readonly { readonly id: EntradaDoLugar; readonly nome: string }[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À esquerda' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À direita' }]
const GENTES: readonly { readonly id: GenteDoLugar; readonly nome: string }[] = [{ id: 'nenhuma', nome: 'Ninguém' }, { id: 'pouca', nome: 'Pouca' }, { id: 'media', nome: 'Média' }, { id: 'cheia', nome: 'Cheio' }]

/** O meio do que o mestre está vendo, em px de mundo. */
function meioDaTela(): { x: number; y: number } {
  const quadro = document.querySelector('.lb-editor__canvas')
  return viewportCenterWorld(useMapStore.getState().camera, quadro?.clientWidth ?? window.innerWidth, quadro?.clientHeight ?? window.innerHeight)
}

/** A primeira zona de uso Parque da cidade desta cena: o passeio segue os horários dela. */
function zonaDoParque(): string | undefined {
  const { map } = useMapStore.getState()
  return cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
}

const irAte = ({ x, y, largura, altura, piso = 0 }: LugarNoMapa): void => {
  useAdventureStore.getState().goToPointNoPiso(null, { x: x + largura / 2, y: y + altura / 2 }, piso)
}

/** O recado de um gesto; o lugar que nasceu longe da tela é mostrado. */
function contar(feito: LugarFeito | 'semEspaco' | null, pronto: string): string {
  if (feito === null) return PRESO
  if (feito === 'semEspaco') return SEM_ESPACO
  irAte(feito.lugar)
  return [pronto, ...feito.avisos].join(' ')
}

export function LugaresProntos() {
  const { escolhas, nome, pedido, mudar, nomear, sortearOutra } = useFerramentaDosLugares()
  const lugares = useMapStore((s) => lugaresVivos(s.map))
  const [recado, setRecado] = useState('')
  const [idDaSemente, idDoNome] = [useId(), useId()]
  function por(): void {
    const zona = zonaDoParque()
    const feito = useMapStore.getState().porLugar(escolhas, meioDaTela(), { ...(nome.trim() === '' ? {} : { nome: nome.trim() }), ...(zona === undefined ? {} : { zona }) })
    setRecado(contar(feito, `${NOME_DO_TIPO[escolhas.tipo]} no mapa. Ctrl+Z tira tudo.`))
    // O próximo do mesmo tipo já sai diferente.
    if (feito !== null && feito !== 'semEspaco') {
      sortearOutra()
      nomear('')
    }
  }
  return (
    <CollapsibleSection id="lugares-prontos" title="Lugares prontos" defaultOpen={false} headingLevel={3} lazy openRequest={pedido} contagem={lugares?.length}>
      <div className="lb-field">
        <GrupoDeEscolha
          rotulo="Lugar"
          className="lb-lugares__cartoes"
          opcaoClassName="lb-lugares__cartao"
          opcoes={TIPOS_DE_LUGAR.map((tipo) => ({ valor: tipo, nome: NOME_DO_TIPO[tipo] }))}
          valor={escolhas.tipo}
          aoEscolher={(tipo) => mudar({ tipo })}
          desenhar={(tipo) => <><MiniaturaDoLugar tipo={tipo} /><span>{NOME_DO_TIPO[tipo]}</span></>}
        />
      </div>
      <Escolha rotulo="Tamanho" opcoes={TAMANHOS} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudar({ tamanho })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">
          Cor
          <output>{TINTAS_DO_LUGAR[escolhas.cor].nome}</output>
        </p>
        <GrupoDeEscolha
          rotulo="Cor"
          className="lb-lugares__cores"
          opcaoClassName="lb-cidade-cor"
          opcoes={CORES_DO_LUGAR.map((cor) => ({ valor: cor, nome: TINTAS_DO_LUGAR[cor].nome }))}
          valor={escolhas.cor}
          aoEscolher={(cor) => mudar({ cor })}
          desenhar={(cor) => <span className="lb-cidade-cor__tons"><span style={{ background: corDoPano(cor) }} /><span style={{ background: CREME_DO_LUGAR }} /></span>}
        />
      </div>
      <Escolha rotulo="Entrada" opcoes={ENTRADAS} valor={escolhas.entrada} aoEscolher={(entrada) => mudar({ entrada })} />
      <Escolha rotulo="Gente visitando" opcoes={GENTES} valor={escolhas.gente} aoEscolher={(gente) => mudar({ gente })} />
      <div className="lb-field">
        <label className="lb-label" htmlFor={idDoNome}>Nome na placa</label>
        <input id={idDoNome} className="lb-input" type="text" autoComplete="off" maxLength={LETRAS_DO_NOME} placeholder="Sorteado com a semente" value={nome} onChange={(evento) => nomear(evento.target.value)} />
      </div>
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
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={por}>Pôr aqui</button>
      <p className="lb-field__hint">Nasce no terreno livre mais perto do meio da tela. O que já está no mapa fica como está.</p>
      <p className="lb-field__hint" role="status">{recado}</p>
      {lugares !== undefined && lugares.length > 0 && (
        <ul className="lb-lugares__lista" aria-label="Lugares neste mapa">
          {lugares.map((lugar) => <LugarDoMapa key={lugar.id} lugar={lugar} dizer={setRecado} />)}
        </ul>
      )}
    </CollapsibleSection>
  )
}

function LugarDoMapa({ lugar, dizer }: { readonly lugar: LugarNoMapa; readonly dizer: (recado: string) => void }) {
  // Sem a placa no mapa não há nome para mudar: a linha diz que lugar é.
  const escrito = useMapStore((s) => nomeEscrito(s.map, lugar))
  const nome = escrito === null || escrito === '' ? NOME_DO_TIPO[lugar.tipo] : escrito
  const { refazerLugar, tirarLugar, renomearLugar, lugarMexido } = useMapStore.getState()
  const [pergunta, setPergunta] = useState(false)
  function refazer(): void {
    setPergunta(false)
    // Cada Refazer sorteia outro arranjo, no mesmo terreno e com as mesmas escolhas.
    dizer(contar(refazerLugar(lugar.id, { semente: Math.floor(Math.random() * TETO_DA_SEMENTE_DO_LUGAR) }, zonaDoParque()), `${nome} de novo, com outro arranjo.`))
  }
  return (
    <li className="lb-lugares__item">
      {escrito === null ? (
        <p className="lb-lugares__sem-placa">{nome}</p>
      ) : (
        <input className="lb-input" type="text" aria-label={`Nome de ${NOME_DO_TIPO[lugar.tipo]}`} maxLength={LETRAS_DO_NOME} value={escrito} onChange={(evento) => renomearLugar(lugar.id, evento.target.value)} />
      )}
      {pergunta ? (
        <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Refazer ${nome}`}>
          <p className="lb-field__hint">Você mudou algo neste lugar, e refazer apaga essas mudanças.</p>
          <div className="lb-lugares__botoes">
            <button type="button" className="lb-btn" onClick={refazer}>Refazer assim mesmo</button>
            <button type="button" className="lb-btn" autoFocus onClick={() => setPergunta(false)}>Deixar</button>
          </div>
        </div>
      ) : (
        <div className="lb-lugares__botoes">
          <button type="button" className="lb-btn" aria-label={`Ir até ${nome}`} onClick={() => irAte(lugar)}>Ir</button>
          <button type="button" className="lb-btn" aria-label={`Refazer ${nome}`} onClick={() => (lugarMexido(lugar.id) ? setPergunta(true) : refazer())}>Refazer</button>
          <button type="button" className="lb-btn" aria-label={`Tirar ${nome}`} onClick={() => dizer(tirarLugar(lugar.id) ? `${nome} saiu do mapa. Ctrl+Z traz de volta.` : PRESO)}>Tirar</button>
        </div>
      )}
    </li>
  )
}
