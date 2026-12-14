//! A LIMPEZA dos pontos velhos, depois de cada ponto novo.
//!
//! 1. Ficam os últimos [`ULTIMOS`], o último de cada hora por [`HORAS`] horas e o último de
//!    cada dia por [`DIAS`] dias. A hora existe porque mexer em ficha pede um ponto a cada
//!    pausa: em minutos, os últimos são todos de depois do estrago.
//! 2. Passou do teto: sai o mais velho dos comuns, até caber.
//! 3. Nunca saem: o último, todos os `antes-de-restaurar`, os citados em `volta.json`,
//!    o que acabou de nascer e, por uns dias, o que veio do Google Drive.
//! 4. Objeto sem dono só sai com TODOS os manifestos lidos, e relidos do disco depois de
//!    tirar os velhos. Um que não abra para a limpeza inteira: ninguém sabe o que ele cita.
//!
//! A escolha do que sai ([`a_tirar`]) é conta pura. O resto mexe no disco, sempre na ordem
//! manifesto, objeto: uma queda no meio deixa objeto sem dono, nunca ponto sem objeto.

use std::collections::{HashMap, HashSet};

use super::armazem::{bytes_unicos, Ambiente, Armazem, Motivo, PontoGuardado};
use super::{disco, erro_disco, lixeira, no_drive, volta, ErroPontos};
use crate::preludio::plano;

const ULTIMOS: usize = 20;
const HORAS: u64 = 48;
const DIAS: u64 = 30;
const MS_POR_DIA: u64 = 86_400_000;
const MS_POR_HORA: u64 = 3_600_000;
/// O dia vira às 6h da manhã de Brasília (UTC-3, sem horário de verão), que são 9h em UTC:
/// a sessão que atravessa a madrugada é uma noite só, e o ponto que fica é o do fim dela.
/// Fixo porque a std não sabe o fuso do computador.
const VIRADA_DO_DIA_MS: u64 = 9 * MS_POR_HORA;

/// Como a limpeza terminou.
#[derive(Debug, PartialEq, Eq)]
pub(super) struct Limpeza {
    /// Um manifesto não abriu: nada saiu.
    pub parada: bool,
    /// Só sobrou o que não pode sair, e passa do teto.
    pub acima_do_teto: bool,
}

/// A noite de jogo a que esta hora pertence. `saturating_sub`: as 9 primeiras horas de
/// 1970 caem no dia 0.
pub(super) fn dia(quando_ms: u64) -> u64 {
    quando_ms.saturating_sub(VIRADA_DO_DIA_MS) / MS_POR_DIA
}

/// A hora a que este instante pertence. O fuso de Brasília é de horas cheias: a hora vira
/// junto em UTC.
fn hora(quando_ms: u64) -> u64 {
    quando_ms / MS_POR_HORA
}

/// Os ids que saem. `pontos` vem do mais velho para o mais novo.
fn a_tirar(pontos: &[PontoGuardado], presos: &HashSet<&str>, agora: u64, teto: u64) -> Vec<String> {
    let ultimo = pontos.last().map(|ponto| ponto.id.as_str());
    let nunca_sai = |ponto: &PontoGuardado| {
        ponto.motivo == Motivo::AntesDeRestaurar || presos.contains(ponto.id.as_str()) || Some(ponto.id.as_str()) == ultimo
    };

    let (hoje, esta_hora) = (dia(agora), hora(agora));
    let mut dias_vistos: HashSet<u64> = HashSet::new();
    let mut horas_vistas: HashSet<u64> = HashSet::new();
    let mut saem: Vec<&PontoGuardado> = Vec::new();
    let mut ficam: Vec<&PontoGuardado> = Vec::new();
    for (posicao, ponto) in pontos.iter().rev().enumerate() {
        let (dia_dele, hora_dele) = (dia(ponto.manifesto.quando), hora(ponto.manifesto.quando));
        // Ponto com data adiante da de agora (relógio que voltou) conta como de hoje.
        let fica_pelo_dia = dias_vistos.insert(dia_dele) && hoje.saturating_sub(dia_dele) < DIAS;
        let fica_pela_hora = horas_vistas.insert(hora_dele) && esta_hora.saturating_sub(hora_dele) < HORAS;
        if nunca_sai(ponto) || posicao < ULTIMOS || fica_pela_hora || fica_pelo_dia {
            ficam.push(ponto);
        } else {
            saem.push(ponto);
        }
    }

    // Quantos dos que ficam citam cada conteúdo: um objeto só deixa de ocupar quando sai
    // o último que o cita.
    let mut citacoes: HashMap<&str, usize> = HashMap::new();
    for ponto in &ficam {
        for hash in hashes(ponto) {
            *citacoes.entry(hash).or_default() += 1;
        }
    }
    let mut bytes = bytes_unicos(ficam.iter().copied());
    // Do mais velho para o mais novo.
    for ponto in ficam.iter().rev().filter(|ponto| !nunca_sai(ponto)) {
        if bytes <= teto {
            break;
        }
        for (hash, tamanho) in tamanhos(ponto) {
            if let Some(quantos) = citacoes.get_mut(hash) {
                *quantos -= 1;
                if *quantos == 0 {
                    bytes = bytes.saturating_sub(tamanho);
                }
            }
        }
        saem.push(ponto);
    }
    saem.iter().map(|ponto| ponto.id.clone()).collect()
}

/// Cada conteúdo do ponto, uma vez.
fn tamanhos(ponto: &PontoGuardado) -> HashMap<&str, u64> {
    ponto.arquivos().iter().map(|entrada| (entrada.sha256.as_str(), entrada.tamanho)).collect()
}

fn hashes(ponto: &PontoGuardado) -> HashSet<&str> {
    ponto.arquivos().iter().map(|entrada| entrada.sha256.as_str()).collect()
}

/// Tira os pontos velhos, os objetos sem dono e o que ninguém mais precisa na lixeira.
/// `novo` = o que acabou de nascer. Apagar é melhor esforço: o que resistir sai na próxima.
pub(super) fn podar(armazem: &Armazem, ambiente: &Ambiente, novo: Option<&str>) -> Result<Limpeza, ErroPontos> {
    const PARADA: Limpeza = Limpeza { parada: true, acima_do_teto: false };
    let todos = armazem.ler_todos()?;
    if todos.ilegiveis > 0 {
        return Ok(PARADA);
    }
    // `volta.json` que não abre também para tudo: o que ele cita não pode sair.
    let mut citados = volta::citados(armazem)?;
    // O guardado de antes de voltar limpa: sem isto, ele tiraria o ponto velho que acabou
    // de ser trazido, e a volta para ele não teria para onde ir.
    citados.extend(no_drive::trazidos(armazem, ambiente.agora));
    let presos: HashSet<&str> = citados.iter().map(String::as_str).chain(novo).collect();
    for id in a_tirar(&todos.pontos, &presos, ambiente.agora, ambiente.teto) {
        let _ = disco::apagar_arquivo(&armazem.arquivo_do_manifesto(&id));
    }

    let vivos = armazem.ler_todos()?;
    if vivos.ilegiveis > 0 {
        return Ok(PARADA);
    }
    varrer_objetos(armazem, &vivos.pontos)?;
    lixeira::varrer(armazem, &vivos.pontos, ambiente.agora);
    Ok(Limpeza { parada: false, acima_do_teto: bytes_unicos(vivos.pontos.iter()) > ambiente.teto })
}

/// Apaga os objetos que nenhum ponto cita e os rascunhos de uma gravação que caiu.
fn varrer_objetos(armazem: &Armazem, vivos: &[PontoGuardado]) -> Result<(), ErroPontos> {
    let citados: HashSet<&str> = vivos.iter().flat_map(hashes).collect();
    let pasta = armazem.pasta_dos_objetos();
    let nomes = disco::nomes_em(&pasta).map_err(|_| erro_disco("Não deu para ler a pasta dos pontos."))?;
    for nome in nomes {
        let sem_dono = plano::eh_hash(&nome) && !citados.contains(nome.as_str());
        if sem_dono || disco::eh_temporario(&nome) {
            let _ = disco::apagar_arquivo(&pasta.join(&nome));
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Testes (dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use super::super::apoio::{ambiente, Pasta, Resultado, AGORA, UM_DIA, UM_MINUTO};
    use super::super::armazem::{criar, id_de, listar};
    use super::*;
    use crate::preludio::plano::ArquivoLocal;

    const SEM_TETO: u64 = u64::MAX;

    /// Um ponto com um arquivo só dele (`tamanho` bytes) e um de 10 bytes que todos têm.
    fn ponto(quando: u64, motivo: Motivo, tamanho: u64) -> PontoGuardado {
        let arquivo = |caminho: &str, sha256: String, tamanho: u64| ArquivoLocal { caminho: caminho.to_owned(), sha256, tamanho, pelo_nome: false };
        let arquivos = [
            arquivo("maps/a/map.json", format!("{quando:064x}"), tamanho),
            arquivo("pastas/indice.json", "f".repeat(64), 10),
        ];
        PontoGuardado { id: id_de(quando), motivo, manifesto: plano::manifesto(&arquivos, quando, "teste") }
    }

    fn saem(pontos: &[PontoGuardado], presos: &[&str], agora: u64, teto: u64) -> Vec<String> {
        let mut ids = a_tirar(pontos, &presos.iter().copied().collect(), agora, teto);
        ids.sort();
        ids
    }

    /// Os últimos 20, um por segundo.
    fn rajada() -> impl Iterator<Item = PontoGuardado> {
        (0..20).map(|segundo| ponto(AGORA + segundo * 1_000, Motivo::Salvar, 1))
    }

    #[test]
    fn ficam_os_ultimos_20_e_o_ultimo_de_cada_dia_por_30_dias() {
        // 40 dias atrás até hoje, 3 pontos por dia, com um minuto entre eles.
        let pontos: Vec<PontoGuardado> = (0..=40)
            .rev()
            .flat_map(|atras| (0..3).map(move |vez| ponto(AGORA - atras * UM_DIA + vez * UM_MINUTO, Motivo::Salvar, 1)))
            .collect();
        let saem = saem(&pontos, &[], AGORA, SEM_TETO);
        let ficam: Vec<&PontoGuardado> = pontos.iter().filter(|ponto| !saem.contains(&ponto.id)).collect();
        // Os últimos 20 cobrem 6 dias inteiros e os 2 últimos pontos do 7º dia. Dos 30 dias,
        // os 23 que sobram ficam com um ponto cada: o último do dia.
        assert_eq!(ficam.len(), 20 + 23);
        for atras in 7..30 {
            assert!(ficam.iter().any(|ponto| ponto.manifesto.quando == AGORA - atras * UM_DIA + 2 * UM_MINUTO), "{atras}");
        }
        assert!(ficam.iter().all(|ponto| ponto.manifesto.quando > AGORA - 30 * UM_DIA));
    }

    /// Dez minutos mexendo em ficha gastam os últimos 20: a hora de antes tem de sobrar.
    #[test]
    fn fica_o_ultimo_de_cada_hora_por_48_horas() {
        // 3 pontos por hora, com um minuto entre eles, de 60 horas atrás até uma hora atrás.
        let velhos = (1..=60)
            .rev()
            .flat_map(|atras| (0..3).map(move |vez| ponto(AGORA - atras * MS_POR_HORA + vez * UM_MINUTO, Motivo::Salvar, 1)));
        let pontos: Vec<PontoGuardado> = velhos.chain(rajada()).collect();
        let saem = saem(&pontos, &[], AGORA + UM_MINUTO, SEM_TETO);
        let ficam: Vec<u64> =
            pontos.iter().filter(|ponto| !saem.contains(&ponto.id)).map(|ponto| ponto.manifesto.quando).collect();
        // A hora de agora (nos últimos 20) e as 47 de antes, com o último ponto de cada uma.
        let das_horas = (1..48).rev().map(|atras| AGORA - atras * MS_POR_HORA + 2 * UM_MINUTO);
        let esperados: Vec<u64> = das_horas.chain(rajada().map(|ponto| ponto.manifesto.quando)).collect();
        assert_eq!(ficam, esperados);
    }

    #[test]
    fn acima_do_teto_o_da_hora_mais_velha_sai_primeiro() {
        let velhos: Vec<PontoGuardado> = (1..=3).rev().map(|atras| ponto(AGORA - atras * MS_POR_HORA, Motivo::Salvar, 100)).collect();
        let mais_velho = velhos[0].id.clone();
        let pontos: Vec<PontoGuardado> = velhos.into_iter().chain(rajada()).collect();
        // 3 x 100, 20 x 1 e os 10 que todos dividem.
        assert!(saem(&pontos, &[], AGORA + UM_MINUTO, 330).is_empty());
        assert_eq!(saem(&pontos, &[], AGORA + UM_MINUTO, 329), [mais_velho]);
    }

    #[test]
    fn o_dia_vira_as_6h_de_brasilia() {
        // 14/12/2026 às 6h de Brasília (9h em UTC): AGORA é a véspera, 22h30.
        let seis_da_manha = AGORA - AGORA % UM_DIA + 9 * MS_POR_HORA;
        assert_eq!(dia(seis_da_manha - 1), dia(AGORA), "a madrugada ainda é a noite da véspera");
        assert_eq!(dia(seis_da_manha), dia(AGORA) + 1);
        assert_eq!(dia(seis_da_manha + UM_DIA - 1), dia(seis_da_manha));
        assert_eq!(dia(0), 0);
    }

    #[test]
    fn a_sessao_que_atravessa_a_madrugada_guarda_so_o_fim_dela() {
        // Uma sessão velha, das 22h30 às 2h30 de Brasília, com um ponto por hora, e depois
        // dela pontos que bastam para tirá-la dos últimos 20.
        let comeco = AGORA - 10 * UM_DIA;
        let sessao = (0..5).map(|hora| ponto(comeco + hora * MS_POR_HORA, Motivo::Salvar, 1));
        let depois = (0..20).map(|minuto| ponto(AGORA + minuto * UM_MINUTO, Motivo::Salvar, 1));
        let pontos: Vec<PontoGuardado> = sessao.chain(depois).collect();
        let esperados: Vec<String> = pontos[..4].iter().map(|ponto| ponto.id.clone()).collect();
        assert_eq!(saem(&pontos, &[], AGORA, SEM_TETO), esperados);
    }

    #[test]
    fn protegido_nunca_sai_nem_acima_do_teto() {
        let mut pontos: Vec<PontoGuardado> = (0..30).map(|n| ponto(AGORA - 200 * UM_DIA + n * UM_MINUTO, Motivo::Salvar, 100)).collect();
        pontos[0].motivo = Motivo::AntesDeRestaurar;
        let citado = pontos[1].id.clone();
        let ultimo = pontos[29].id.clone();
        let fora = saem(&pontos, &[&citado], AGORA, 0);
        assert_eq!(fora.len(), 27, "com teto zero, saem todos os comuns");
        for id in [&pontos[0].id, &citado, &ultimo] {
            assert!(!fora.contains(id), "{id}");
        }
    }

    #[test]
    fn acima_do_teto_sai_o_mais_velho_dos_comuns_e_so_ate_caber() {
        let pontos: Vec<PontoGuardado> = (0..5).map(|n| ponto(AGORA + n * UM_MINUTO, Motivo::Salvar, 100)).collect();
        // 5 x 100 mais os 10 que todos dividem.
        assert!(saem(&pontos, &[], AGORA, 510).is_empty());
        assert_eq!(saem(&pontos, &[], AGORA, 509), [pontos[0].id.clone()]);
        assert_eq!(saem(&pontos, &[], AGORA, 310), [pontos[0].id.clone(), pontos[1].id.clone()]);
        assert!(a_tirar(&[], &HashSet::new(), AGORA, 0).is_empty());
    }

    #[test]
    fn tirar_um_ponto_varre_so_o_que_ninguem_mais_cita() -> Resultado {
        let pasta = Pasta::com_campanha("poda-objetos")?;
        let velho = criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA - 90 * UM_DIA))?.ponto.id;
        for n in 0..20 {
            pasta.gravar("maps/map_a/map.json", &format!("mapa a, versão {n}"))?;
            criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA + n * UM_MINUTO))?;
        }
        let lista = listar(pasta.dados())?;
        assert_eq!(lista.pontos.len(), 20);
        assert!(lista.pontos.iter().all(|ponto| ponto.id != velho));
        let primeira = disco::hash_de("mapa a, primeira versão".as_bytes());
        assert!(!pasta.tem(&format!("pontos/objetos/{primeira}")), "só o ponto velho citava");
        // 6 arquivos que não mudaram e 20 versões do mapa.
        assert_eq!(disco::nomes_em(&pasta.dados().join("pontos/objetos"))?.len(), 26);
        Ok(())
    }

    #[test]
    fn manifesto_ilegivel_para_a_limpeza_inteira() -> Resultado {
        let pasta = Pasta::com_campanha("poda-ilegivel")?;
        let velho = criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA - 90 * UM_DIA))?.ponto.id;
        // Um segundo ponto, para o velho ser um comum que o teto zero mandaria embora.
        pasta.gravar("maps/map_a/map.json", "mapa a, segunda versão")?;
        criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA - 89 * UM_DIA))?;
        let orfao = format!("pontos/objetos/{}", "a".repeat(64));
        for torto in ["pontos/manifestos/2026-01-01T00-00-00-000Z.json", "pontos/manifestos/copia.json"] {
            pasta.gravar(&orfao, "sem dono")?;
            pasta.gravar(torto, "isto não é um manifesto")?;
            let antes = pasta.foto_dos_pontos()?;
            let sem_espaco_nenhum = Ambiente { teto: 0, ..ambiente(AGORA) };
            let limpeza = podar(&Armazem::abrir(pasta.dados())?, &sem_espaco_nenhum, None)?;
            assert!(limpeza.parada);
            assert_eq!(pasta.foto_dos_pontos()?, antes, "{torto}");
            pasta.apagar(torto)?;
        }
        // Sem o ilegível, o órfão sai e os dois pontos ficam. Com o teto zero, sai o velho.
        podar(&Armazem::abrir(pasta.dados())?, &ambiente(AGORA), None)?;
        assert!(!pasta.tem(&orfao));
        let do_velho = format!("pontos/manifestos/{velho}.json");
        assert!(pasta.tem(&do_velho));
        podar(&Armazem::abrir(pasta.dados())?, &Ambiente { teto: 0, ..ambiente(AGORA) }, None)?;
        assert!(!pasta.tem(&do_velho));
        Ok(())
    }

    #[test]
    fn volta_que_nao_abre_tambem_para_a_limpeza() -> Resultado {
        let pasta = Pasta::com_campanha("poda-volta")?;
        criar(pasta.dados(), Motivo::Salvar, &ambiente(AGORA))?;
        pasta.gravar("pontos/volta.json", "isto não é uma intenção")?;
        let orfao = format!("pontos/objetos/{}", "a".repeat(64));
        pasta.gravar(&orfao, "sem dono")?;
        assert!(podar(&Armazem::abrir(pasta.dados())?, &ambiente(AGORA), None).is_err());
        assert!(pasta.tem(&orfao));
        Ok(())
    }

    #[test]
    fn no_teto_o_salvar_para_de_criar_e_o_guardado_ainda_nasce() -> Resultado {
        let pasta = Pasta::com_campanha("poda-teto")?;
        let apertado = |agora: u64| Ambiente { teto: 200, ..ambiente(agora) };
        // Um guardado não sai nunca: ele sozinho já passa dos 200 bytes.
        criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA))?;
        pasta.gravar("maps/map_a/map.json", &"m".repeat(200))?;
        let objetos_antes = disco::nomes_em(&pasta.dados().join("pontos/objetos"))?;
        let recusado = criar(pasta.dados(), Motivo::Salvar, &apertado(AGORA + UM_MINUTO));
        assert!(recusado.is_err_and(|erro| erro.codigo == "teto"));
        assert_eq!(disco::nomes_em(&pasta.dados().join("pontos/objetos"))?, objetos_antes, "o objeto da tentativa não sobra");

        let guardado = criar(pasta.dados(), Motivo::AntesDeRestaurar, &apertado(AGORA + 2 * UM_MINUTO))?;
        assert!(guardado.criado);
        assert_eq!(guardado.avisos.len(), 1);
        Ok(())
    }
}
