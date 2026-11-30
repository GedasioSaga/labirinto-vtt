import { useState, type CSSProperties } from 'react'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { IconeDaPeca } from '../../../puzzles/xadrez/TabuleiroDoXadrez'
import { POSICOES_PRONTAS } from '../../../puzzles/xadrez/prontas'
import {
  ACABAMENTOS_DO_XADREZ,
  conferirPosicao,
  LADO_DO_PASSO_DUPLO,
  LADO_DO_XADREZ_MAX,
  LADO_DO_XADREZ_MIN,
  lerRegras,
  lerXadrez,
  MARCAS_DO_XADREZ_MAX,
  MATE_ATE_MAX,
  MATE_MAX,
  NOME_DA_PECA,
  NOME_DO_ACABAMENTO,
  NOME_DO_OBJETIVO,
  nomeDaCasa,
  nomeDaPeca,
  OBJETIVOS_DO_XADREZ,
  PECAS_DO_XADREZ_MAX,
  posicaoDoJogo,
  TIPOS_DA_PECA,
  xadrezDaPronta,
  xadrezDoPuzzle,
} from '../../../puzzles/xadrez/xadrez'
import type { PecaDoXadrez, RegrasDoXadrez, TipoDaPeca, XadrezDoPuzzle } from '../../../puzzles/tipos'
import { CampoDoCastigoACada, Secao, type PropsDaSecao } from './comum'
import './gradeDoXadrez.css'

/**
 * A FICHA DO XADREZ COM REGRAS (29/11, 4ª leva): o objetivo, a posição pronta
 * de onde partir, o tamanho do tabuleiro, as peças de nogueira ou de pedra, a
 * grade de montar (o pincel põe e tira peças e marcas) e o castigo a cada N
 * lances. Embaixo, o que a busca diz: o mínimo de lances, ou por que a posição
 * não vale (aí o jogo usa a primeira pronta do objetivo até ela valer).
 */
type Pincel = 'branca' | 'preta' | 'marca' | 'apagar'

const OPCOES_DO_OBJETIVO = OBJETIVOS_DO_XADREZ.map((valor) => ({ valor, rotulo: NOME_DO_OBJETIVO[valor] }))
const OPCOES_DO_ACABAMENTO = ACABAMENTOS_DO_XADREZ.map((valor) => ({ valor, rotulo: NOME_DO_ACABAMENTO[valor] }))
const OPCOES_DO_LADO = Array.from({ length: LADO_DO_XADREZ_MAX - LADO_DO_XADREZ_MIN + 1 }, (_, i) => {
  const lado = LADO_DO_XADREZ_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
const OPCOES_DA_PECA = TIPOS_DA_PECA.map((valor) => ({ valor, rotulo: NOME_DA_PECA[valor].charAt(0).toUpperCase() + NOME_DA_PECA[valor].slice(1) }))

/** O tabuleiro noutro tamanho: cada peça e marca fica na mesma coluna e na mesma fileira contada de baixo (as brancas continuam embaixo); a que não cabe sai. */
function noTamanho(xadrez: XadrezDoPuzzle, novo: number): Pick<XadrezDoPuzzle, 'lado' | 'pecas' | 'marcas'> {
  const mover = (casa: number): number | null => {
    const x = casa % xadrez.lado
    const deBaixo = xadrez.lado - 1 - Math.floor(casa / xadrez.lado)
    return x >= novo || deBaixo >= novo ? null : (novo - 1 - deBaixo) * novo + x
  }
  const pecas = xadrez.pecas.flatMap((p) => {
    const casa = mover(p.casa)
    return casa === null ? [] : [{ ...p, casa }]
  })
  const marcas = xadrez.marcas.flatMap((m) => {
    const casa = mover(m.casa)
    return casa === null ? [] : [{ ...m, casa }]
  })
  return { lado: novo, pecas, marcas }
}

const OPCOES_DO_MATE_ATE = Array.from({ length: MATE_ATE_MAX - MATE_MAX + 1 }, (_, i) => ({ valor: String(MATE_MAX + i), rotulo: `${MATE_MAX + i} lances` }))

/**
 * As regras que ligam e desligam (30/11), cada uma com o que ela faz escrito
 * embaixo. A que não tem efeito nesta mesa fica apagada, com o porquê. Mexer
 * nelas recomeça a partida (a posição muda de forma) e a nota de baixo confere
 * de novo.
 */
function RegrasDaMesa({ xadrez, trocar }: { xadrez: XadrezDoPuzzle; trocar: (mudanca: Partial<XadrezDoPuzzle>) => void }) {
  const r = xadrez.regras ?? {}
  const mudarRegra = (chave: keyof RegrasDoXadrez, ligado: boolean) => trocar({ regras: lerRegras({ ...r, [chave]: ligado ? (chave === 'promocao' ? 'escolha' : true) : undefined }) })
  const pequeno = xadrez.lado < LADO_DO_PASSO_DUPLO
  return (
    <div className="gr-campo">
      <span className="gr-campo__rot">Regras desta mesa</span>
      <CampoLiga
        rotulo="Passo duplo do peão"
        ajuda={pequeno ? `Só a partir de ${LADO_DO_PASSO_DUPLO} x ${LADO_DO_PASSO_DUPLO}: no ${xadrez.lado} x ${xadrez.lado} o peão da segunda fileira chegaria direto ao fim.` : r.passoDuplo === true ? 'Da segunda fileira, o peão pode andar duas casas (as duas livres).' : 'O peão anda sempre uma casa.'}
        ligado={r.passoDuplo === true && !pequeno}
        disabled={pequeno}
        onChange={(ligado) => mudarRegra('passoDuplo', ligado)}
      />
      <CampoLiga
        rotulo="En passant"
        ajuda={r.passoDuplo !== true || pequeno ? 'Precisa do passo duplo ligado: é a captura do peão que passou ao lado no passo duplo.' : r.enPassant === true ? 'O peão captura o que passou ao lado dele no passo duplo, só no lance logo depois.' : 'Sem en passant: o passo duplo passa ao lado de graça.'}
        ligado={r.enPassant === true && r.passoDuplo === true && !pequeno}
        disabled={r.passoDuplo !== true || pequeno}
        onChange={(ligado) => mudarRegra('enPassant', ligado)}
      />
      <CampoLiga
        rotulo="Roque"
        ajuda={r.roque === true ? 'O rei na última fileira e a torre no canto, a 3 casas ou mais, contam como quem nunca andou: o rei anda duas casas para o lado da torre e ela pula para a casa que ele cruzou. Não vale com o rei em xeque, passando por casa atacada nem com peça no meio. Depois que um dos dois anda, acabou.' : 'Sem roque: o rei anda uma casa.'}
        ligado={r.roque === true}
        onChange={(ligado) => mudarRegra('roque', ligado)}
      />
      <CampoLiga
        rotulo="Promoção à escolha"
        ajuda={r.promocao === 'escolha' ? 'O peão que chega ao fim vira dama, torre, bispo ou cavalo, como o jogador escolher (as pretas também escolhem a melhor).' : 'O peão que chega ao fim vira dama.'}
        ligado={r.promocao === 'escolha'}
        onChange={(ligado) => mudarRegra('promocao', ligado)}
      />
      {xadrez.objetivo === 'marcas' && (
        <CampoLiga
          rotulo="As sentinelas andam"
          ajuda={r.sentinelasAndam === true ? 'Depois de cada lance do jogador, anda a sentinela que pode chegar mais perto da peça que ele mexeu, pela regra dela, sem capturar e sem parar numa marca. Se nenhuma chega mais perto, ficam.' : 'As sentinelas ficam paradas e guardam as casas que atacam.'}
          ligado={r.sentinelasAndam === true}
          onChange={(ligado) => mudarRegra('sentinelasAndam', ligado)}
        />
      )}
      {xadrez.objetivo === 'mate' && (
        <>
          <CampoSeg rotulo="Mate em até" opcoes={OPCOES_DO_MATE_ATE} valor={String(xadrez.mateAte ?? MATE_MAX)} onChange={(valor) => Number(valor) !== (xadrez.mateAte ?? MATE_MAX) && trocar({ mateAte: Number(valor) })} />
          <span className="gr-campo__rot">Até {MATE_MAX}, a busca confere qualquer posição. Em 4 e 5 ela tem um teto de tempo: posição com muitas peças sai como complexa demais, e aí é tirar peças ou voltar para {MATE_MAX}.</span>
        </>
      )}
    </div>
  )
}

export function SecaoXadrez({ puzzle, mudar }: PropsDaSecao) {
  const [pincel, setPincel] = useState<Pincel>('branca')
  const [tipo, setTipo] = useState<TipoDaPeca>('torre')
  const xadrez = xadrezDoPuzzle(puzzle)
  if (xadrez === null) return null
  const trocar = (mudanca: Partial<XadrezDoPuzzle>) =>
    mudar((atual) => {
      const antes = xadrezDoPuzzle(atual)
      if (antes === null) return atual
      return { ...atual, futuro: lerXadrez({ ...antes, ...mudanca }) ?? antes }
    })
  // Mexer à mão tira o nome da pronta (o `pronta` some do dado).
  const aMao = (mudanca: Partial<XadrezDoPuzzle>) =>
    mudar((atual) => {
      const antes = xadrezDoPuzzle(atual)
      if (antes === null) return atual
      const { pronta: _pronta, ...semPronta } = antes
      return { ...atual, futuro: lerXadrez({ ...semPronta, ...mudanca }) ?? antes }
    })
  const prontas = POSICOES_PRONTAS.filter((p) => p.objetivo === xadrez.objetivo)
  const pincelAgora: Pincel = pincel === 'marca' && xadrez.objetivo !== 'marcas' ? 'branca' : pincel
  const opcoesDoPincel: { valor: Pincel; rotulo: string }[] = [
    { valor: 'branca', rotulo: 'Peça branca' },
    { valor: 'preta', rotulo: xadrez.objetivo === 'marcas' ? 'Sentinela preta' : 'Peça preta' },
    ...(xadrez.objetivo === 'marcas' ? [{ valor: 'marca' as const, rotulo: 'Marca' }] : []),
    { valor: 'apagar', rotulo: 'Apagar' },
  ]
  const conferida = conferirPosicao(xadrez)
  const reserva = posicaoDoJogo(xadrez).trocadaPor

  const tocarNaCasa = (casa: number) => {
    const aqui = xadrez.pecas.find((p) => p.casa === casa)
    const marca = xadrez.marcas.find((m) => m.casa === casa)
    const semAqui = xadrez.pecas.filter((p) => p.casa !== casa)
    if (pincelAgora === 'apagar') {
      if (aqui !== undefined || marca !== undefined) aMao({ pecas: semAqui, marcas: xadrez.marcas.filter((m) => m.casa !== casa) })
      return
    }
    if (pincelAgora === 'marca') {
      if (marca !== undefined && marca.tipo === tipo) aMao({ marcas: xadrez.marcas.filter((m) => m.casa !== casa) })
      else if (marca !== undefined || xadrez.marcas.length < MARCAS_DO_XADREZ_MAX) aMao({ marcas: [...xadrez.marcas.filter((m) => m.casa !== casa), { casa, tipo }] })
      return
    }
    // A mesma peça de novo tira; outra peça troca; casa vazia põe (até o teto de peças).
    if (aqui !== undefined && aqui.cor === pincelAgora && aqui.tipo === tipo) {
      aMao({ pecas: semAqui })
      return
    }
    if (aqui === undefined && xadrez.pecas.length >= PECAS_DO_XADREZ_MAX) return
    const nova: PecaDoXadrez = { casa, cor: pincelAgora, tipo }
    aMao({ pecas: [...semAqui, nova] })
  }

  const { lado } = xadrez
  return (
    <Secao titulo="Tabuleiro de xadrez">
      <CampoSeg
        rotulo="Objetivo"
        opcoes={OPCOES_DO_OBJETIVO}
        valor={xadrez.objetivo}
        onChange={(objetivo) => {
          if (objetivo === xadrez.objetivo) return
          const primeira = POSICOES_PRONTAS.find((p) => p.objetivo === objetivo)
          if (primeira !== undefined) trocar({ ...xadrezDaPronta(primeira, xadrez.acabamento), ...(xadrez.castigoACada !== undefined ? { castigoACada: xadrez.castigoACada } : {}) })
        }}
      />
      <CampoSeg
        rotulo="Posição pronta"
        opcoes={prontas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        valor={xadrez.pronta}
        onChange={(id) => {
          const pronta = prontas.find((p) => p.id === id)
          if (pronta !== undefined && id !== xadrez.pronta) trocar({ ...xadrezDaPronta(pronta, xadrez.acabamento), ...(xadrez.castigoACada !== undefined ? { castigoACada: xadrez.castigoACada } : {}) })
        }}
        forma="grade"
      />
      <span className="gr-campo__rot">{xadrez.pronta === undefined ? 'Montada à mão. Escolha uma pronta acima para partir dela.' : 'Mexer no tabuleiro abaixo faz dela uma posição montada à mão.'}</span>
      <CampoSeg rotulo="Tamanho do tabuleiro" opcoes={OPCOES_DO_LADO} valor={String(lado)} onChange={(valor) => Number(valor) !== lado && aMao(noTamanho(xadrez, Number(valor)))} />
      <CampoSeg rotulo="Peças de" opcoes={OPCOES_DO_ACABAMENTO} valor={xadrez.acabamento} onChange={(acabamento) => acabamento !== xadrez.acabamento && trocar({ acabamento })} />
      <div className="gr-campo">
        <CampoSeg rotulo="Pincel" opcoes={opcoesDoPincel} valor={pincelAgora} onChange={setPincel} />
        {pincelAgora !== 'apagar' && <CampoSeg rotulo={pincelAgora === 'marca' ? 'A marca pede' : 'Peça'} opcoes={OPCOES_DA_PECA} valor={tipo} onChange={setTipo} />}
        <span className="gr-campo__rot">Clique numa casa para pôr o que o pincel tem; a mesma peça de novo tira. As brancas são do jogador e sobem para o alto do tabuleiro.</span>
        <div className="pze-xz" style={{ '--pze-xz-lado': lado } as CSSProperties} role="group" aria-label={`Montar a posição, ${lado} por ${lado}`}>
          {Array.from({ length: lado * lado }, (_, casa) => {
            const aqui = xadrez.pecas.find((p) => p.casa === casa)
            const marca = xadrez.marcas.find((m) => m.casa === casa)
            const clara = ((casa % lado) + Math.floor(casa / lado)) % 2 === 0
            const nome = [nomeDaCasa(casa, lado), aqui === undefined ? 'vazia' : nomeDaPeca(aqui), ...(marca !== undefined && xadrez.objetivo === 'marcas' ? [`marca ${marca.tipo === 'dama' || marca.tipo === 'torre' ? 'da' : 'do'} ${NOME_DA_PECA[marca.tipo]}`] : [])].join(', ')
            return (
              <button key={casa} type="button" className={`pze-xz__casa ${clara ? 'is-clara' : 'is-escura'}`} data-casa={casa} aria-label={nome} onClick={() => tocarNaCasa(casa)}>
                {marca !== undefined && xadrez.objetivo === 'marcas' && (
                  <span className="pze-xz__marca" aria-hidden="true">
                    <IconeDaPeca peca={{ tipo: marca.tipo, cor: 'branca' }} acabamento={xadrez.acabamento} />
                  </span>
                )}
                {aqui !== undefined && <IconeDaPeca peca={aqui} acabamento={xadrez.acabamento} />}
              </button>
            )
          })}
        </div>
      </div>
      <RegrasDaMesa xadrez={xadrez} trocar={trocar} />
      <CampoDoCastigoACada aCada={xadrez.castigoACada ?? 0} movimentos="lances" onChange={(castigoACada) => trocar({ castigoACada })} />
      <p className={conferida.valida ? 'pze-nota' : 'pze-nota pze-nota--perigo'} role="status">
        {conferida.valida
          ? xadrez.objetivo === 'mate'
            ? `Mate em ${conferida.minimo} ${conferida.minimo === 1 ? 'lance' : 'lances'}, no mínimo, com as pretas na melhor defesa.`
            : `Resolve em ${conferida.minimo} ${conferida.minimo === 1 ? 'lance' : 'lances'}, no mínimo.`
          : `${conferida.motivo} Até valer, o jogo usa a pronta “${reserva?.nome ?? ''}”.`}
      </p>
    </Secao>
  )
}
