
Caminhos a partir de `C:\dev\labirinto\client\src\`. Sem número de linha = conferi o arquivo, não a linha.

## Mapa

| Recurso | Estado | Prova e o que existe |
|---|---|---|
| **FICHA DE TOKEN** | | |
| Barra de vida | TEM | `lib/vidaDaFicha.ts:56`. Sai da ficha ligada; o jogador vê só a proporção e nunca a do NPC. É uma barra só |
| Anel | PARCIAL | `lib/batalha/marcasNoCampo.ts:7`. Anel da vez e do time, cor própria do disco. Não achei moldura de arte |
| Imagem maior que o anel | NÃO TEM | `pixi/tokensRenderer.ts:699`. A foto é cortada em círculo |
| Tamanho | TEM | `lib/tokenSize.ts:17-18`. De 0,25 a 6 casas |
| Elevação / voar | NÃO TEM na ficha | `Token` (`types/mapa/fichas.ts:235`) não tem altura. O mapa tem pisos, terreno alto e plataformas (`regras/plataforma.ts`). É o item 5 da fila (`PEDIDOS.md:274`) |
| Régua ao arrastar | TEM | `lib/tokenDragDistance.ts:46`. Com passo máximo (`lib/movementRules.ts:76`). O jogador também mede e mostra a rota a um colega |
| Custo de terreno | NÃO TEM | Só passo máximo, "Lento" pela metade e água que barra (`lib/agua/regra.ts`) |
| Caminho planejado com pontos | PARCIAL | `net/protocolo/mensagensDoJogador.ts:116`. Clicar para andar desvia de parede. O jogador não marca pontos; só a patrulha do NPC tem |
| Histórico e desfazer movimento | PARCIAL | Trilha na batalha (`lib/batalha/caminhoAndado.ts:64`) e desfazer viagem entre cenas (`lib/travelLog.ts:85`). O passo do jogador fica fora do Ctrl+Z do mestre (`net/playerChanges.ts:30`) |
| Andar, nadar, voar, escalar | NÃO TEM | Nenhum tipo de movimento no código |
| Condições com ícone | TEM | `lib/tokenConditions.ts:18`. 6 de fábrica na ficha, mais as criadas pelo mestre, com prazo |
| Auras | PARCIAL | 9 visuais (`lib/auras.ts:27`). Aura com regra só na batalha (`lib/batalha/aura.ts:72`) |
| Marcar alvo | PARCIAL | `stores/batalha/miraNaMesa.ts:32`. A mira aparece para a mesa, só na batalha |
| **COMBATE** | | |
| Iniciativa, turnos, grupos | TEM | `lib/batalha/turnos.ts:160`, `lib/batalha/equipes.ts:43`, `components/batalha/PainelDoBando.tsx` |
| Efeito com duração | TEM | `lib/prazoDaCondicao.ts:51`. Dentro e fora da batalha |
| Condição que muda números | TEM | `lib/condicoes/modelo.ts:163`. Peças de atributo, dano, bloqueio, aura, ações |
| Áreas de efeito | PARCIAL | `lib/batalha/area.ts:36-41` (raio, frente, linha, cruz, leque). Zona no chão ou presa à ficha (`lib/batalha/zona.ts:63`), escolhendo aliados, inimigos ou todos. Não achei furos, casas a dedo nem uso fora da batalha (item 8 da fila) |
| Animação de ataque | PARCIAL | `components/batalha/EfeitosDaBatalha.tsx:262`, `animacoes/golpe/` (Kirin), aberturas e canhão. Não achei projétil por arma no mapa |
| Dano aplicado sozinho | TEM | `lib/batalha/reacao.ts:122`, `stores/batalha/golpe.ts`. Com reação e Desfazer |
| Arena e balanceador | TEM | `components/arena/PaginaArena.tsx:229`, `lib/treino/balanceador.ts:183` |
| **FICHA DE PERSONAGEM** | | |
| Sistemas de regra | PARCIAL | Dois embutidos: One Piece (`lib/sistemaOnePiece.ts:33`) e Dragon Ball Tales (`lib/dbt/sistemaDragonBall.ts:35`). Não há D&D |
| Sistema próprio, campos livres | TEM | `components/EditorDeSistemaDialog.tsx:48`. Atributos, recursos, abas, catálogos e livro. A batalha usa o motor padrão (`lib/motores.ts:17`) |
| Importar personagem | PARCIAL | `lib/importarDoProjetoRpg.ts:33`. Só o formato do projeto-rpg-v2 |
| Itens e mochila | TEM | `lib/acervoDeItens.ts`, `Token.mochila` em `types/mapa/fichas.ts:371` |
| Efeito que muda a ficha | PARCIAL | Item aceso ilumina e anda junto (`lib/luzDoItem.ts:12`). A característica Cegueira corta a visão (`lib/caracteristicas/tipos.ts:61`), mas a condição "Cego" só zera Percepção (`lib/condicoes/fabrica.ts:158`). Nenhuma condição muda o tamanho (item 7 da fila) |
| **DADOS E CHAT** | | |
| Fórmulas | PARCIAL | A rolagem livre é NdX+M, um tipo de dado por vez (`lib/dice.ts:13-20`). Fórmula rica só no dano (`lib/batalha/formula.ts`) |
| Dados 3D | TEM | `components/dados3d/CamadaDeRolagens.tsx:61`. 3 estilos |
| Rolagem escondida | PARCIAL | Só a do mestre (`net/contratoDaSessao.ts:230`), mais o "Teste secreto" pedido a jogadores (`:269`). O jogador não rola só para o mestre |
| Sussurro | PARCIAL | Recado do mestre a um jogador (`net/contratoDaSessao.ts:211`), bilhete entre jogadores que o mestre entrega ou intercepta (`lib/correio.ts`), privado só no Lobby (`lib/chat.ts:24`) |
| Falar como NPC | PARCIAL | "Dizer agora" do pino, com quem fala (`lib/falasDoPino.ts`). No chat o mestre é sempre "Mestre" |
| Cartões de rolagem | PARCIAL | Rolagens em lista própria (`components/DiceDock.tsx`) e registro da batalha, fora do chat |
| Balão de fala | PARCIAL | O passo "falar" da patrulha existe e a fala vai ao jogador (`lib/nevoa/fichasParaJogador.ts:217`), mas não achei quem a desenhe |
| Línguas | PARCIAL | Trecho de documento em outra língua, lido por quem tem o item (`documentos/tipos.ts:61`). Não há língua no chat nem na ficha |
| Histórico do chat | TEM | `lib/chat.ts:48`. 200 falas |
| Tabelas de sorteio | NÃO TEM | Procurei sorteio, saque, loot, chance |
| Cartas / baralho | NÃO TEM | Só xadrez, damas e dominó (`lib/jogosDeMesa/`) |
| **CONTEÚDO** | | |
| Documentos com páginas e imagem | TEM | `documentos/tipos.ts`. 20 páginas, trechos cifrados, cartaz de procurado; mais a enciclopédia do Prelúdio |
| Vídeo | PARCIAL | Só como cutscene (`components/livro/PaginaCutscenes.tsx:543`) |
| PDF | NÃO TEM | Nenhum leitor no código |
| Revelar a um jogador | TEM | `lib/preparo/revelado.ts`, `net/contratoDaSessao.ts:710` e `:750` |
| Notas do mestre | TEM | Pinos do mapa (não confirmei um tipo "só nota") e nota na ficha (`lib/personagem.ts:323`) |
| Biblioteca entre campanhas | TEM | Itens, fichas, documentos, sons, sistemas e puzzles são do app, não da aventura (`lib/acervoDeItens.ts`) |
| Busca geral | PARCIAL | Ctrl+K em todas as cenas (`lib/buscaNaAventura.ts:200`), outra no Prelúdio (`preludio/busca/BuscaGeral.tsx:48`) e outra no livro. Nenhuma única |
| Pastas | TEM | `lib/pastasDeMapas.ts:51`, mais fichas e itens |
| Missões | NÃO TEM próprio | Há roteiro de sessão, pistas e coleção de peças (`lib/colecao.ts`) |
| Calendário e tempo | PARCIAL | Dia + 4 apitos com eventos (`lib/agendaDaCampanha.ts:19`), Dia/Tarde/Noite (`lib/periodo.ts:17`), linha do tempo por eras. Sem meses |
| Loja, troca, saque | TEM | `lib/loja.ts:98`, `lib/troca.ts:54`, baú/caixa/barril (`lib/conteudoDoObjeto.ts:28`) |
| Minijogos e puzzles | TEM | `minigames/registro.ts`, `puzzles/doTipos/` |
| Livros de regras | TEM | `components/LivroDeRegras.tsx`, com busca |
| **SOM** | | |
| Lista de músicas | PARCIAL | Biblioteca com categorias, repetição e YouTube (`components/livro/PaginaSons.tsx:310`), até 3 loops (`lib/sons/aoVivo/motor.ts:48`). Não achei fila que toque a próxima sozinha |
| Som por posição e abafado | TEM | `lib/brilhoESomDoObjeto.ts:20`, `regras/somPelaPorta.ts:8`. Parede corta, porta fechada abafa |
| Som por jogador, efeitos | TEM | `net/audienciaDosSons.ts:30` |
| **MESA** | | |
| Permissões por jogador | PARCIAL | Contas com PIN, congelar, quem vê cada pino, raio de visão. Não achei papéis nem co-mestre |
| Ping (sinal no mapa) | TEM | `lib/signals.ts:21`, mais laser |
| Ping de conexão (ms) na lista | NÃO TEM | Item 13 da fila |
| Forçar a tela de todos | PARCIAL | O mestre segue o jogador (`lib/follow.ts:47`), abre cartão, traz ficha e escolhe a cena da TV (`net/contratoDaSessao.ts:847`). Não achei nada que puxe a câmera de todos |
| Cursores dos outros | NÃO TEM | Só o laser |
| 2º monitor | PARCIAL | Batalha, Sons, Prelúdio, Visão de jogador e Tela da mesa. Mapa, ficha e chat não (item 14) |
| Jogador no celular | TEM | `player/player.css`. Não testado agora |
| Reconexão | TEM | `player/ReconnectingOverlay.tsx:3` |
| Várias cenas juntas | TEM | Jogadores em cenas diferentes, com cenas de fundo |
| Jogador fora da sessão (site) | TEM | `lobby-site/telas/`. Ficha, mochila, chat, mural, treino, luta |
| Vídeo / voz | NÃO TEM | Nada de WebRTC |
| Gravação / replay | NÃO TEM | Só registro da batalha e histórico de lutas do Lobby |
| Cutscenes | TEM | `components/livro/PaginaCutscenes.tsx:543` |
| **CONFIANÇA** | | |
| Cópia, recuperar, voltar no tempo | TEM | `stores/recoveryAutosave.ts:37` (10 s), `lib/pontos/pedirPonto.ts:33`, Google Drive (`desktop/src-tauri/src/preludio/copia.rs`, fora de `client/src`) |
| Exportar campanha | PARCIAL | Pasta do mapa e PNG (`components/livro/LivroDoMestre.tsx:322`). Não achei a campanha inteira num arquivo |
| Atualização automática; dado com versão | TEM | `lib/atualizacao.ts` (pergunta antes), `lib/versaoDoFormato.ts:88` |
| **EXTENSÃO** | | |
| Atalhos | PARCIAL | Fixos (`components/shortcutSheet.ts`). Não achei troca de tecla |
| Macros livres | NÃO TEM | Só a macro da patrulha |
| Automação visual | TEM | `regras/automacao/plano.ts:54`. 13 efeitos |
| Módulos de terceiros, API | NÃO TEM | Só pacotes do dono, assinados |
| Pacote de animações | TEM | `animacoes/`, sem instalador novo |

## Só nosso
A existência no Labirinto está conferida; "o Foundry de fábrica não tem" é minha crença, não pesquisei.
1. População de cidade, com censo e zonas: `regras/populacao/censo.ts:107`
2. Rotina de NPC por período, que ouve barulho, faz ronda e soa alarme: `regras/vida/jeitos.ts:20`
3. Furtividade da cena: `regras/vida/furtividade.ts:25`
4. Interiores prontos e casa inteira num clique: `regras/interior/aplicar.ts:67`
5. 14 mecânicas de puzzle: `puzzles/doTipos/`
6. Cofre, lockpick, runas, senha: `fechaduras/`
7. Minijogos ao vivo em grupo (dança, pesca, tiro, fogo, bolha): `minigames/registro.ts`
8. Construtor de mecânicas por peças: `components/batalha/editor/EditorDaHabilidade.tsx`
9. Balanceador com robôs e Arena: `lib/treino/balanceador.ts:183`
10. Lobby com ficha, treino e duelo entre sessões: `lobby-site/telas/`
11. Mundo que muda (gás, ralo, enchente, comporta) por alavanca sem código: `regras/automacao/`
12. Assistente de IA que lê regras e fichas: `components/ia/PainelDaIa.tsx`

## Como se conecta
O mestre é a fonte da verdade. A regra pura mora em `regras/` e `lib/`, o estado em `stores/`, e `net/sessao/` decide. `lib/fogFilter.ts` recorta a vista de cada jogador, e `player/` só pede e mostra. O Lobby reaproveita `lib/batalha/`.

## Pontas soltas
- `lib/nevoa/fichasParaJogador.ts:217`  suspeita: a fala da ficha vai ao jogador e nenhuma tela a desenha. O histórico (`docs/arquivo/PEDIDOS-2026.md:1224`) planejou o balão como entrega 3, e só achei as entregas 1 e 2 marcadas como feitas.
- "NÃO TEM" e "não achei" vêm de busca por sinônimos no código. Antes de mostrar ao dono, confira na tela: caminho com pontos, fila de música, forçar a tela, moldura do anel e exportar a campanha.
- Não abri a fundo o Dragon Ball Tales, o Worker do Lobby nem os jogos em Godot.
- Os itens 5, 7, 8, 10, 11, 13 e 14 da fila de 17/12 (`C:\dev\labirinto\PEDIDOS.md:272-280`) já foram pedidos pelo dono. Marque-os assim na lista de escolha.
