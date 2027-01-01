import { useEffect, useRef, useState } from 'react'
import { oQuePrende } from '../../regras/lugares/cadeado'
import { LETRAS_DO_NOME, NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { trensNele } from '../../regras/lugares/tirar'
import { lugaresDeDentro, nomeEscrito } from '../../regras/lugares/vivos'
import { TETO_DA_SEMENTE_DO_LUGAR, useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import { COM_GENTE, levarOLugar, refazerOLugar, trocarOLugar } from '../../stores/lugares/fazerOLugar'
import { irAte } from '../../stores/lugares/naTela'
import { useMapStore } from '../../stores/mapStore'
import { ehCena, type EscolhasDoLugar, type LugarNoMapa } from '../../types/mapa/lugares'
import { CamposDoLugar, escolhasNaFrase } from './CamposDoLugar'

/**
 * O CARTÃO DE UM LUGAR DO MAPA: o nome, ir até ele, mudar, refazer e tirar. Aberto, ele tem as mesmas escolhas de antes de pôr, e cada uma vale na
 * hora. A cor e a gente trocam sem refazer; o resto refaz, e pergunta antes quando isso desfaz algo que o mestre mudou.
 */

/** A régua parada por este tempo vale como um pedido: refazer a cada número encheria o Ctrl+Z. */
const ESPERA_DA_REGUA_MS = 400

interface Pergunta {
  readonly frase: string
  readonly sim: string
  readonly fazer: () => void
}

/** "3 coisas", ou nenhum número quando não dá para contar. */
const oQueEleMudou = (quantas: number | null): string => (quantas === null ? 'o que você mudou ou pôs nele' : `${quantas} ${quantas === 1 ? 'coisa' : 'coisas'} que você mudou ou pôs nele`)

const emLista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })
/** Sem a placa no mapa, ou com ela em branco, o lugar atende pelo tipo. */
const nomeDele = (escrito: string | null, { tipo }: LugarNoMapa): string => (escrito === null || escrito === '' ? NOME_DO_TIPO[tipo] : escrito)

export function CartaoDoLugar({ lugar }: { readonly lugar: LugarNoMapa }) {
  // Sem a placa no mapa não há nome para mudar: a linha diz que lugar é.
  const escrito = useMapStore((s) => nomeEscrito(s.map, lugar))
  const nome = nomeDele(escrito, lugar)
  const aberto = useFerramentaDosLugares((s) => s.escolhido === lugar.id)
  const { escolher, dizer } = useFerramentaDosLugares.getState()
  const { tirarLugar, renomearLugar, pecasMexidas } = useMapStore.getState()
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  /** O que a régua mostra enquanto a mão ainda pode mexer nela. */
  const [naRegua, setNaRegua] = useState<Partial<EscolhasDoLugar>>({})
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const item = useRef<HTMLLIElement>(null)
  useEffect(() => () => clearTimeout(espera.current), [])
  useEffect(() => {
    if (aberto) item.current?.scrollIntoView({ block: 'nearest' })
  }, [aberto])

  function perguntarSe(quantas: number | null, pede: Pergunta): void {
    if (quantas === 0) pede.fazer()
    else setPergunta(pede)
  }
  function refazer(muda: Partial<EscolhasDoLugar>, comoComeca: string, pronto: string): void {
    const quantas = pecasMexidas(lugar.id, false, muda)
    perguntarSe(quantas, {
      frase: `${comoComeca} “${nome}” e desfaz ${oQueEleMudou(quantas)}.`,
      sim: 'Refazer assim mesmo',
      fazer: () => {
        setPergunta(null)
        void refazerOLugar(lugar.id, lugar.tipo, muda, pronto)
      },
    })
  }
  /** Cada Refazer sorteia outro arranjo, no mesmo terreno e com as mesmas escolhas. A cena pronta tem um só, e volta a ele. */
  const refazerDeNovo = (): void =>
    ehCena(lugar.tipo)
      ? refazer({}, 'Refazer põe de novo', `${nome} de novo, como nasceu.`)
      : refazer({ semente: Math.floor(Math.random() * TETO_DA_SEMENTE_DO_LUGAR) }, 'Refazer sorteia outro arranjo para', `${nome} de novo, com outro arranjo.`)
  const refazerMudando = (muda: Partial<EscolhasDoLugar>): void => refazer(muda, 'Mudar isto refaz', `${nome}: ${escolhasNaFrase(lugar.tipo, muda)}.`)
  function trocar({ cor, gente }: Partial<EscolhasDoLugar>): void {
    const muda = { ...(cor === undefined ? {} : { cor }), ...(gente === undefined ? {} : { gente }) }
    const quantas = gente === undefined ? 0 : pecasMexidas(lugar.id, true)
    perguntarSe(quantas, {
      frase: `Trocar a gente põe outras áreas de gente em “${nome}” e desfaz ${quantas === null ? 'o que você mudou nelas' : `o que você mudou em ${quantas}`}.`,
      sim: 'Trocar assim mesmo',
      fazer: () => {
        setPergunta(null)
        if (!trocarOLugar(lugar.id, lugar.tipo, muda, `${nome}: ${escolhasNaFrase(lugar.tipo, muda)}.`)) refazerMudando(muda)
      },
    })
  }
  function mudar(muda: Partial<EscolhasDoLugar>): void {
    clearTimeout(espera.current)
    const pedido = { ...naRegua, ...muda }
    if ('chamines' in muda || 'calor' in muda) {
      setNaRegua(pedido)
      espera.current = setTimeout(() => {
        setNaRegua({})
        refazerMudando(pedido)
      }, ESPERA_DA_REGUA_MS)
      return
    }
    setNaRegua({})
    if (Object.keys(pedido).every((campo) => campo === 'cor' || campo === 'gente')) trocar(pedido)
    else refazerMudando(pedido)
  }
  /** Levar refaz o lugar no canto novo: o que o mestre mudou nele não vai junto, e a pergunta vem antes de pegar. */
  function levar(): void {
    const quantas = pecasMexidas(lugar.id, false, {})
    perguntarSe(quantas, {
      frase: `Levar põe “${nome}” de novo no outro canto e desfaz ${oQueEleMudou(quantas)}.`,
      sim: 'Levar assim mesmo',
      fazer: () => {
        setPergunta(null)
        levarOLugar(lugar.id, nome)
      },
    })
  }
  function tirar(): void {
    const { map } = useMapStore.getState()
    const trens = trensNele(map, lugar).doMestre.length
    const comQuem = [...lugaresDeDentro(map, lugar).map((l) => nomeDele(nomeEscrito(map, l), l)), ...(trens === 0 ? [] : [trens === 1 ? 'o trem que você pôs na linha dele' : `os ${trens} trens que você pôs nas linhas dele`])]
    dizer({ saiu: `${nome} saiu do mapa${comQuem.length === 0 ? '' : `, com ${emLista.format(comQuem)}`}. Ctrl+Z traz de volta.`, cadeado: oQuePrende(lugar.tipo), comGente: COM_GENTE }[tirarLugar(lugar.id)])
  }
  return (
    <li ref={item} className="lb-lugares__item" data-escolhido={aberto || undefined} aria-current={aberto || undefined}>
      {escrito === null ? (
        <p className="lb-lugares__sem-placa">{nome}</p>
      ) : (
        <input className="lb-input" type="text" aria-label={`Nome de ${NOME_DO_TIPO[lugar.tipo]}`} maxLength={LETRAS_DO_NOME} value={escrito} onChange={(evento) => renomearLugar(lugar.id, evento.target.value)} />
      )}
      {!aberto && <p className="lb-lugares__resumo">{escolhasNaFrase(lugar.tipo, lugar)}</p>}
      {pergunta !== null ? (
        <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Mudar ${nome}`}>
          <p>{pergunta.frase}</p>
          <div className="lb-lugares__botoes">
            <button type="button" className="lb-btn" onClick={pergunta.fazer}>{pergunta.sim}</button>
            <button type="button" className="lb-btn" autoFocus onClick={() => setPergunta(null)}>Deixar</button>
          </div>
        </div>
      ) : (
        <div className="lb-lugares__botoes lb-lugares__botoes--do-mapa">
          <button type="button" className="lb-btn" aria-label={`Ir até ${nome}`} onClick={() => irAte(lugar)}>Ir</button>
          <button type="button" className="lb-btn" aria-label={`Mudar ${nome}`} aria-expanded={aberto} onClick={() => escolher(aberto ? null : lugar.id)}>Mudar</button>
          <button type="button" className="lb-btn" aria-label={`Refazer ${nome}`} onClick={refazerDeNovo}>Refazer</button>
          <button type="button" className="lb-btn" aria-label={`Tirar ${nome}`} onClick={tirar}>Tirar</button>
          <button type="button" className="lb-btn lb-lugares__levar" aria-label={`Levar ${nome} para outro canto`} onClick={levar}>Levar para outro canto</button>
        </div>
      )}
      {aberto && (
        <div className="lb-lugares__campos" role="group" aria-label={`Escolhas de ${nome}`}>
          <CamposDoLugar escolhas={{ ...lugar, ...naRegua }} mudar={mudar} jaPosto />
        </div>
      )}
    </li>
  )
}
