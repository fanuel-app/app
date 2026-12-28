import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao, CartaoNumero, Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { esquecerChave } from '../../core/google/chave';
import { esquecerToken } from '../../core/google/planilhas';
import { textoDoErro } from '../../core/erros';
import { esquecerNomes } from '../../core/nomesNoAparelho';
import { lerCopia } from '../../core/dados/copia';
import { podeEditarPessoas } from '../../core/permissoes/perfis';
import { GRUPOS, doGrupo, type SlugGrupo } from '../../core/dados/tipos';
import type { Copia } from '../../core/dados/repositorio';

/** Marca que a pessoa apagou tudo de propósito, para o app não carregar os dados fictícios sozinho na próxima visita. */
function lembrarQueApagou(apagou: boolean) {
  try {
    if (apagou) localStorage.setItem('fanuel.apagouDados', '1');
    else localStorage.removeItem('fanuel.apagouDados');
  } catch { /* sem armazenamento */ }
}

type Retorno = { tipo: 'sucesso' | 'erro'; titulo: string } | null;

/** Dados guardados neste aparelho (modo demonstração). */
export function DadosAparelho() {
  const { dados, estado, atualizarEstado } = useApp();
  const [ocupado, setOcupado] = useState(false);
  const [retorno, setRetorno] = useState<Retorno>(null);
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [copia, setCopia] = useState<{ nome: string; conteudo: Copia } | null>(null);

  // Os botões ficam lá embaixo no celular: sobe até o aviso, para a pessoa ver o que aconteceu.
  const topo = useRef<HTMLDivElement>(null);
  useEffect(() => { if (retorno) topo.current?.scrollIntoView({ block: 'start' }); }, [retorno]);

  const executar = async (acao: () => Promise<void>, sucesso: string) => {
    setOcupado(true);
    setRetorno(null);
    try {
      await acao();
      await atualizarEstado();
      setRetorno({ tipo: 'sucesso', titulo: sucesso });
    } catch (e) {
      setRetorno({ tipo: 'erro', titulo: textoDoErro(e, 'Não deu certo. Recarregue a página e tente de novo.') });
    } finally {
      setOcupado(false);
      setConfirmarApagar(false);
    }
  };

  const exportar = async () => {
    const c = await dados.exportarTudo();
    baixarArquivo(`fanuel-copia-${hojeIso()}.json`, JSON.stringify(c), 'application/json');
    setRetorno({ tipo: 'sucesso', titulo: 'Cópia baixada. Guarde o arquivo em lugar seguro.' });
  };

  const escolherCopia = async (f: File | undefined) => {
    if (!f) return;
    setRetorno(null);
    try {
      setCopia({ nome: f.name, conteudo: lerCopia(JSON.parse(await f.text())) });
    } catch (e) {
      setRetorno({ tipo: 'erro', titulo: textoDoErro(e, 'Este arquivo não é uma cópia do app do Fanuel. Nada foi alterado.') });
    }
  };

  return (
    <div className="tela" ref={topo}>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Dados deste aparelho</h1>
        <p className="apoio">No protótipo, tudo fica guardado só neste navegador. Outra pessoa, em outro computador, não vê o que você mudou aqui.</p>
      </div>
      {retorno && <Aviso tipo={retorno.tipo} titulo={retorno.titulo} />}
      <ImportarPlanilha />
      <section className="grade-numeros">
        <CartaoNumero rotulo="Pessoas" valor={(estado?.pessoas ?? 0).toLocaleString('pt-BR')} contexto="neste aparelho" />
        <CartaoNumero rotulo="Presenças" valor={(estado?.presencas ?? 0).toLocaleString('pt-BR')} contexto="registradas" />
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Dados fictícios</h2>
        <p className="apoio">Pessoas inventadas, no tamanho real da Crisma, para testar e demonstrar. Carregar de novo substitui tudo o que está neste aparelho.</p>
        <Botao variante="secundario" disabled={ocupado} onClick={() => executar(async () => { await dados.carregarFicticios(); lembrarQueApagou(false); }, 'Dados fictícios carregados')}>
          {ocupado ? 'Carregando…' : 'Carregar dados fictícios'}
        </Botao>
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Levar para outro aparelho</h2>
        <p className="apoio">“Exportar tudo” baixa um arquivo com todos os dados deste aparelho. No outro computador, abra o app e use “Importar tudo” com esse arquivo.</p>
        <Aviso tipo="atencao" titulo="O arquivo tem dados pessoais">
          Guarde num lugar só seu (pendrive ou Drive com acesso restrito). Não mande em grupos e nunca coloque no GitHub.
        </Aviso>
        <div className="linha-botoes">
          <Botao variante="secundario" icone="baixar" disabled={ocupado} onClick={exportar}>Exportar tudo</Botao>
          {!copia && (
            <label className="fnl-btn fnl-btn--discreto arquivo-botao">
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void escolherCopia(e.target.files?.[0]); e.target.value = ''; }} />
              Importar tudo
            </label>
          )}
        </div>
        {copia && (
          <>
            <Aviso tipo="atencao" titulo={`Substituir tudo pelo arquivo ${copia.nome}?`}>
              Tudo o que está neste aparelho hoje some e entra o que está na cópia ({(copia.conteudo.tabelas.pessoas.length).toLocaleString('pt-BR')} pessoas,
              exportada em {new Date(copia.conteudo.exportadaEm).toLocaleDateString('pt-BR')}).
            </Aviso>
            <div className="linha-botoes">
              <Botao variante="perigo" disabled={ocupado} onClick={() => executar(async () => { await dados.importarTudo(copia.conteudo); lembrarQueApagou(false); setCopia(null); }, 'Cópia importada')}>Sim, substituir</Botao>
              <Botao variante="discreto" onClick={() => setCopia(null)}>Cancelar</Botao>
            </div>
          </>
        )}
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Apagar tudo</h2>
        <p className="apoio">Remove todas as pessoas, presenças, planilhas conectadas, o seu nome e a chave do Google deste aparelho. Não dá para desfazer.</p>
        {!confirmarApagar ? (
          <Botao variante="perigo" disabled={ocupado} onClick={() => setConfirmarApagar(true)}>Apagar dados deste aparelho</Botao>
        ) : (
          <div className="linha-botoes">
            <Botao variante="perigo" disabled={ocupado} onClick={() => executar(async () => { lembrarQueApagou(true); await dados.apagarTudo(); esquecerNomes(); await esquecerChave(); esquecerToken(); }, 'Dados apagados deste aparelho')}>Sim, apagar tudo</Botao>
            <Botao variante="discreto" onClick={() => setConfirmarApagar(false)}>Cancelar</Botao>
          </div>
        )}
      </section>
    </div>
  );
}

/** Atalho para importar planilha, para quem edita as fichas. Quem edita mais de um grupo escolhe qual. */
function ImportarPlanilha() {
  const { perfil } = useApp();
  const grupos = perfil ? GRUPOS.filter((g) => podeEditarPessoas(perfil, g.slug)) : [];
  const proprio = perfil && perfil.tipo !== 'coord_geral_fanuel' ? perfil.grupo : null;
  const [escolhido, setEscolhido] = useState<SlugGrupo | null>(proprio);
  const grupo = grupos.find((g) => g.slug === escolhido) ?? grupos[0];
  if (!grupo) return null;
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Importar planilha</h2>
      <p className="apoio">Traga para a lista de participantes {doGrupo(grupo.slug)} as respostas de um formulário.</p>
      {grupos.length > 1 && (
        <Seletor id="grupo-importar" rotulo="Grupo" valor={grupo.slug} aoMudar={(v) => setEscolhido(v as SlugGrupo)}
          opcoes={grupos.map((g) => [g.slug, g.nome])} />
      )}
      <Link to={`/g/${grupo.slug}/pessoas/importar`} className="fnl-btn fnl-btn--principal">Importar planilha</Link>
    </section>
  );
}
