//! VOLTAR NO TEMPO: os pontos da campanha (docs/planos/nenhuma-noite-se-perde).
//!
//! Um PONTO é a campanha inteira num momento: os `.json` dos mapas, das aventuras, das
//! fichas e das bibliotecas. O que entra está em `escopo.json` ([`escopo`]). Imagem,
//! áudio e vídeo ficam de fora; os do que foi apagado vão para a [`lixeira`].
//!
//! ```text
//! <appData>/pontos/
//!   objetos/<sha256>        cada conteúdo uma vez só
//!   manifestos/<id>.json    um por ponto: caminho, hash e tamanho de cada arquivo
//!   lixeira/<id>/<caminho>  o que foi apagado, com a etiqueta em lixeira/<id>.json
//!   lidos.json              hora, tamanho e hash do que já foi lido (para não reler)
//!   volta.json              a intenção de voltar, enquanto ela não termina
//!   ultima-volta.json       o resultado, até a tela contar
//!   troca/                  os arquivos da volta, montados antes da troca
//!   trazendo/               os objetos de um ponto do Google Drive, antes de entrar na lista
//!   trazidos.json           os pontos que vieram de lá, e quando (a limpeza espera por eles)
//!   envio.json              quando os pontos subiram sozinhos pela última vez
//!   trava                   aberto com trava exclusiva pelo primeiro Labirinto
//! ```
//!
//! AS REGRAS QUE NÃO PODEM CAIR:
//! - o manifesto é gravado por último (`.tmp`, `sync_all`, rename): ponto pela metade
//!   não aparece na lista ([`armazem`]);
//! - a intenção de voltar só é gravada depois de conferir, objeto por objeto, o ponto e
//!   o guardado; a volta é aplicada na ABERTURA, antes de qualquer janela ler o disco,
//!   e queda em qualquer passo termina ou se desfaz na abertura seguinte ([`volta`]);
//! - a limpeza nunca tira o último ponto, um `antes-de-restaurar` nem o que `volta.json`
//!   cita, e só varre objetos com todos os manifestos lidos ([`poda`]);
//! - só o primeiro Labirinto aberto cria, aplica, limpa, envia e traz ([`trava`]);
//! - no Google Drive nada é apagado, o manifesto também sobe por último, e o que vem de lá
//!   só entra na lista depois de conferido, hash por hash ([`no_drive`]);
//! - nenhum nome de mapa, de personagem nem texto da campanha sai em mensagem, e nada
//!   aqui escreve em log.
//!
//! POR QUE UM PLUGIN. A volta tem de rodar antes de a primeira janela existir. No tauri
//! 2.12.2, o `build()` inicia os plugins (`src/app.rs:2607`, `initialize_plugins`), e as
//! janelas de `tauri.conf.json` só nascem no evento `Ready` (`src/app.rs:1442`), na
//! função `setup` (`src/app.rs:2691`), que cria as janelas ANTES de chamar o `.setup()`
//! do app (`src/app.rs:2697`): ali já seria tarde. A pasta de dados já responde na hora do
//! plugin, porque os plugins do próprio Tauri entram antes (`src/app.rs:2552`).
//!
//! CONTRATO COM O TYPESCRIPT. Só a janela `main` chama. Argumentos em camelCase.
//!
//! | comando | argumentos | devolve |
//! |---|---|---|
//! | `pontos_criar` | `motivo` | `{ponto, criado, avisos}` (`criado: false` = nada mudou, e `ponto` é o último) |
//! | `pontos_listar` | — | `{pontos, bytes, bytesDaLixeira}`, do mais novo para o mais velho |
//! | `pontos_ler` | `id`, `caminho` | o texto do arquivo no ponto, ou `null` se o ponto não o tem |
//! | `pontos_preparar_volta` | `id`, `guardadoId` | `{arquivos}` (os do ponto); depois disto, reiniciar |
//! | `pontos_desistir_da_volta` | — | `null` (o reinício não aconteceu) |
//! | `pontos_volta_marcada` | — | `true` enquanto `volta.json` existe, em qualquer fase (na dúvida também); só olha, sem esperar ninguém |
//! | `pontos_ultima_volta` | — | `{id, quando, guardadoId, estado, avisos}` ou `null`; entregue uma vez só |
//! | `pontos_por_na_lixeira` | `caminho` | `null` (o que não existe não é erro) |
//! | `pontos_enviar` | — | `{enviados, bytesEnviados, avisos}` (`enviados` = quantos PONTOS subiram; sem conta do Google, zero, e não é erro) |
//! | `pontos_no_drive` | — | `[{driveId, id, quando, motivo, arquivos, bytes}]`, do mais novo para o mais velho (sem conta, vazio) |
//! | `pontos_trazer` | `driveId` | `{id}`: o ponto está na lista deste PC, e a volta é a de sempre |
//!
//! `motivo` = `salvar`, `abrir` ou `antes-de-restaurar`. `ponto` = `{id, quando, motivo,
//! arquivos, bytes, mudaram}`. `estado` = `voltou` ou `desfeita`.
//!
//! Erro: `{codigo, mensagem}` ([`ErroPontos`]), `mensagem` pronta para a tela. Códigos:
//! `janela`, `outro_aberto` (há outro Labirinto, que é quem cuida dos pontos),
//! `sem_espaco` (menos de 1 GB livre), `mudando` (um arquivo não parou de mudar ou está
//! preso), `teto` (só o que não pode sair já passa de 500 MB), `vazio` (ainda não há
//! campanha), `nao_existe`, `ponto_invalido` (falta ou estragou um pedaço),
//! `guardado_invalido`, `volta_no_meio` (uma volta começou e não terminou: nada de ponto
//! novo até reabrir), `pedido_invalido`, `escopo`, `disco`. Os três do Google Drive somam
//! os de `preludio/mod.rs`: `ocupado` (há uma cópia ou restauração em andamento),
//! `sem_conta`, `sem_credenciais_na_build`, `cofre`, `rede` e `google`.

mod armazem;
pub mod comandos;
mod disco;
mod escopo;
mod lixeira;
pub(crate) mod no_drive;
mod poda;
mod trava;
mod volta;

#[cfg(test)]
mod apoio;

use std::path::Path;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use serde::Serialize;
use tauri::plugin::{Builder, TauriPlugin};
use tauri::{Manager as _, Runtime};

use crate::preludio::ErroPreludio;
use trava::Trava;

const PASTA_DOS_PONTOS: &str = "pontos";
const NOME_DO_PLUGIN: &str = "pontos";
/// Quanto a abertura espera o Labirinto de antes soltar a trava, quando há uma volta
/// marcada: no reinício, o processo novo nasce antes de o velho sair
/// (tauri 2.12.2, `src/process.rs:83` e `:88`).
const ESPERA_PELO_DE_ANTES: Duration = Duration::from_secs(15);

/// Erro devolvido à webview. `codigo` é estável (o TS decide por ele); `mensagem` já vem
/// pronta e nunca leva caminho, nome ou texto da campanha.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErroPontos {
    pub codigo: &'static str,
    pub mensagem: String,
}

impl ErroPontos {
    fn novo(codigo: &'static str, mensagem: impl Into<String>) -> Self {
        Self { codigo, mensagem: mensagem.into() }
    }
}

impl std::fmt::Display for ErroPontos {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.codigo, self.mensagem)
    }
}

impl std::error::Error for ErroPontos {}

/// Os erros do Google já vêm com a mensagem pronta para a tela.
impl From<ErroPreludio> for ErroPontos {
    fn from(erro: ErroPreludio) -> Self {
        Self { codigo: erro.codigo, mensagem: erro.mensagem }
    }
}

fn erro_disco(mensagem: impl Into<String>) -> ErroPontos {
    ErroPontos::novo("disco", mensagem)
}

fn pedido_invalido(mensagem: impl Into<String>) -> ErroPontos {
    ErroPontos::novo("pedido_invalido", mensagem)
}

/// O estado dos pontos no Tauri. A `vaga` guarda a trava de quem é o primeiro Labirinto
/// aberto e, por ser um `Mutex`, faz um trabalho de disco por vez neste processo.
#[derive(Default)]
pub struct PontosEstado {
    vaga: Arc<Mutex<Option<Trava>>>,
}

impl PontosEstado {
    /// Na abertura, antes de qualquer janela: pega a trava e termina a volta marcada.
    fn abrir(&self, dados: &Path, espera: Duration) {
        let mut vaga = self.vaga.lock().unwrap_or_else(PoisonError::into_inner);
        *vaga = volta::ao_abrir(dados, espera);
    }

    /// Roda o trabalho de disco fora do worker async, um por vez.
    async fn em_fila<T, F>(&self, fazer: F) -> Result<T, ErroPontos>
    where
        T: Send + 'static,
        F: FnOnce(&mut Option<Trava>) -> Result<T, ErroPontos> + Send + 'static,
    {
        let vaga = Arc::clone(&self.vaga);
        tauri::async_runtime::spawn_blocking(move || {
            let mut vaga = vaga.lock().unwrap_or_else(PoisonError::into_inner);
            fazer(&mut vaga)
        })
        .await
        .map_err(|_| erro_disco("O trabalho no disco foi interrompido. Tente de novo."))?
    }
}

fn outro_aberto() -> ErroPontos {
    ErroPontos::novo(
        "outro_aberto",
        "Há outro Labirinto aberto, e é ele que cuida dos pontos da campanha. Feche um dos dois.",
    )
}

/// Este é o Labirinto que cuida dos pontos? Quem abriu em segundo tenta de novo a cada
/// pedido: o primeiro pode ter fechado.
fn pegar_a_vaga(vaga: &mut Option<Trava>, dados: &Path) -> Result<bool, ErroPontos> {
    if vaga.is_none() {
        *vaga = Trava::tentar(dados)?;
    }
    Ok(vaga.is_some())
}

fn exigir_a_vaga(vaga: &mut Option<Trava>, dados: &Path) -> Result<(), ErroPontos> {
    let ja_era_dele = vaga.is_some();
    if !pegar_a_vaga(vaga, dados)? {
        return Err(outro_aberto());
    }
    // O outro fechou com uma volta marcada: ele está reiniciando para aplicá-la. Este
    // processo, com a campanha de agora na memória, devolve a trava e espera.
    if !ja_era_dele && volta::ha_intencao(dados) {
        *vaga = None;
        return Err(outro_aberto());
    }
    Ok(())
}

/// O plugin que aplica a volta antes de a primeira janela nascer (ver o topo). Nunca
/// devolve erro: um erro aqui impediria o Labirinto de abrir.
pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    Builder::new(NOME_DO_PLUGIN)
        .setup(|app, _api| {
            // `try_state`, e não `state`, que derruba o app se o `manage` faltar no lib.rs.
            if let (Ok(dados), Some(estado)) = (app.path().app_data_dir(), app.try_state::<PontosEstado>()) {
                estado.abrir(&dados, ESPERA_PELO_DE_ANTES);
            }
            Ok(())
        })
        .build()
}

// ---------------------------------------------------------------------------
// Testes (pastas temporárias, dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use super::apoio::{Pasta, Resultado};
    use super::*;

    const SEM_ESPERA: Duration = Duration::ZERO;

    fn tem_a_vaga(estado: &PontosEstado, dados: &Path) -> Result<(), ErroPontos> {
        let mut vaga = estado.vaga.lock().unwrap_or_else(PoisonError::into_inner);
        exigir_a_vaga(&mut vaga, dados)
    }

    #[test]
    fn o_segundo_labirinto_nao_cuida_dos_pontos_ate_o_primeiro_fechar() -> Resultado {
        let pasta = Pasta::nova("dois-abertos")?;
        let (primeiro, segundo) = (PontosEstado::default(), PontosEstado::default());
        primeiro.abrir(pasta.dados(), SEM_ESPERA);
        segundo.abrir(pasta.dados(), SEM_ESPERA);
        assert!(tem_a_vaga(&primeiro, pasta.dados()).is_ok());
        assert!(tem_a_vaga(&segundo, pasta.dados()).is_err_and(|erro| erro.codigo == "outro_aberto"));

        drop(primeiro);
        assert!(tem_a_vaga(&segundo, pasta.dados()).is_ok(), "o primeiro fechou: a vaga é do segundo");
        Ok(())
    }

    #[test]
    fn o_segundo_labirinto_nao_aplica_a_volta_nem_toma_a_vaga_de_quem_reinicia() -> Resultado {
        let pasta = Pasta::nova("volta-do-outro")?;
        let (primeiro, segundo) = (PontosEstado::default(), PontosEstado::default());
        primeiro.abrir(pasta.dados(), SEM_ESPERA);
        pasta.gravar("pontos/volta.json", "não importa: ninguém pode abrir")?;
        segundo.abrir(pasta.dados(), SEM_ESPERA);
        assert!(pasta.ler("pontos/volta.json").is_some(), "o segundo não tocou na intenção");

        drop(primeiro);
        assert!(tem_a_vaga(&segundo, pasta.dados()).is_err_and(|erro| erro.codigo == "outro_aberto"));
        // E quem reinicia consegue a trava: o segundo não ficou com ela.
        assert!(Trava::tentar(pasta.dados())?.is_some());
        Ok(())
    }
}
