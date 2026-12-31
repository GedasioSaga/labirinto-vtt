import type { Pin } from '../../types/map'
import { parseTransicao } from '../../transicoes/catalogo'
import { parseCenario } from '../../cenario/catalogo'
import { regraDePinoDoArquivo } from '../estadoDoMundo'
import { gatilhoDoArquivo } from '../../regras/mundoQueMuda'
import { readDoorKey } from '../doorKey'
import { nomeDaFonte, readFonteNoPreludio, readIdDoVerbete } from '../fonteNoPreludio'
import { ehCasasAoChegar, ehQuandoDoCenario } from '../cenarioDoPino'
import { lerFalasDoArquivo } from '../falasDoPino'
import {
  cleanPinName,
  isPinBlockReason,
  isPinIcon,
  isPinKind,
  isPinEscala,
  isPinPassage,
  isPinReadDistance,
  minigamePadrao,
  normalizarCorDoPino,
} from '../pins'
import { readPinLock } from '../pinLock'
import { readPinColecao } from '../colecao'
import { cleanExitLabel, readPinDestination, readPinExits } from '../pinTravel'
import { isDaVista } from '../espiar'
import { readPinAttachment } from '../pinAttach'
import { readPinItem } from '../items'
import { readPinPass } from '../pinPass'
import { lerLojaDoArquivo } from '../loja'
import { readPinLeverDoor } from '../lever'
import { pinWithCabin, readCabin } from '../cabins'
import { lerMinigameDoArquivo } from './minigamesDoArquivo'
import { pinoComAvisoDoArquivo } from '../../regras/avisoDeUso'
import { pinoComEcoDoArquivo } from '../../regras/ecoDoMecanismo'
import { pinoComVitrineDoArquivo } from '../../regras/loja/leitura'
import { pinoComAutomacaoDoArquivo } from './automacaoDoArquivo'
import { pinoDeIntencaoDoArquivo } from './pinosDeIntencaoDoArquivo'

/**
 * A "Nota do mestre" do PINO saiu em 09/10/2026 (decisão do usuário: o dado é
 * apagado). Arquivo de antes traz a chave, e o `...p` do pino a copiaria crua
 * de volta para o mapa e para o próximo salvamento. A nota da SALA
 * (`RoomMeta.notaDoMestre`) é outro campo e continua.
 */
export function semNotaDoMestre(pin: Pin): Pin {
  if (!Object.prototype.hasOwnProperty.call(pin, 'notaDoMestre')) return pin
  const copia = { ...pin }
  Reflect.deleteProperty(copia, 'notaDoMestre')
  return copia
}

/**
 * UM PINO do disco, campo a campo: a lista `pins` e o pino de antes de um
 * desafio migrado (`Desafio.eraPino`) passam pela mesma leitura.
 */
export function lerPinoDoArquivo(p: Pin): Pin {
  return pinoDeIntencaoDoArquivo(pinoComVitrineDoArquivo(pinoComEcoDoArquivo(pinoComAvisoDoArquivo(pinoComAutomacaoDoArquivo(pinWithCabin({
    ...p,
    kind: isPinKind(p.kind) ? p.kind : 'exclamacao',
    icon: isPinIcon(p.icon) ? p.icon : undefined,
    description: typeof p.description === 'string' ? p.description : '',
    // PINO LIGADO AO PRELÚDIO (P3): campo NOVO e OPCIONAL. Forma errada volta
    // AUSENTE: o pino fica com a cópia de reserva (`description`), como um
    // pino comum. Mapa de antes não tem o campo e abre e grava igual.
    fonte: readFonteNoPreludio(p.fonte),
    nomeDoVerbete: readIdDoVerbete(p.nomeDoVerbete),
    tituloCopiado: readIdDoVerbete(p.nomeDoVerbete) !== undefined && typeof p.tituloCopiado === 'string' ? nomeDaFonte(p.tituloCopiado) : undefined,
    // "!" CENÁRIO (P4): campos NOVOS e OPCIONAIS, só do "!". Valor torto (ou
    // em outro tipo) volta AUSENTE: o "!" de sempre, ao tocar. `abreAoChegar`
    // é só do recorte e nunca vem do disco.
    quando: p.kind === 'exclamacao' && ehQuandoDoCenario(p.quando) && p.quando !== 'tocar' ? p.quando : undefined,
    chegarCasas: p.kind === 'exclamacao' && ehCasasAoChegar(p.chegarCasas) ? p.chegarCasas : undefined,
    abreAoChegar: undefined,
    // "?" FALAS E PISTAS (P5): campo NOVO e OPCIONAL, entrada a entrada
    // (`lerFalasDoArquivo`). Ausente = o "?" de sempre. `falasVisiveis` é só do recorte.
    falas: lerFalasDoArquivo(p.falas),
    falasVisiveis: undefined,
    // NOME DO LOCAL: campo OPCIONAL. Texto aparado e no teto; em branco
    // ou torto (número, arquivo editado à mão) volta AUSENTE.
    nome: cleanPinName(p.nome) || undefined,
    image: typeof p.image === 'string' ? p.image : null,
    destino: p.destino === undefined ? undefined : readPinDestination(p.destino),
    // `passagem` é campo NOVO e OPCIONAL do pino de viagem: ausente é "pede
    // ao mestre", o de sempre. Valor desconhecido (arquivo editado à mão,
    // versão futura) volta AUSENTE, e não como "livre": na dúvida, a porta
    // pergunta ao mestre em vez de deixar o grupo passar sem ninguém ver.
    passagem: isPinPassage(p.passagem) ? p.passagem : undefined,
    // PINO TRANCADO VIRA PEDIDO: `mudo` é campo NOVO e OPCIONAL. Só `true`
    // vale; o resto volta AUSENTE — o trancado que aceita "Pedir ao mestre".
    mudo: p.mudo === true ? true : undefined,
    // MOTIVO DO BLOQUEIO: campo NOVO e OPCIONAL. Só um valor da lista
    // volta; o resto (texto livre, número, arquivo editado à mão) volta
    // AUSENTE — "Está trancada", o de sempre. O `...p` copiaria o valor cru.
    motivo: isPinBlockReason(p.motivo) ? p.motivo : undefined,
    // PASSE: campo NOVO e OPCIONAL. Forma errada volta ausente — ninguém
    // tem passe e o pedido vai ao mestre, nunca uma catraca aberta a todos.
    // `item` e `fichas` (as marcas do mestre) são conferidos em `readPinPass`.
    passe: readPinPass(p.passe),
    // ENCRUZILHADA: `rotulo` e `saidas` são campos NOVOS e OPCIONAIS. Mapa
    // de antes não tem nenhum dos dois e abre como sempre, com a saída de
    // `destino`. Saída extra fora da forma é descartada sozinha (ver
    // `readPinExits`), e as boas ficam. `escolhas` é só do recorte do
    // jogador: arquivo que o traga (editado à mão) não o põe no mapa do mestre.
    rotulo: p.rotulo === undefined ? undefined : cleanExitLabel(p.rotulo) || undefined,
    saidas: readPinExits(p.saidas),
    // MÃO ÚNICA: `soChegada` é campo NOVO e OPCIONAL. Só `true` vale; o resto
    // (`false`, texto, número, arquivo editado à mão) volta AUSENTE — o par de
    // sempre, visível. O `...p` acima copiaria o valor cru, por isso a linha.
    soChegada: p.soChegada === true ? true : undefined,
    // ESCADA QUE LEVA A OUTRO ANDAR: `escadaId` é campo NOVO e OPCIONAL. Só
    // texto não vazio vale; o resto volta AUSENTE — o pino de sempre, que se
    // desenha. O `...p` acima copiaria o valor cru.
    escadaId: typeof p.escadaId === 'string' && p.escadaId !== '' ? p.escadaId : undefined,
    // PRESO À FICHA: campo NOVO e OPCIONAL. Só texto não vazio vale; o resto
    // volta AUSENTE (pino parado, o de sempre) — ver `readPinAttachment`.
    presoA: readPinAttachment(p.presoA),
    // MARCO e LER SÓ DE PERTO: campos NOVOS e OPCIONAIS. Na dúvida, o pino
    // de sempre: `marco` só com `true` (um valor torto não pode furar a
    // névoa) e `lerDePerto` só com inteiro de casas na faixa do painel.
    marco: p.marco === true ? true : undefined,
    lerDePerto: isPinReadDistance(p.lerDePerto) ? p.lerDePerto : undefined,
    // SÓ O CÍRCULO, SEM HASTE: campo NOVO e OPCIONAL. Só `true` vale; o resto
    // volta AUSENTE — o pino de sempre, com haste. O `...p` acima copiaria o
    // valor cru.
    semHaste: p.semHaste === true ? true : undefined,
    // COR E TAMANHO (fatia 14): campos NOVOS e OPCIONAIS. Cor só `#rrggbb`
    // (gravada minúscula); tamanho só número na faixa e diferente de 1. O
    // resto volta AUSENTE — o latão e o tamanho de sempre.
    cor: normalizarCorDoPino(p.cor),
    escala: isPinEscala(p.escala) && p.escala !== 1 ? p.escala : undefined,
    // `longe` e `soMarco` são só do recorte do jogador, como `escolhas`.
    longe: undefined,
    soMarco: undefined,
    // ESPIAR: "Dá vista" é campo NOVO e OPCIONAL. Só inteiro dentro da faixa
    // vale; o resto volta AUSENTE — na dúvida, o pino não deixa espiar.
    daVista: isDaVista(p.daVista) ? p.daVista : undefined,
    // TRANSIÇÃO ESPECIAL: campo NOVO e OPCIONAL. Id fora do catálogo volta
    // ausente; duração fora do teto cai e fica a natural (`parseTransicao`).
    transicao: parseTransicao(p.transicao),
    // ANIMAÇÃO DO CENÁRIO: campo NOVO e OPCIONAL; forma errada volta ausente (`parseCenario`).
    cenario: parseCenario(p.cenario),
    escolhas: undefined,
    // ITEM PEGÁVEL: campo NOVO e OPCIONAL. Forma errada volta ausente (o
    // pino só deixa de ser pegável); `livre` só vale `true` (`readPinItem`).
    item: readPinItem(p.item),
    // CABINE DE TRANSPORTE: `cabine` é só do recorte do jogador (a cabine mora
    // na aventura). Arquivo editado à mão que o traga não o põe no mapa do mestre.
    cabine: undefined,
    // O BALCÃO DA LOJA (População, fatia 2): `balcao` é só do recorte do jogador, montado a cada envio.
    balcao: undefined,
    // ESTADO DO MUNDO: regra torta volta AUSENTE (o pino de sempre); o `...p` copiaria o valor cru.
    porEstado: regraDePinoDoArquivo(p.porEstado),
    // CHAVE ABRE PORTA no pino trancado: campo NOVO e OPCIONAL, com a mesma
    // leitura do "Abre com" da porta. `chave` é só do recorte do jogador:
    // arquivo que o traga não o põe no mapa do mestre.
    abreCom: p.abreCom === undefined ? undefined : readDoorKey(p.abreCom),
    chave: undefined,
    // ALAVANCA: campo NOVO e OPCIONAL. Só texto não vazio vale; o resto
    // volta AUSENTE (alavanca solta, que não move nada) — ver `readPinLeverDoor`.
    portaLigada: readPinLeverDoor(p.portaLigada),
    // ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): a mesma leitura. As duas ligações juntas (arquivo editado à mão): vale a porta.
    aguaLigada: readPinLeverDoor(p.portaLigada) === undefined ? readPinLeverDoor(p.aguaLigada) : undefined,
    // O MUNDO QUE MUDA (ideia 8): só da alavanca; sem estado ou sem valor sai (a alavanca fica como era), o resto tem padrão.
    mudaOMundo: p.kind === 'alavanca' ? gatilhoDoArquivo(p.mudaOMundo) : undefined,
    // MINIGAME: campo NOVO e OPCIONAL, só do pino de minigame — conferido
    // campo a campo por `lerMinigameDoArquivo`. Pino de minigame sem desafio
    // que preste ganha o padrão (sem ele não haveria o que propor); em outro
    // tipo de pino o campo é sobra e não entra (o `...p` copiaria o cru).
    minigame: p.kind === 'minigame' ?(lerMinigameDoArquivo(p.minigame) ?? minigamePadrao()) : undefined,
    // `minigameVisivel` é só do recorte do jogador: arquivo que o traga não o põe no mapa do mestre.
    minigameVisivel: undefined,
    // FECHADURA COM SEGREDO: campo NOVO e OPCIONAL, conferido campo a campo
    // por `readPinLock` — `resposta` em texto (sem ela, sem fechadura),
    // `forma` desconhecida volta 'teclado', `aberta` só `true` e `abrePorta`
    // só texto; ausentes continuam ausentes. `segredoPublico` é só do recorte do
    // jogador, como `escolhas`: arquivo que o traga não o põe no mapa do mestre.
    segredo: readPinLock(p.segredo),
    segredoPublico: undefined,
    // SÓ IDA: `semVolta` é só do recorte do jogador, como `escolhas` (que
    // leva o `soIda` de cada saída e já sai inteiro na linha de cima).
    semVolta: undefined,
    // COLEÇÃO DE PISTAS: campo NOVO e OPCIONAL, conferido por `readPinColecao`
    // — forma errada volta ausente (pino avulso) em vez de derrubar o mapa.
    colecao: readPinColecao(p.colecao),
    // LOJA COM PREÇOS: campo NOVO e OPCIONAL, conferido item a item por
    // `lerLojaDoArquivo` — o torto cai, o bom fica, campo desconhecido não
    // entra. Nada que preste volta ausente (o `...p` acima copiaria o cru).
    // A `vitrine` dela passa por `pinoComVitrineDoArquivo`, por fora: ausente continua sem a chave.
    loja: lerLojaDoArquivo(p.loja),
  // A AUTOMAÇÃO DOS ACIONÁVEIS (19/12/2026): só da alavanca; torta sai e o resto fica. Ausente continua ausente (o
  // `...p` não ganha chave nova).
  }, readCabin(p.cabineContinua)))))))
}
