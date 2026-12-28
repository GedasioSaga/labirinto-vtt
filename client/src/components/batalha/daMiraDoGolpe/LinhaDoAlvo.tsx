/**
 * UMA LINHA DA LISTA DE ALVOS DA MIRA: a caixa de marcar, o cartaz do alvo (nome, lado, caído, motivo, vida), o dano
 * base deste alvo nos ajustes, o "está do outro lado" que pede o segundo toque, a conta do que chega (ou o "editado",
 * com o "Voltar à conta"), a Resiste e a cura neste alvo. B27: a linha só promete o que o golpe faz ali: quem ficou fora da
 * área diz "fora da explosão", quem está Intangível diz "chega 0", e o corte do alvo e a divisão entre os marcados entram na conta (B33). Saiu de `MiraDoGolpe.tsx` no corte da Fase 3: o estado
 * continua na mira, que passa o que a linha mostra e ouve o que ela muda.
 */

import { PERFURACAO_MAX } from '../../../lib/batalha/combate'
import type { RespostasDoPedido } from '../../../lib/batalha/perguntaNaHora'
import { divisaoDoDano } from '../../../lib/batalha/reacao'
import type { SoSe } from '../../../lib/batalha/requisitos/soSe'
import { contaDoGolpe, curaNoAlvoDaMira, danoForaDoLado, extrasNoAlvo, formatarNumero, resistenciaNoAlvoDaMira, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import { textoDoQueChega, type DivisaoNaConta } from '../doMenu/contaDoGolpe'
import { cortesNaMira, quantoChega, soAvisa } from '../doMenu/cortesNaMira'
import { MiniaturaDoAlvo } from './pecasDaMira'
import { textoDoLado } from './textosDaMira'

export interface LinhaDoAlvoProps {
  idBase: string
  alvo: AlvoNaMira
  golpe: GolpeNaTela
  marcado: boolean
  /** A base deste alvo (a editada, ou a do golpe); `null` = desmarcado, sem dano ou digitada torta. */
  baseDoAlvo: number | null
  /** O dano base digitado só para este alvo; ausente = a conta do golpe. */
  editadoTexto: string | undefined
  baseTexto: string
  soSeNoAlvo: ((soSe: SoSe, tokenId: string) => boolean) | undefined
  respostasDosRequisitos: RespostasDoPedido
  carga: number
  /** Entre quantos o golpe se divide agora; ausente = cada alvo toma inteiro. */
  divisao: DivisaoNaConta | undefined
  comSurpresa: boolean
  comPerfurante: boolean
  /** A porcentagem do Perfurante (1 a 100); `null` = torta. */
  perfuracao: number | null
  semDano: boolean
  /** B27: o marcado que o golpe não alcança daqui ("fora da explosão", `foraDaMira`); `null` = ele pega. */
  fora: string | null
  /** Quem usa, na lista: as condições dele mexem no dano que causa e nas exceções do alvo; ausente = não sei. */
  quemUsa: AlvoNaMira | undefined
  ajustesAbertos: boolean
  /** Este alvo do outro lado espera o segundo toque (a ajuda na mão do mestre). */
  pedindo: boolean
  confirmaOutroLado: boolean
  registrarCaixa: (tokenId: string, caixa: HTMLInputElement | null) => void
  onAlternar: (tokenId: string) => void
  onFoco: (tokenId: string) => void
  onEditar: (tokenId: string, texto: string) => void
  onVoltarAConta: (tokenId: string) => void
}

export function LinhaDoAlvo({
  idBase,
  alvo,
  golpe,
  marcado,
  baseDoAlvo,
  editadoTexto,
  baseTexto,
  soSeNoAlvo,
  respostasDosRequisitos,
  carga,
  divisao,
  comSurpresa,
  comPerfurante,
  perfuracao,
  semDano,
  fora,
  quemUsa,
  ajustesAbertos,
  pedindo,
  confirmaOutroLado,
  registrarCaixa,
  onAlternar,
  onFoco,
  onEditar,
  onVoltarAConta,
}: LinhaDoAlvoProps) {
  // L4 (SOS 3): o x2 do "só se" só no alvo que cumpre agora, e o "+N" na conta.
  const editado = editadoTexto !== undefined
  // L4 (ACU 1, nº 9b): o +N por Carga gasta pela resposta de "Quanto gastar…?" (o dano editado à mão fica como está).
  const extras = extrasNoAlvo(golpe, alvo.tokenId, soSeNoAlvo, editado ? undefined : respostasDosRequisitos)
  const conta = baseDoAlvo === null ? null : contaDoGolpe(baseDoAlvo, carga, comSurpresa && golpe.semSurpresa !== true, extras, divisao)
  // A conta com "+N nome" (o Peso, a Carga gasta) ou com a divisão é longa: desce para a linha de baixo e o nome do alvo fica inteiro.
  const contaLonga = (divisao !== undefined && divisao.entre > 1) || extras.some((extra) => extra.soma !== undefined && extra.soma > 0)
  // L4 (ACU 2, nº 9b): a Resiste do alvo no teste do golpe ("Âncora Magnética: vantagem"), como o host a aplica.
  const resistenciaAqui = resistenciaNoAlvoDaMira(golpe, alvo)
  // "Ficou da 9b-EMQ" (d): o dano que o host zera neste lado; "9b-FOR" (a): a cura pela vida deste alvo.
  const danoFora = danoForaDoLado(golpe, alvo)
  const curaAqui = golpe.curaNaMira === undefined ? null : curaNoAlvoDaMira(golpe.curaNaMira, alvo, carga)
  // B27, B33: o que mexe no dano neste alvo ("chega 30 − 20% Resiliente = 24"), pela conta do motor; `null` = nada à vista. Sem
  // a regra na tela, "pode mudar o dano", sem número nenhum (B34).
  const cortes = conta === null ? null : cortesNaMira(golpe, quemUsa, alvo)
  const chega = conta === null ? 0 : (quantoChega(conta.valor, cortes) ?? 0)
  const aviso = cortes !== null && soAvisa(cortes)
  // Perfurante parcial: quanto do que chega vai direto no HP ("· 123 direto no HP").
  const direto = chega === 0 || !comPerfurante || perfuracao === null || perfuracao >= PERFURACAO_MAX ? '' : ` · ${formatarNumero(divisaoDoDano(chega, perfuracao).direto)} direto no HP`
  /** O que acontece com este alvo, a frase que mais pesa primeiro; `null` = o dano base ainda não tem número. */
  const resultado = danoFora ?? fora ?? (conta === null ? null : `${textoDoQueChega(conta, cortes)}${direto}`)
  return (
    <div className="bt-alvo" data-apagado={alvo.motivo ? 'sim' : undefined}>
      <input
        ref={(elemento) => registrarCaixa(alvo.tokenId, elemento)}
        id={`${idBase}-${alvo.tokenId}`}
        type="checkbox"
        data-alvo={alvo.tokenId}
        checked={marcado}
        disabled={Boolean(alvo.motivo)}
        onChange={() => onAlternar(alvo.tokenId)}
        onFocus={() => onFoco(alvo.tokenId)}
      />
      <label className="bt-alvo__nome" htmlFor={`${idBase}-${alvo.tokenId}`}>
        <MiniaturaDoAlvo imagem={alvo.imagem} nome={alvo.nome} cor={alvo.cor} caiu={alvo.caiu} />
        {/* D8: o cartaz do alvo: o nome, o lado e a vida (quando quem olha vê). */}
        <span className="bt-alvo__texto">
          <span className="bt-alvo__quem">{alvo.nome}</span>
          <span className="bt-alvo__tags">
            <small className="bt-alvo__lado" data-lado={alvo.lado}>
              {textoDoLado(alvo, confirmaOutroLado)}
            </small>
            {alvo.caiu && <small className="bt-alvo__caiu">caído</small>}
            {alvo.motivo && <small>{alvo.motivo}</small>}
            {/* T3: a cura recusada diz o motivo na linha de quem não pega (antes, só o rodapé dizia "ninguém marcado está ferido"). */}
            {golpe.cura === true && marcado && !alvo.motivo && alvo.vida !== undefined && alvo.vida.maximo > 0 && alvo.vida.atual >= alvo.vida.maximo && (
              <small className="bt-alvo__caiu">vida cheia</small>
            )}
            {alvo.vida !== undefined && (
              <small className="bt-alvo__vida-texto">
                vida {formatarNumero(alvo.vida.atual)}/{formatarNumero(alvo.vida.maximo)}
                {alvo.vida.escudo !== undefined && ` · escudo ${formatarNumero(alvo.vida.escudo)}`}
              </small>
            )}
          </span>
          {alvo.vida !== undefined && alvo.vida.maximo > 0 && (
            <span className="bt-alvo__vida" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, alvo.vida.atual / alvo.vida.maximo)).toFixed(3)})` }} />
            </span>
          )}
        </span>
      </label>
      {marcado && !semDano && ajustesAbertos ? (
        <span className="bt-alvo__dano">
          <input
            className="bt-num"
            inputMode="numeric"
            aria-label={`Dano base em ${alvo.nome}`}
            value={editadoTexto ?? baseTexto}
            aria-invalid={baseDoAlvo === null ? true : undefined}
            onChange={(evento) => onEditar(alvo.tokenId, evento.target.value)}
          />
        </span>
      ) : (
        <span />
      )}
      {pedindo && !marcado && (
        <span className="bt-alvo__conta bt-alvo__confirma" role="alert">
          <em>{alvo.nome} está do outro lado.</em>{' '}
          <button type="button" className="bt-botao bt-botao--p" onClick={() => onAlternar(alvo.tokenId)}>
            Marcar mesmo assim
          </button>
        </span>
      )}
      {marcado && (!semDano || fora !== null) && (
        <span className="bt-alvo__conta" data-longa={fora === null && !aviso && (contaLonga || cortes !== null) ? '' : undefined} data-fora={fora === null ? undefined : alvo.tokenId} data-anula={fora === null && aviso ? alvo.tokenId : undefined}>
          {editado && !semDano ? (
            <>
              <em>editado</em>
              {resultado !== null && ` · ${resultado}`}{' '}
              <button type="button" className="bt-botao bt-botao--fantasma bt-botao--p" onClick={() => onVoltarAConta(alvo.tokenId)}>
                Voltar à conta
              </button>
            </>
          ) : (
            (resultado ?? 'Digite o dano base')
          )}
        </span>
      )}
      {marcado && fora === null && resistenciaAqui !== null && (
        <span className="bt-alvo__conta" data-resiste-no-alvo={alvo.tokenId}>
          {resistenciaAqui}
        </span>
      )}
      {marcado && fora === null && curaAqui !== null && (
        <span className="bt-alvo__conta" data-cura-no-alvo={alvo.tokenId}>
          {curaAqui.tipo === 'cura' ? `cura ${formatarNumero(curaAqui.valor)}` : curaAqui.texto}
        </span>
      )}
    </div>
  )
}
