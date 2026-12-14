//! Os testes da volta: pastas temporárias, dados inventados. A `sonda` derruba a luz ou
//! atrapalha o disco em cada passo.

use std::collections::BTreeMap;

use super::super::apoio::{ambiente, Pasta, Resultado, AGORA, FOTO, UM_MINUTO};
use super::super::armazem::{criar, ler, listar};
use super::*;

type Erro = Box<dyn std::error::Error>;
type Foto = BTreeMap<String, String>;
type Sonda<'a> = &'a mut dyn FnMut(&'static str) -> ControlFlow<()>;

const FICHAS: &str = "pastas/pasta_x/rpg.json";
const INTENCAO: &str = "pontos/volta.json";
/// O menor número de passos de uma volta inteira da [`Cena`]: menos que isto, o laço das
/// quedas estaria passando por um caminho vazio.
const PASSOS_MIN: usize = 12;

/// Uma campanha com um ponto, muita coisa mudada depois dele e o guardado de agora.
struct Cena {
    pasta: Pasta,
    ponto: String,
    guardado: String,
    /// A pasta de dados inteira antes da volta.
    antes: Foto,
    /// Como ela tem de ficar depois: o ponto, com as imagens, mais o mapa novo.
    no_ponto: Foto,
}

impl Cena {
    fn nova(nome: &str) -> Result<Self, Erro> {
        let pasta = Pasta::com_campanha(nome)?;
        let ponto = criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA))?.ponto.id;
        let mut no_ponto = pasta.foto()?;

        // Depois do ponto: mudou, sumiu, nasceu uma cena no mapa velho, nasceu um mapa, e
        // um mapa e uma foto de token foram apagados.
        pasta.gravar("maps/map_a/map.json", "mapa a, segunda versão")?;
        pasta.gravar(FICHAS, "fichas, segunda versão")?;
        pasta.apagar("maps/map_a/adventure.json")?;
        pasta.gravar("maps/map_a/scenes/s2/map.json", "cena nova do mapa a")?;
        pasta.gravar("tokens/acervo.json", r#"{"itens":[]}"#)?;
        for (caminho, texto) in [("maps/map_c/map.json", "mapa novo"), ("maps/map_c/fundo.png", "imagem do mapa novo")] {
            pasta.gravar(caminho, texto)?;
            no_ponto.insert(caminho.to_owned(), texto.to_owned());
        }
        for apagado in ["maps/map_b", FOTO] {
            lixeira::por(pasta.dados(), apagado, AGORA + UM_MINUTO)?;
        }

        let guardado = criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA + 2 * UM_MINUTO))?.ponto.id;
        let antes = pasta.foto()?;
        Ok(Self { pasta, ponto, guardado, antes, no_ponto })
    }

    fn marcada(nome: &str) -> Result<Self, Erro> {
        let cena = Self::nova(nome)?;
        assert_eq!(cena.preparar()?, Preparada { arquivos: 7 });
        Ok(cena)
    }

    fn dados(&self) -> &Path {
        self.pasta.dados()
    }

    fn preparar(&self) -> Result<Preparada, ErroPontos> {
        preparar(self.dados(), &self.ponto, &self.guardado)
    }

    /// Uma abertura do app. `false` = a sonda derrubou a luz no meio.
    fn abrir(&self, sonda: Sonda<'_>) -> Result<bool, Erro> {
        match retomar(&Armazem::abrir(self.dados())?, &mut Passos { sonda }) {
            Ok(()) => Ok(true),
            Err(Parou::Queda) => Ok(false),
            Err(Parou::Erro(erro)) => Err(erro.into()),
        }
    }

    fn abrir_inteira(&self) -> Result<bool, Erro> {
        self.abrir(&mut |_| ControlFlow::Continue(()))
    }

    /// A luz cai depois de `passos` passos.
    fn abrir_ate(&self, passos: usize) -> Result<bool, Erro> {
        let mut dados = 0;
        self.abrir(&mut |_| {
            dados += 1;
            if dados > passos {
                ControlFlow::Break(())
            } else {
                ControlFlow::Continue(())
            }
        })
    }

    fn resultado(&self) -> Result<UltimaVolta, Erro> {
        Ok(pegar_a_ultima(self.dados())?.ok_or("faltou o resultado da volta")?)
    }

    /// Nada da volta sobrou, e a campanha está inteira no estado que o resultado diz.
    fn conferir_o_fim(&self, quando: &str) -> Result<Estado, Erro> {
        let resultado = self.resultado()?;
        assert_eq!((&resultado.id, resultado.quando), (&self.ponto, AGORA), "{quando}");
        let esperado = match resultado.estado {
            Estado::Voltou => &self.no_ponto,
            Estado::Desfeita => &self.antes,
        };
        assert_eq!(&self.pasta.foto()?, esperado, "{quando}: {:?}", resultado.estado);
        assert!(!self.pasta.tem(INTENCAO), "{quando}");
        Ok(resultado.estado)
    }

    /// Um arquivo que não dá para trocar: no lugar dele, uma pasta com algo dentro.
    fn atrapalhar(&self) -> std::io::Result<()> {
        let lugar = no_disco(self.dados(), FICHAS);
        std::fs::rename(&lugar, lugar.with_extension("json.tmp"))?;
        self.pasta.gravar(&format!("{FICHAS}/no-caminho.txt"), "x")
    }

    fn desatrapalhar(&self) -> std::io::Result<()> {
        let lugar = no_disco(self.dados(), FICHAS);
        if lugar.is_dir() {
            std::fs::remove_dir_all(&lugar)?;
            std::fs::rename(lugar.with_extension("json.tmp"), &lugar)?;
        }
        Ok(())
    }
}

#[test]
fn volta_ao_ponto_com_as_imagens_e_o_mapa_novo_fica() -> Resultado {
    let cena = Cena::marcada("volta")?;
    assert!(cena.abrir_inteira()?);
    assert!(cena.resultado()?.avisos.is_empty());
    assert_eq!(cena.pasta.foto()?, cena.no_ponto);
    assert!(!cena.pasta.tem("maps/map_a/scenes/s2"), "a cena criada depois sai, com a pasta vazia");
    assert_eq!(cena.pasta.ler("maps/map_c/map.json").as_deref(), Some("mapa novo"));
    assert!(!cena.pasta.tem("pontos/troca"));
    assert_eq!(lixeira::tamanho(&Armazem::abrir(cena.dados())?), 0);

    // Contado uma vez só, e a abertura seguinte não mexe em nada.
    assert!(pegar_a_ultima(cena.dados())?.is_none());
    cena.pasta.gravar("maps/map_a/map.json", "trabalho novo")?;
    assert!(cena.abrir_inteira()?);
    assert_eq!(cena.pasta.ler("maps/map_a/map.json").as_deref(), Some("trabalho novo"));
    Ok(())
}

#[test]
fn queda_em_cada_passo_termina_na_abertura_seguinte() -> Resultado {
    for passos in 0.. {
        let cena = Cena::marcada("queda")?;
        let terminou = cena.abrir_ate(passos)?;
        if !terminou {
            // Uma segunda queda, mais cedo, e aí a abertura que termina.
            cena.abrir_ate(passos / 2)?;
            assert!(cena.abrir_inteira()?);
        }
        assert_eq!(cena.conferir_o_fim(&format!("queda depois de {passos} passos"))?, Estado::Voltou);
        if terminou {
            assert!(passos >= PASSOS_MIN, "a volta deu só {passos} passos");
            break;
        }
    }
    Ok(())
}

/// A troca falha depois de já ter trocado um arquivo, e a luz ainda cai em cada passo, do
/// começo da volta ao fim do desfazer. Acaba inteira num dos dois lados, e o resultado diz
/// qual.
#[test]
fn falha_no_meio_desfaz_mesmo_com_queda_em_cada_passo() -> Resultado {
    let mut desfeitas = 0;
    for passos in 0.. {
        let cena = Cena::marcada("falha")?;
        let mut dados = 0;
        let mut atrapalhado = false;
        let mut problema = None;
        let terminou = cena.abrir(&mut |passo| {
            let feito = match passo {
                "trocou" if !atrapalhado => {
                    atrapalhado = true;
                    cena.atrapalhar()
                }
                "desfazendo" => cena.desatrapalhar(),
                _ => Ok(()),
            };
            if let Err(erro) = feito {
                problema = Some(erro);
            }
            dados += 1;
            if dados > passos {
                ControlFlow::Break(())
            } else {
                ControlFlow::Continue(())
            }
        })?;
        assert!(problema.is_none(), "{problema:?}");
        cena.desatrapalhar()?;
        if !terminou {
            assert!(cena.abrir_inteira()?);
        }
        if cena.conferir_o_fim(&format!("falha e queda depois de {passos} passos"))? == Estado::Desfeita {
            desfeitas += 1;
        }
        if terminou {
            break;
        }
    }
    assert!(desfeitas > PASSOS_MIN / 2, "só {desfeitas} quedas caíram no desfazer");
    Ok(())
}

#[test]
fn desfazer_que_falha_tenta_na_abertura_seguinte_e_desiste_na_segunda() -> Resultado {
    let cena = Cena::marcada("desfazer-falha")?;
    let mut atrapalhou = None;
    cena.abrir(&mut |passo| {
        if passo == "trocou" && atrapalhou.is_none() {
            atrapalhou = Some(cena.atrapalhar());
        }
        ControlFlow::Continue(())
    })?;
    atrapalhou.ok_or("a volta não trocou nada")??;
    let resultado = cena.resultado()?;
    assert_eq!(resultado.estado, Estado::Desfeita);
    assert!(resultado.avisos.iter().any(|aviso| aviso == AVISO_FALTA_DESFAZER));
    // Enquanto isso, nenhum ponto novo, nenhuma volta nova, e os dois citados não saem.
    let armazem = Armazem::abrir(cena.dados())?;
    assert!(exigir_terminada(&armazem).is_err_and(|erro| erro.codigo == "volta_no_meio"));
    assert!(cena.preparar().is_err_and(|erro| erro.codigo == "volta_no_meio"));
    assert!(desistir(cena.dados()).is_err_and(|erro| erro.codigo == "volta_no_meio"));
    assert_eq!(citados(&armazem)?, [cena.ponto.clone(), cena.guardado.clone()]);

    let solto = Cena::marcada("desfazer-falha-e-solta")?;
    let mut atrapalhou = None;
    solto.abrir(&mut |passo| {
        if passo == "trocou" && atrapalhou.is_none() {
            atrapalhou = Some(solto.atrapalhar());
        }
        ControlFlow::Continue(())
    })?;
    atrapalhou.ok_or("a volta não trocou nada")??;
    solto.resultado()?;
    solto.desatrapalhar()?;
    assert!(solto.abrir_inteira()?);
    assert_eq!(solto.conferir_o_fim("o arquivo soltou")?, Estado::Desfeita);

    // E o que não solta: na segunda abertura, desiste e aponta o guardado.
    assert!(cena.abrir_inteira()?);
    assert!(cena.resultado()?.avisos.iter().any(|aviso| aviso == AVISO_DESISTIU));
    assert!(!cena.pasta.tem(INTENCAO));
    Ok(())
}

#[test]
fn preparar_recusa_sem_gravar_a_intencao() -> Resultado {
    let cena = Cena::nova("preparar")?;
    let dados = cena.dados();
    let codigo = |id: &str, guardado: &str| preparar(dados, id, guardado).err().map(|erro| erro.codigo);
    let outro = criar(dados, Motivo::AntesDeRestaurar, &ambiente(AGORA + 3 * UM_MINUTO))?.ponto.id;
    assert_eq!(codigo("../contas", &cena.guardado), Some("pedido_invalido"));
    assert_eq!(codigo(&cena.guardado, &cena.guardado), Some("pedido_invalido"));
    assert_eq!(codigo("2020-01-01T00-00-00-000Z", &cena.guardado), Some("nao_existe"));
    assert_eq!(codigo(&cena.ponto, "2020-01-01T00-00-00-000Z"), Some("guardado_invalido"));
    assert_eq!(codigo(&outro, &cena.ponto), Some("guardado_invalido"), "o guardado tem de ser um antes-de-restaurar");

    // Um pedaço estragado, com o mesmo tamanho, de um lado e do outro.
    for (certo, torto, esperado) in [
        ("mapa a, primeira versão", "MAPA a, primeira versão", "ponto_invalido"),
        ("mapa a, segunda versão", "MAPA a, segunda versão", "guardado_invalido"),
    ] {
        let objeto = format!("pontos/objetos/{}", disco::hash_de(certo.as_bytes()));
        cena.pasta.gravar(&objeto, torto)?;
        assert_eq!(codigo(&cena.ponto, &cena.guardado), Some(esperado));
        cena.pasta.apagar(&objeto)?;
        assert_eq!(codigo(&cena.ponto, &cena.guardado), Some(esperado));
        cena.pasta.gravar(&objeto, certo)?;
    }
    assert!(!cena.pasta.tem(INTENCAO));
    assert_eq!(cena.pasta.foto()?, cena.antes);
    cena.preparar()?;
    assert!(cena.pasta.tem(INTENCAO));
    Ok(())
}

#[test]
fn objeto_que_estraga_depois_de_preparar_nao_deixa_a_volta_comecar() -> Resultado {
    let cena = Cena::marcada("estraga-depois")?;
    let objeto = format!("pontos/objetos/{}", disco::hash_de("fichas, primeira versão".as_bytes()));
    cena.pasta.gravar(&objeto, "FICHAS, primeira versão")?;
    let mut passos = Vec::new();
    cena.abrir(&mut |passo| {
        passos.push(passo);
        ControlFlow::Continue(())
    })?;
    assert_eq!(passos, ["contou", "terminou"], "parou na conferência, sem virar a fase");
    assert_eq!(cena.conferir_o_fim("objeto estragado")?, Estado::Desfeita);
    Ok(())
}

/// O que segura a sincronização com o Lobby: há volta do pedido até o fim, em qualquer fase.
#[test]
fn a_volta_marcada_e_vista_em_qualquer_fase_ate_terminar() -> Resultado {
    let cena = Cena::nova("marcada-ou-no-meio")?;
    assert!(!ha_intencao(cena.dados()));
    cena.preparar()?;
    let mut fases = Vec::new();
    cena.abrir(&mut |passo| {
        if matches!(passo, "conferiu os dois" | "trocou" | "desfazendo" | "contou" | "terminou") {
            fases.push((passo, ha_intencao(cena.dados())));
        }
        // Um arquivo preso depois da primeira troca: a volta se desfaz.
        if passo == "trocou" && fases.iter().filter(|(passo, _)| *passo == "trocou").count() == 1 {
            let _ = cena.atrapalhar();
        }
        if passo == "desfazendo" {
            let _ = cena.desatrapalhar();
        }
        ControlFlow::Continue(())
    })?;
    assert!(fases.iter().any(|(passo, _)| *passo == "desfazendo"), "{fases:?}");
    for (passo, marcada) in fases {
        assert_eq!(marcada, passo != "terminou", "{passo}");
    }

    // A que ninguém consegue abrir também conta: ela ainda não terminou.
    cena.pasta.gravar(INTENCAO, "isto não é uma intenção")?;
    assert!(ha_intencao(cena.dados()));
    Ok(())
}

#[test]
fn desistir_desmarca_e_a_abertura_nao_volta() -> Resultado {
    let cena = Cena::marcada("desistir")?;
    desistir(cena.dados())?;
    desistir(cena.dados())?;
    assert!(cena.abrir_inteira()?);
    assert_eq!(cena.pasta.foto()?, cena.antes);
    assert!(pegar_a_ultima(cena.dados())?.is_none());
    Ok(())
}

#[test]
fn gravado_depois_do_guardado_ganha_um_ponto_antes_de_voltar() -> Resultado {
    let cena = Cena::marcada("mudou-depois")?;
    cena.pasta.gravar("maps/map_a/map.json", "gravado na última hora")?;
    assert!(cena.abrir_inteira()?);
    assert_eq!(cena.pasta.foto()?, cena.no_ponto);
    let resultado = cena.resultado()?;
    assert_eq!(resultado.estado, Estado::Voltou);
    assert_eq!(resultado.avisos, [AVISO_MUDOU_DEPOIS]);
    assert_ne!(resultado.guardado_id, cena.guardado);
    let guardado = ler(cena.dados(), &resultado.guardado_id, "maps/map_a/map.json")?;
    assert_eq!(guardado.as_deref(), Some("gravado na última hora"));
    Ok(())
}

/// O mapa foi editado depois do último ponto e então apagado: a edição só existe na
/// lixeira. A volta traz o mapa do ponto, e a edição ganha um ponto.
#[test]
fn edicao_que_so_existe_na_lixeira_nao_se_perde() -> Resultado {
    let cena = Cena::nova("edicao-na-lixeira")?;
    // A mesma cena, com o mapa b editado antes de ir para a lixeira.
    let item = disco::nomes_em(&cena.dados().join("pontos/lixeira"))?
        .into_iter()
        .find(|nome| cena.pasta.tem(&format!("pontos/lixeira/{nome}/maps/map_b")))
        .ok_or("faltou o mapa na lixeira")?;
    cena.pasta.gravar(&format!("pontos/lixeira/{item}/maps/map_b/map.json"), "mapa b, editado e apagado")?;
    cena.preparar()?;
    assert!(cena.abrir_inteira()?);
    assert_eq!(cena.conferir_o_fim("edição na lixeira")?, Estado::Voltou);
    let mut achou = false;
    for ponto in listar(cena.dados())?.pontos {
        achou |= ler(cena.dados(), &ponto.id, "maps/map_b/map.json")?.as_deref() == Some("mapa b, editado e apagado");
    }
    assert!(achou);
    Ok(())
}

#[test]
fn voltar_da_volta_traz_o_estado_de_antes() -> Resultado {
    let cena = Cena::marcada("ida-e-volta")?;
    assert!(cena.abrir_inteira()?);
    cena.resultado()?;
    let outro = criar(cena.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA + 5 * UM_MINUTO))?.ponto.id;
    preparar(cena.dados(), &cena.guardado, &outro)?;
    assert!(cena.abrir_inteira()?);
    let agora = cena.pasta.foto()?;
    for (caminho, texto) in &cena.antes {
        assert_eq!(agora.get(caminho), Some(texto), "{caminho}");
    }
    assert!(!cena.pasta.tem("maps/map_a/adventure.json"));
    assert!(cena.pasta.tem("maps/map_b/map.json"), "o guardado não tem este mapa, e a volta não apaga mapa");
    Ok(())
}

#[test]
fn intencao_que_nao_abre_fica_de_lado_e_nada_e_mexido() -> Resultado {
    let cena = Cena::marcada("torta")?;
    let boa = cena.pasta.ler(INTENCAO).ok_or("faltou a intenção")?;
    // Meia intenção, e uma que manda mover o que não é mapa.
    let mandona = boa.replace(
        r#""devolver":[]"#,
        r#""devolver":[{"item":"2026-12-14T01-30-05-123Z","caminho":"contas","quando":1,"pasta":true}]"#,
    );
    assert_ne!(mandona, boa);
    for torta in [&boa[..boa.len() / 2], mandona.as_str()] {
        cena.pasta.gravar(INTENCAO, torta)?;
        assert!(cena.abrir_inteira()?);
        assert!(!cena.pasta.tem(INTENCAO));
        assert_eq!(cena.pasta.ler("pontos/volta-de-lado.json").as_deref(), Some(torta));
        assert_eq!(cena.pasta.foto()?, cena.antes);
    }
    Ok(())
}

#[test]
fn so_quem_tem_a_trava_aplica_e_o_reinicio_espera_por_ela() -> Resultado {
    let cena = Cena::marcada("trava")?;
    let outro = Trava::tentar(cena.dados())?.ok_or("a trava devia estar livre")?;
    assert!(ao_abrir(cena.dados(), Duration::ZERO).is_none());
    assert_eq!(cena.pasta.foto()?, cena.antes);
    assert!(cena.pasta.tem(INTENCAO));

    // O processo de antes ainda está saindo quando o novo abre.
    let saindo = std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(300));
        drop(outro);
    });
    let minha = ao_abrir(cena.dados(), Duration::from_secs(30));
    saindo.join().map_err(|_| "a outra thread caiu")?;
    assert!(minha.is_some());
    assert_eq!(cena.conferir_o_fim("depois de esperar")?, Estado::Voltou);
    Ok(())
}

/// Um programa segura um arquivo (leitura liberada, troca não): a volta percebe antes de
/// trocar o primeiro, e funciona quando ele solta.
#[cfg(windows)]
#[test]
fn arquivo_preso_por_outro_programa_desfaz_sem_trocar_nada() -> Resultado {
    use std::os::windows::fs::OpenOptionsExt as _;
    /// `FILE_SHARE_READ`.
    const SO_LEITURA: u32 = 1;

    let cena = Cena::marcada("preso")?;
    let preso = std::fs::OpenOptions::new().read(true).share_mode(SO_LEITURA).open(no_disco(cena.dados(), FICHAS))?;
    let mut trocas = 0;
    let terminou = cena.abrir(&mut |passo| {
        trocas += usize::from(passo == "trocou" || passo == "tirou");
        ControlFlow::Continue(())
    })?;
    assert!(terminou);
    assert_eq!(trocas, 0);
    assert_eq!(cena.conferir_o_fim("arquivo preso")?, Estado::Desfeita);

    drop(preso);
    cena.preparar()?;
    assert!(cena.abrir_inteira()?);
    assert_eq!(cena.conferir_o_fim("arquivo solto")?, Estado::Voltou);
    Ok(())
}

/// A pasta do mapa virou um atalho para outro lugar: a volta não grava do lado de lá.
#[cfg(windows)]
#[test]
fn a_volta_nao_grava_atraves_de_juncao() -> Resultado {
    let fora = Pasta::nova("volta-do-outro-lado")?;
    fora.gravar("map.json", "de outro disco")?;
    let pasta = Pasta::com_campanha("volta-juncao")?;
    let ponto = criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA))?.ponto.id;
    std::fs::remove_dir_all(pasta.dados().join("maps/map_b"))?;
    pasta.juncao("maps/map_b", fora.dados())?;
    let guardado = criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA + UM_MINUTO))?;
    assert_eq!(guardado.avisos.len(), 1, "o atalho ficou fora do ponto, e isso é dito");
    preparar(pasta.dados(), &ponto, &guardado.ponto.id)?;
    drop(ao_abrir(pasta.dados(), Duration::ZERO));
    assert_eq!(pegar_a_ultima(pasta.dados())?.map(|resultado| resultado.estado), Some(Estado::Desfeita));
    assert_eq!(fora.foto()?.into_iter().collect::<Vec<_>>(), [("map.json".to_owned(), "de outro disco".to_owned())]);
    Ok(())
}
