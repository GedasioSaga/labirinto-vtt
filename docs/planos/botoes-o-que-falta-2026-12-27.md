# Botões que não se explicam: o que falta (27/12/2026)

## Mapa: 1ª leva, FEITA
1. Sons: components/livro/paginaDosSons/AvisosDosSons.tsx:18 (sala fechada) e :25-35 ("Não tocou para N"), usados em PaginaSons.tsx:585 e LinhaDoSom.tsx:149. 63268e5db, 1f5d091c1
2. Sol: components/controleParado/CenaPresaNoPeriodo.tsx:8 e :27, em LuzDaCenaRapida.tsx:149, PeriodoDaSessaoSection.tsx:94 e sol/AjustesDoSol.tsx; interior solto volta a Dia. 53948ca4b
3. Ligar ficha: components/TokenContextMenu.tsx:323; motivo em ItensRapidosDaFicha.tsx:44. 230a6a0a4
4. Furtividade: vida/GuardaNaFicha.tsx:52, AlarmeDoObjetoFicha.tsx:43, botão em PrecisaDaFurtividade.tsx; frase vencida apagada (rotulosDoGuarda.ts:17). c8f885704
5. Porta: livro/FichaDaPorta.tsx ("Espiar vale com a porta fechada", com botão) e livro/quemAbreAPorta.ts. 1e5ff1454, a416bc726
6. Enviar para cena: TokenSceneCarryControls.tsx (ENVIAR_PARA_CENA), stores/enviarParaCena.ts. db8534ad1
7. Ver como é: minigames/demonstracao/registro.ts (7 jogos) e fechaduras/demonstracao/. "Testar sozinho" não existe em Fogo, Bolha e Alavanca, e a tela diz isso (controlesDoMinigame/VerETestar.tsx). 9a398c80f
8. Grade: GridControls.tsx:149-151; jogadora em player/painel/CaixaDaGrade.tsx. a8381d2df, 483ecc5c3

## Mapa: 2ª leva, FALTA TUDO
Os códigos A1 a E8 estão explicados em ~/jogos/goal-2212/conselho-app/respostas.md (A a E = as respostas).
- **A1, pequeno.** Vê "Mudar ficha ›", que troca só a imagem. Manda: "Transformação". ItensDaAparenciaDaFicha.tsx:317 e :324.
- **A4, pequeno.** Frases para lugar que não existe ou está errado: screens/NewDungeonMap.tsx:197 ("painel Mapa"); painelDaSala/textos.ts:31 ("aba Mapa"); documentos/SecaoEntregar.tsx:145 ("página Aventura"; os Personagens ficam em Grupo); MapSettingsDialog.tsx:86 ("barra de baixo"; hoje é o menu Arquivo do livro). SistemaDeRpgControls.tsx:93 já diz Grupo. O conselho pede também botão que leva.
- **C8, pequeno.** Só texto, sem botão: livro/ConteudoDoObjetoFicha.tsx:169 (jumpscare) e livro/MudaOMundoFicha.tsx:59 ("crie antes um estado"). Livro já tem abrirPagina (stores/livroDoMestreStore.ts:89).
- **A3, médio.** Três cartões separados: livro/FichaDoToken.tsx:210 (Patrulha), :247 (Rotina), :277 (O dia dele). Sem vida, o último diz "Rotina de hoje" (vida/rotulosDaVida.ts:12). Manda: um cartão; o conselho sugere "Anda sozinho" com três escolhas.
- **D7, pequeno no código.** Jogadora vê "Minha ficha" ao lado de "Ficha"; só na batalha lê "Centralizar em mim". player/PlayerPanel.tsx:524 e :528. O nome aparece em uns 20 arquivos de teste, e o rótulo é mais largo: conferir a barra estreita.
- **B6, médio.** "Ruído do mestre" em livro/PaginaCena.tsx:92 (vida/LinhaDoRuidoDaCena.tsx); "Ruído" em livro/PaginaMesa.tsx:80. Manda: juntos na Mesa. O aviso "desligado na Cena" (vida/rotulosDoRuido.ts) muda junto.
- **B8, pequeno.** A mesma chave em 4 lugares: LuzDaCenaRapida.tsx:178, PeriodoDaSessaoSection.tsx:107, AmbienteDaCenaControls.tsx:221, TemaDoAmbienteControls.tsx:154. O conselho sugere só no sol, como "Cores como o jogador vê".
- **B3, pequeno.** Sem chão, cor e contorno seguem clicáveis e o motivo fica no "?". FloorStyleControls.tsx:107-148; a condição já chega pronta (hasFloorContent). Molde: GridControls.tsx.
- **C5, pequeno.** No objeto, "Ao acionar" vem depois de Aparência e No mapa (livro/FichaDoObjeto.tsx:260). No pino, vem depois de "Liga a" e "Muda o mundo" (livro/FichaDoPino.tsx, bloco kind === 'alavanca').

**Esconder ou tirar:** Alerta da cena FEITO (bd087033e). **E1 FALTA, pequeno:** "Parede interna" (WallStyleControls.tsx:224) e "Ponta e canto" (:403, PropertiesPanel.tsx:352) aparecem também com Pedra, e pixi/paredesDesenhadas.ts não lê nenhum dos dois. O texto de lib/toolVariants.ts:172 também promete "traço mais fino, cor diferente", e só a opacidade muda.

## Como se conecta: ordem proposta (um agente por grupo)
1. **Frases e nomes:** A1, A4, C8. Sem conflito.
2. **Cena e luz:** B3, B8, E1, B6. Só B6 toca PaginaCena.tsx, que o agente do fundo mexeu em 91873f218 (27/12 00:47): deixar B6 por último e conferir antes.
3. **Fichas:** C5, A3. FichaDoObjeto.tsx recebe seções de cassino e veículo; FichaDoToken.tsx, o cartão Veículo. Os dois estão sem mudança pendente agora; combinar antes.
4. **Jogadora:** D7, sozinho, pelos testes. PlayerPanel.tsx está limpo; há trabalho de veículo em player/vista/.
Grupos 1, 2 e 4 podem ir em paralelo. Nenhum item depende de net/sessao nem de lib/veiculo.

## Pontas soltas
- Achados do conselho fora das levas, ainda no código: porta "Roleplay" em construção (MainMenu.tsx:215), "Próximo apito" (AgendaSection.tsx:442), "Virar alarme" (BrilhoESomDoObjetoFicha.tsx:317), "Terreno difícil" sem botão de ligar (movimento/CustoDaAreaControls.tsx:28), "Conta como Chão" sem frase (TerrenoControls.tsx). Não conferi por completo B7, C6, D3, D4, D5 e E2.
- components/labels.ts:143  suspeita: diz que a sala sem gente não aceita a zona; gente/rotulosDaZona.ts:36 diz que aceita.
- components/calendario/OpcoesDoCalendario.tsx:40  suspeita: manda ajustar o Sol em Cena › Sombras, mas ele mora em Grupo › Período desde 24/12.
- "Falta olhar" do plano (Batalha, Cutscenes, abrir a sala, Pedidos, chat, Documentos, trava para controle mudo): não investiguei.
