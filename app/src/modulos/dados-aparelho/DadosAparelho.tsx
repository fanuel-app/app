import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aviso, Botao, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { esquecerChave } from '../../core/google/chave';
import { esquecerToken } from '../../core/google/planilhas';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { esperasConectadas } from '../inscricoes/atualizarEspera';
import { esquecerNomes } from '../../core/nomesNoAparelho';
import { lerCopia } from '../../core/dados/copia';
import { podeUsarDados } from '../../core/permissoes/perfis';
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

/** Dados: o único lugar de planilhas, cópia do app e limpeza (modo demonstração). */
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
        <h1 className="titulo-1" style={{ margin: 0 }}>Dados</h1>
        <p className="apoio">No protótipo, tudo fica guardado só neste navegador.</p>
      </div>
      {retorno && <Aviso tipo={retorno.tipo} titulo={retorno.titulo} />}
      <PlanilhasDoGrupo />
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Cópia do app</h2>
        <p className="apoio">
          {(estado?.pessoas ?? 0).toLocaleString('pt-BR')} pessoas e {(estado?.presencas ?? 0).toLocaleString('pt-BR')} presenças neste aparelho.
          Para levar para outro computador, use “Exportar tudo” aqui e “Importar tudo” lá.
        </p>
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
      <details className="cartao dados-limpeza">
        <summary>Testes e limpeza</summary>
        <div className="dados-limpeza__corpo">
          <h2 className="titulo-3" style={{ margin: 0 }}>Dados fictícios</h2>
          <p className="apoio">Pessoas inventadas, no tamanho real da Crisma, para testar e demonstrar. Carregar de novo substitui tudo o que está neste aparelho.</p>
          <Botao variante="secundario" disabled={ocupado} onClick={() => executar(async () => { await dados.carregarFicticios(); lembrarQueApagou(false); }, 'Dados fictícios carregados')}>
            {ocupado ? 'Carregando…' : 'Carregar dados fictícios'}
          </Botao>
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
        </div>
      </details>
    </div>
  );
}

/** As planilhas de um grupo: conectadas e histórico. Quem usa Dados em mais de um grupo escolhe qual. */
function PlanilhasDoGrupo() {
  const { dados, perfil, anos, versao } = useApp();
  const [busca, setBusca] = useSearchParams();
  const grupos = perfil ? GRUPOS.filter((g) => podeUsarDados(perfil, g.slug)) : [];
  const proprio = perfil && perfil.tipo !== 'coord_geral_fanuel' ? perfil.grupo : null;
  const pedido = busca.get('grupo') ?? proprio;
  const grupo = grupos.find((g) => g.slug === pedido) ?? grupos[0];
  const slug: SlugGrupo | undefined = grupo?.slug;
  const [conectadas, setConectadas] = useState<number | null>(null);
  useEffect(() => {
    if (!slug) return;
    let vale = true;
    setConectadas(null);
    Promise.all([dados.planilhasConectadas(slug), esperasConectadas(dados, slug, anos)])
      .then(([lista, esperas]) => { if (vale) setConectadas(lista.length + esperas.length); }, console.error);
    return () => { vale = false; };
  }, [dados, slug, anos, versao]);
  if (!grupo) return null;
  return (
    <>
      {grupos.length > 1 && (
        <Seletor id="grupo-dados" rotulo="Grupo" valor={grupo.slug} aoMudar={(v) => setBusca({ grupo: v }, { replace: true })}
          opcoes={grupos.map((g) => [g.slug, g.nome])} />
      )}
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Planilhas</h2>
        <p className="apoio">
          {conectadas === null ? 'Contando…' : conectadas === 0 ? `Nenhuma planilha ${doGrupo(grupo.slug)} conectada ainda.`
            : `${plural(conectadas, 'planilha conectada', 'planilhas conectadas')} ${doGrupo(grupo.slug)}.`}
        </p>
        <div className="linha-botoes">
          <Link to={`/dados/${grupo.slug}/planilhas`} className="fnl-btn fnl-btn--principal"><Icone nome="trocar" />{conectadas ? 'Abrir planilhas' : 'Conectar planilha'}</Link>
          <Link to={`/dados/${grupo.slug}/historico`} className="fnl-btn fnl-btn--secundario">Trazer histórico</Link>
        </div>
      </section>
    </>
  );
}
