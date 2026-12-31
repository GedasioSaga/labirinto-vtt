import { useId, useState } from 'react'
import { viewportCenterWorld } from '../../pixi/world'
import { corDaTinta, TINTAS_DA_INDUSTRIA } from '../../regras/dieselpunk/cores'
import { corDoPano, CREME_DO_LUGAR, TINTAS_DO_LUGAR } from '../../regras/lugares/cores'
import { LETRAS_DO_NOME, NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { oQuePrende } from '../../regras/lugares/cadeado'
import { SEM_ESPACO } from '../../regras/lugares/montar'
import { trensNele } from '../../regras/lugares/tirar'
import { lugaresVivos, nomeEscrito } from '../../regras/lugares/vivos'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import { useAdventureStore } from '../../stores/adventureStore'
import { TETO_DA_SEMENTE_DO_LUGAR, useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import type { LugarFeito } from '../../stores/mapa/fatiaDosLugares'
import { contarEGravar } from '../../stores/mapa/levasNaTela'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import { CORES_DO_LUGAR, ehDoDieselpunk, ehDoFrostpunk, temEstado, TIPOS_DE_LUGAR, TIPOS_DO_DIESELPUNK, TIPOS_DO_FROSTPUNK, type EntradaDoLugar, type EscolhasDoLugar, type GenteDoLugar, type LugarNoMapa, type TamanhoDoLugar, type TipoDeLugar } from '../../types/mapa/lugares'
import { Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { CollapsibleSection } from '../CollapsibleSection'
import { EscolhasDaIndustria, EstadoELuz, NOME_DA_HORA, NOME_DO_ESTADO } from './EscolhasDaIndustria'
import { EscolhasDoFrostpunk, EstadoNeveELuz, NOME_DA_NEVE, NOME_DO_ESTADO_NO_FRIO } from './EscolhasDoFrostpunk'
import { MiniaturaDoLugar } from './MiniaturaDoLugar'
import '../cidade/cidade.css'
import './lugares.css'

/**
 * LUGARES PRONTOS (P61): um lugar inteiro num clique, de passeio, do dieselpunk ou do frostpunk, no terreno livre mais perto do meio da tela. Um Ctrl+Z tira
 * tudo. Embaixo, os que já estão no mapa: o nome da placa, ir até lá, refazer e tirar; os dos outros temas também trocam o estado e a luz.
 */

const TAMANHOS: readonly { readonly id: TamanhoDoLugar; readonly nome: string }[] = [{ id: 'pequeno', nome: 'Pequeno' }, { id: 'medio', nome: 'Médio' }, { id: 'grande', nome: 'Grande' }]
const ENTRADAS: readonly { readonly id: EntradaDoLugar; readonly nome: string }[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À esquerda' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À direita' }]
const GENTES: readonly { readonly id: GenteDoLugar; readonly nome: string }[] = [{ id: 'nenhuma', nome: 'Ninguém' }, { id: 'pouca', nome: 'Pouca' }, { id: 'media', nome: 'Média' }, { id: 'cheia', nome: 'Cheio' }]
const COM_GENTE = 'O lugar ficou como estava: há jogadores no trem dele.'

type Tema = 'passeio' | 'dieselpunk' | 'frostpunk'
const TEMAS: readonly { readonly id: Tema; readonly nome: string }[] = [{ id: 'passeio', nome: 'Passeio' }, { id: 'dieselpunk', nome: 'Dieselpunk' }, { id: 'frostpunk', nome: 'Frostpunk' }]
const TIPOS_DO_TEMA: Readonly<Record<Tema, readonly TipoDeLugar[]>> = { passeio: TIPOS_DE_LUGAR, dieselpunk: TIPOS_DO_DIESELPUNK, frostpunk: TIPOS_DO_FROSTPUNK }
const temaDoTipo = (tipo: TipoDeLugar): Tema => (ehDoDieselpunk(tipo) ? 'dieselpunk' : ehDoFrostpunk(tipo) ? 'frostpunk' : 'passeio')
/** O que fica do lado da cor na amostra: o creme da lona, o concreto da faixa ou a neve. */
const AO_LADO_DA_COR: Readonly<Record<Tema, string>> = { passeio: CREME_DO_LUGAR, dieselpunk: '#8f8c80', frostpunk: '#dce5ec' }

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
function contar(feito: LugarFeito | 'semEspaco' | 'comGente' | null, tipo: TipoDeLugar, pronto: string): string {
  if (feito === null) return oQuePrende(tipo)
  if (feito === 'comGente') return COM_GENTE
  if (feito === 'semEspaco') return SEM_ESPACO
  irAte(feito.lugar)
  return [pronto, ...feito.avisos].join(' ')
}

export function LugaresProntos() {
  const { escolhas, nome, pedido, mudar, nomear, sortearOutra } = useFerramentaDosLugares()
  const lugares = useMapStore((s) => lugaresVivos(s.map))
  const [recado, setRecado] = useState('')
  const [idDaSemente, idDoNome] = [useId(), useId()]
  const tema = temaDoTipo(escolhas.tipo)
  const industria = temEstado(escolhas.tipo)
  const tintas = industria ? TINTAS_DA_INDUSTRIA : TINTAS_DO_LUGAR
  function por(): void {
    const [zona, alvo] = [zonaDoParque(), meioDaTela()]
    const dados = { ...(nome.trim() === '' ? {} : { nome: nome.trim() }), ...(zona === undefined ? {} : { zona }) }
    void contarEGravar(() => useMapStore.getState().adiantarLugar(escolhas, alvo, dados), () => {
      const feito = useMapStore.getState().porLugar(escolhas, alvo, dados, true)
      setRecado(contar(feito, escolhas.tipo, `${NOME_DO_TIPO[escolhas.tipo]} no mapa. Ctrl+Z tira tudo.`))
      // O próximo do mesmo tipo já sai diferente.
      if (feito !== null && feito !== 'semEspaco') {
        sortearOutra()
        nomear('')
      }
    })
  }
  return (
    <CollapsibleSection id="lugares-prontos" title="Lugares prontos" defaultOpen={false} headingLevel={3} lazy openRequest={pedido} contagem={lugares?.length}>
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
      <Escolha rotulo="Tamanho" opcoes={TAMANHOS} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudar({ tamanho })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">
          Cor
          <output>{tintas[escolhas.cor].nome}</output>
        </p>
        <GrupoDeEscolha
          rotulo="Cor"
          className="lb-lugares__cores"
          opcaoClassName="lb-cidade-cor"
          opcoes={CORES_DO_LUGAR.map((cor) => ({ valor: cor, nome: tintas[cor].nome }))}
          valor={escolhas.cor}
          aoEscolher={(cor) => mudar({ cor })}
          desenhar={(cor) => <span className="lb-cidade-cor__tons"><span style={{ background: industria ? corDaTinta(cor) : corDoPano(cor) }} /><span style={{ background: AO_LADO_DA_COR[tema] }} /></span>}
        />
      </div>
      <Escolha rotulo="Entrada" opcoes={ENTRADAS} valor={escolhas.entrada} aoEscolher={(entrada) => mudar({ entrada })} />
      <Escolha rotulo={industria ? 'Gente de fundo' : 'Gente visitando'} opcoes={GENTES} valor={escolhas.gente} aoEscolher={(gente) => mudar({ gente })} />
      {tema === 'dieselpunk' && <EscolhasDaIndustria escolhas={escolhas} mudar={mudar} />}
      {tema === 'frostpunk' && <EscolhasDoFrostpunk escolhas={escolhas} mudar={mudar} />}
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

interface Pedido {
  readonly muda: Partial<EscolhasDoLugar>
  readonly pronto: string
}

function LugarDoMapa({ lugar, dizer }: { readonly lugar: LugarNoMapa; readonly dizer: (recado: string) => void }) {
  // Sem a placa no mapa não há nome para mudar: a linha diz que lugar é.
  const escrito = useMapStore((s) => nomeEscrito(s.map, lugar))
  const nome = escrito === null || escrito === '' ? NOME_DO_TIPO[lugar.tipo] : escrito
  const { adiantarRefazer, refazerLugar, tirarLugar, renomearLugar, lugarMexido } = useMapStore.getState()
  /** O que ele pediu e espera a resposta, porque refazer apaga o que ele mudou à mão. */
  const [pergunta, setPergunta] = useState<Pedido | null>(null)
  function fazer({ muda, pronto }: Pedido): void {
    setPergunta(null)
    const zona = zonaDoParque()
    void contarEGravar(() => adiantarRefazer(lugar.id, muda, zona), () => dizer(contar(refazerLugar(lugar.id, muda, zona, true), lugar.tipo, pronto)))
  }
  const pedir = (pedido: Pedido): void => (lugarMexido(lugar.id) ? setPergunta(pedido) : fazer(pedido))
  // Cada Refazer sorteia outro arranjo, no mesmo terreno e com as mesmas escolhas. Trocar o estado, a neve ou a luz fica com o mesmo arranjo.
  const outroArranjo = (): void => pedir({ muda: { semente: Math.floor(Math.random() * TETO_DA_SEMENTE_DO_LUGAR) }, pronto: `${nome} de novo, com outro arranjo.` })
  const gelado = ehDoFrostpunk(lugar.tipo)
  const trocar = ({ estado, hora, neve }: Partial<EscolhasDoLugar>): void => {
    const muda = { ...(estado === undefined ? {} : { estado }), ...(hora === undefined ? {} : { hora }), ...(neve === undefined ? {} : { neve }) }
    const oQue = estado !== undefined ? (gelado ? NOME_DO_ESTADO_NO_FRIO : NOME_DO_ESTADO)[estado] : hora !== undefined ? NOME_DA_HORA[hora] : neve !== undefined ? `Neve: ${NOME_DA_NEVE[neve]}` : ''
    pedir({ muda, pronto: `${nome}: ${oQue}, com o mesmo arranjo.` })
  }
  function tirar(): void {
    const trens = trensNele(useMapStore.getState().map, lugar).doMestre.length
    const comQue = trens === 0 ? '' : trens === 1 ? ', com o trem que você pôs na linha dele' : `, com os ${trens} trens que você pôs nas linhas dele`
    dizer({ saiu: `${nome} saiu do mapa${comQue}. Ctrl+Z traz de volta.`, cadeado: oQuePrende(lugar.tipo), comGente: COM_GENTE }[tirarLugar(lugar.id)])
  }
  return (
    <li className="lb-lugares__item">
      {escrito === null ? (
        <p className="lb-lugares__sem-placa">{nome}</p>
      ) : (
        <input className="lb-input" type="text" aria-label={`Nome de ${NOME_DO_TIPO[lugar.tipo]}`} maxLength={LETRAS_DO_NOME} value={escrito} onChange={(evento) => renomearLugar(lugar.id, evento.target.value)} />
      )}
      {pergunta !== null ? (
        <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Refazer ${nome}`}>
          <p className="lb-field__hint">Você mudou algo neste lugar, e refazer apaga essas mudanças.</p>
          <div className="lb-lugares__botoes">
            <button type="button" className="lb-btn" onClick={() => fazer(pergunta)}>Refazer assim mesmo</button>
            <button type="button" className="lb-btn" autoFocus onClick={() => setPergunta(null)}>Deixar</button>
          </div>
        </div>
      ) : (
        <div className="lb-lugares__botoes">
          <button type="button" className="lb-btn" aria-label={`Ir até ${nome}`} onClick={() => irAte(lugar)}>Ir</button>
          <button type="button" className="lb-btn" aria-label={`Refazer ${nome}`} onClick={outroArranjo}>Refazer</button>
          <button type="button" className="lb-btn" aria-label={`Tirar ${nome}`} onClick={tirar}>Tirar</button>
        </div>
      )}
      {temEstado(lugar.tipo) && pergunta === null && (
        <div role="group" aria-label={gelado ? `Estado, neve e luz de ${nome}` : `Estado e luz de ${nome}`}>
          {gelado ? <EstadoNeveELuz escolhas={lugar} mudar={trocar} /> : <EstadoELuz escolhas={lugar} mudar={trocar} />}
        </div>
      )}
    </li>
  )
}
