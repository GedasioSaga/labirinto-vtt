**Auditoria: o que o mestre manda ao navegador do jogador e não deveria**
Só leitura; nenhum arquivo mudado. Não rodei teste, build, tsc, semgrep nem gitleaks. "CONFIRMADO" quer dizer que li o caminho até o envio; nada foi reproduzido numa mesa. Base: C:\dev\labirinto\client\src\. A zona oculta ficou de fora, como pedido.

Resumo: 7 vazamentos confirmados e 1 grupo de sobras pequenas. Os dois piores são o nome de trabalho do NPC no registro da batalha e a aba de outro andar, que mostra o mapa de agora. Não achei vazamento de vida exata de NPC, nota do mestre, resposta de senha ou puzzle, conteúdo de baú, nem caminho de disco.

## CONFIRMADO no código (do mais grave ao menos grave)

**1. ALTA: o registro da batalha mostra o nome de trabalho do NPC**
- Onde, One Piece: a carta nasce com `token.name` (lib\batalha\turnos.ts:332), vira texto (stores\batalha\cena.ts:164, stores\batalha\doGolpe\agirComACarta.ts:734-755) e sai cru (lib\batalha\registro.ts:124).
- Onde, Dragon Ball: lib\dbt\batalha\inicio.ts:44 (`nome: token.name`) e lib\dbt\batalha\vista.ts:490-506. Aqui o filtro usa `some`: basta UMA ficha da linha estar na tela.
- Descobre: o nome real ("Capataz traidor") de um NPC que tem outro nome, ou nenhum, para os jogadores. No Dragon Ball, também o nome de quem ele nem vê.
- Quando: One Piece, qualquer golpe ou troca com todas as fichas à vista e o NPC com "Nome para os jogadores" diferente. Dragon Ball, também quando um atacante no escuro acerta alguém visível.
- Conserto: guardar na linha os `tokenId` no lugar dos nomes e, no recorte, trocar cada um por `tokensNoRecorte.get(id)` ou "alguém fora da vista". Trocar `some` por `every` só resolve o caso do Dragon Ball fora da vista.

**2. ALTA: a aba de outro andar mostra o mapa de AGORA, não o lembrado**
- Onde: net\sessao\vistaECadernoNaSessao.ts:409 chama `filterFloorMemory` sem `remembered: memory.plan`. O recorte principal aceita essa opção (lib\fogFilter.ts:215 e 575-583).
- Descobre: na área já explorada, parede, porta, desenho, texto, pino ou nome de sala que o mestre criou ou mudou depois que ele saiu.
- Quando: cena com andares; o grupo está no 2º e o mestre prepara o 1º.
- Conserto: passar `remembered: memory.plan` e as demais opções de memória do recorte principal.

**3. MÉDIA: o vulto ou a ficha disfarçada de um colega chega com o nome do jogador**
- Onde: net\sessao\recorteNaSessao.ts:332-333 e 355 (`partyTokens`) e net\sessao\difusaoNaSessao.ts:332-338 (`party.update` manda `playerId`, `name` e `tokenIds`).
- Descobre: quem está por trás do vulto. Contradiz os comentários de lib\nevoa\faseDasFichasELuzes.ts:328-330 e 346-364, que tiram marca, pino e barra por esse motivo.
- Quando: colega no escuro, ou ficha com "Nome para os jogadores" trocado ou vazio.
- Conserto: tirar de `partyTokens` e de `memory.party` as fichas que saíram como vulto, sem rosto ou disfarçadas.

**4. MÉDIA: o "Provocar" entrega nome real e id de quem provocou**
- Onde: lib\batalha\daVista\cartas.ts:83-85 (`soMira`), sem conferir se a ficha está no recorte.
- Descobre: o nome da ficha de personagem do NPC e o `tokenId`, mesmo com ele escondido pela névoa.
- Quando: NPC no escuro ou disfarçado provoca alguém cuja carta o jogador vê.
- Conserto: usar o nome de `ctx.tokensNoRecorte` e omitir o id quando a ficha não está nele.

**5. MÉDIA: na batalha, o retrato desfaz o disfarce de um jogador**
- Onde: lib\batalha\daVista\cartas.ts:346-358 (retrato), 330-343 (imagem da forma) e 229 (equipe); Dragon Ball em lib\dbt\batalha\vista.ts:379-380 (nome e foto da forma).
- Descobre: o rosto, a forma e o lado de quem aparece só como vulto ou com outro nome.
- Quando: jogador disfarçado ou no escuro entra na batalha e a carta dele aparece para os outros.
- Conserto: levar do recorte à batalha a marca "sem rosto/disfarçada" e pular esses campos nela.

**6. MÉDIA: o desenho conta que tem parede invisível**
- Onde: lib\nevoa\faseDoPacote.ts:247-254 só filtra a lista; cada desenho sai inteiro, com `paredes` (`ativo`, `invisivel`, `cor`, `passagem`; types\mapa\desenhos.ts:63-79).
- Descobre: que o contorno de um desenho visível barra a passagem. Na parede comum, essa marca é retirada (faseDoPacote.ts:360).
- Quando: o mestre liga parede invisível num desenho que o jogador já vê.
- Conserto: criar um `drawingForPlayer` com a lista do que vai, como já há para porta e luz.

**7. BAIXA: a luz de um item leva o id de quem a carrega**
- Onde: lib\luzDoItem.ts:115, 139 e 144 (id `item:<ficha>:<vaga>`). `withoutAttachment` tira o vínculo mas mantém o id (lib\nevoa\faseDasFichasELuzes.ts:289 e 295; `farLightPoint` em lib\nevoa\pecasParaJogador.ts:20).
- Descobre: de quem é a tocha distante, se já recebeu aquela ficha antes.
- Conserto: trocar o id da luz por um opaco no recorte.

**8. BAIXA: sobras de edição em parede, porta, sala e escada**
- Onde: lib\nevoa\faseDoPacote.ts:332-374 e pecasParaJogador.ts:70. Saem `desenhoId`, `locked` e `nameHiddenFromPlayers: true`.
- Descobre: pouco; o pior é saber que a sala tem um nome escondido.
- Conserto: lista do que vai também nessas peças.

## SUSPEITA
- **Atributo exato de NPC.** lib\batalha\daVista\efeitos.ts:68-75 manda modificador, atributo e CD do teste, inclusive de quem resiste fora da vista (só o id vira `null`). `golpes.ts:77-84` manda o d20 e o total do alvo. Pode ser escolha dos "Dados 3D": decisão do dono. Conserto: mandar só o resultado quando for NPC.
- **Terreno alto.** lib\fogFilter.ts:588 e 624 (`NINGUEM_VIGIADO`): ficha de colega vista de outro piso pode sair sem a regra do vulto. Não segui até o fim.
- **Porta secreta.** A parede que a disfarça pode destoar se a vizinha tiver outra cara (lib\nevoa\paredesDaPortaSecreta.ts). Não provei um caso.

## De propósito (não contei)
Chão do mapa inteiro; luz e marco vistos de longe como ponto; tipo da fechadura; contorno de prédio de teto fechado; barra de vida dos jogadores; laser do mestre para toda a cena; muralhas da batalha; mudanças dos selos de NPC; NPC emprestado inteiro na vez dele; "até a minha vez" contando quem ele não vê; semente do minijogo no começo da rodada.

## Conferido e certo
- **Fichas:** escondida ou fora da visão não sai; nota, rotina, patrulha, facção e mochila alheia também não.
- **Portas e salas secretas:** viram parede ou sala comum, e a memória não as denuncia (fora a suspeita acima).
- **Pinos, senha, baú, armadilha e gatilho:** texto, resposta e conteúdo só saem quando lidos, vencidos ou revelados.
- **Puzzles:** vista por lista branca nos 14 tipos; sem solução nem semente. No dominó, cada um recebe só a própria mão.
- **Outras cenas:** nunca vista não sai; o nome é só o público.
- **Patch, reconexão, espiar e viajar junto:** usam o mesmo filtro do snapshot.
- **Batalha:** vida, Ki e números exatos só dele ou de aliado; linha de ficha de NPC e rolagem secreta não saem; a carta usa o nome público.
- **Caminhos de disco:** imagem só embutida ou por código; som e vídeo só por código (vídeo também leva o título).
- **Lobby:** NPC e cartão oculto não sobem, salvo a cópia de treino liberada. Estado, histórico e exportação passam por `projetarParaJogador`/`projetarOpParaJogador` (lib\nuvem\projecao.ts), que tiram nota, dono e combate.

## Sem cobertura completa
Dança, fogo, bolha e alavanca (só a lista de mensagens); textos de recusa em viagens e trocas; mural e histórico de lutas do Lobby (só os pontos que chamam a projeção).
