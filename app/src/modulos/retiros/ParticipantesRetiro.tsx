import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, CampoBusca, ChaveVista, EstadoVazio, Filtros, MaisOpcoes } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { baixarArquivo } from '../../core/arquivos';
import { useApp } from '../../core/contexto';
import { hojeIso } from '../../core/datas';
import { textoDoErro } from '../../core/erros';
import { gerarCsv } from '../../core/importacao/planilha';
import { buscaCombina } from '../../core/importacao/texto';
import type { PessoaNoRetiro, RetiroComInscritos, SlugGrupo, StatusInscricaoRetiro } from '../../core/dados/tipos';
import { podeEditarPessoas, podeVerContatos, podeVerObservacoes } from '../../core/permissoes/perfis';
import { formatarIdade, formatarTelefone, linkWhatsapp } from '../pessoas/formato';
import { contatosWhatsapp, jaPassou, mensagemInscricao, saudeDe } from './regras';

const POR_PAGINA = 100;
type Vista = 'inscritos' | 'sem';

/** Quem vai ao retiro e, onde há turma fixa, quem falta se inscrever. Tocar no nome mostra o resto. */
export function ParticipantesRetiro({ grupo, retiro }: { grupo: SlugGrupo; retiro: RetiroComInscritos }) {
  const { dados, perfil, atualizarEstado } = useApp();
  const [vista, setVista] = useState<Vista>('inscritos');
  const [busca, setBusca] = useState('');
  const [soSaude, setSoSaude] = useState(false);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [aberta, setAberta] = useState<string | null>(null);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; pessoaId: string; antes: StatusInscricaoRetiro | null }>();
  const [erro, setErro] = useState<string | null>(null);
  if (!perfil) return null;

  const editar = podeEditarPessoas(perfil, grupo);
  const contatos = podeVerContatos(perfil);
  const verSaude = podeVerObservacoes(perfil, grupo);
  const passou = jaPassou(retiro, hojeIso());
  // Depois do retiro, não há mais o que inscrever.
  const semInscricao = passou ? null : retiro.semInscricao;
  const inscritos = vista === 'inscritos' || !semInscricao;
  const todos = inscritos ? retiro.inscritos : semInscricao;
  const comSaude = inscritos && verSaude;
  const visiveis = todos.filter((p) => buscaCombina(busca, p.nomeBusca) && (!comSaude || !soSaude || !!saudeDe(p)));
  const filtrando = busca.trim() !== '' || (comSaude && soSaude);
  const limpar = () => { setBusca(''); setSoSaude(false); setMostrar(POR_PAGINA); };
  const colunas = [contatos && 'retiros__linha--contatos', comSaude && 'retiros__linha--saude'].filter(Boolean).join(' ');

  const mudar = async (p: PessoaNoRetiro, status: StatusInscricaoRetiro, texto: string) => {
    setErro(null);
    try {
      const antes = await dados.mudarInscricaoNoRetiro(retiro.id, p.id, status);
      setAberta(null);
      setFeito({ texto, pessoaId: p.id, antes });
      await atualizarEstado();
    } catch (e) { setErro(textoDoErro(e)); }
  };

  const baixar = () => {
    const cab = ['Nome', 'Idade', ...(contatos ? ['Celular', 'Responsável', 'Celular do responsável'] : []), ...(comSaude ? ['Saúde', 'Observação'] : [])];
    const linhas = visiveis.map((p) => [
      p.nome, p.idade,
      ...(contatos ? [formatarTelefone(p.telefone), p.responsaveis[0]?.nome, formatarTelefone(p.responsaveis[0]?.telefone)] : []),
      ...(comSaude ? [saudeDe(p), p.observacoes] : []),
    ]);
    baixarArquivo(`retiro-${grupo}-${retiro.data}-${inscritos ? 'inscritos' : 'sem-inscricao'}.csv`, gerarCsv(cab, linhas), 'text/csv;charset=utf-8');
  };

  return (
    <>
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await dados.mudarInscricaoNoRetiro(retiro.id, feito.pessoaId, feito.antes); await atualizarEstado(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {semInscricao && (
        <ChaveVista<Vista> rotulo="Quem mostrar" valor={vista} aoMudar={(v) => { setVista(v); setAberta(null); limpar(); }}
          opcoes={[['inscritos', `Inscritos ${retiro.inscritos.length}`], ['sem', `Sem inscrição ${semInscricao.length}`]]} />
      )}
      {todos.length === 0 ? (inscritos
        ? <EstadoVazio icone="pessoas" titulo={passou ? 'Ninguém anotado neste retiro' : 'Ninguém inscrito ainda'}
          acao={editar ? <Link to={`/g/${grupo}/pessoas/planilhas`} className="fnl-btn fnl-btn--secundario">Conectar a planilha</Link> : undefined}>As inscrições chegam pela planilha.</EstadoVazio>
        : <EstadoVazio icone="check" titulo="Toda a turma se inscreveu" />
      ) : (
        <>
          <Filtros resumo={[busca.trim() && `busca “${busca.trim()}”`, comSaude && soSaude && 'com alergia ou remédio']} aoLimpar={filtrando ? limpar : undefined}>
            <CampoBusca id="busca-retiro" valor={busca} aoMudar={(v) => { setBusca(v); setMostrar(POR_PAGINA); }} exemplo="Ex.: Ana Souza" />
            {comSaude && <label className="filtros__marcar"><input type="checkbox" checked={soSaude} onChange={(e) => setSoSaude(e.target.checked)} />Só com alergia, restrição ou remédio</label>}
          </Filtros>
          <div className="pessoas-contagem">
            <p className="apoio" role="status"><strong>{visiveis.length}</strong> {visiveis.length === 1 ? 'pessoa' : 'pessoas'}{filtrando && ` de ${todos.length}`}</p>
            <MaisOpcoes>
              <button type="button" onClick={baixar}><Icone nome="baixar" />Baixar planilha</button>
              {editar && <Link to={`/g/${grupo}/pessoas/planilhas`}><Icone nome="trocar" />Planilhas conectadas</Link>}
            </MaisOpcoes>
          </div>
          {visiveis.length === 0 ? <EstadoVazio icone="busca" titulo="Ninguém encontrado" acao={<Botao variante="secundario" onClick={limpar}>Limpar filtros</Botao>} /> : (
            <div className="lista-servos">
              <div className={`retiros__colunas ${colunas}`} aria-hidden="true">
                <span>Nome</span><span>Idade</span>{contatos && <span>Responsável</span>}{comSaude && <span>Saúde</span>}<span />
              </div>
              <ul className="retiros__pessoas">
                {visiveis.slice(0, mostrar).map((p) => (
                  <Linha key={p.id} grupo={grupo} p={p} retiro={retiro} inscrito={inscritos} colunas={colunas} contatos={contatos} saude={comSaude} editar={editar && !passou}
                    aberta={aberta === p.id} aoAbrir={() => setAberta(aberta === p.id ? null : p.id)}
                    aoMudar={() => (inscritos ? mudar(p, 'cancelado', `Inscrição de ${p.nome} cancelada`) : mudar(p, 'inscrito', `${p.nome}: inscrição feita`))} />
                ))}
              </ul>
            </div>
          )}
          {visiveis.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({visiveis.length - mostrar})</Botao>}
        </>
      )}
    </>
  );
}

function Linha({ grupo, p, retiro, inscrito, colunas, contatos, saude, editar, aberta, aoAbrir, aoMudar }: {
  grupo: SlugGrupo; p: PessoaNoRetiro; retiro: RetiroComInscritos; inscrito: boolean; colunas: string; contatos: boolean; saude: boolean; editar: boolean;
  aberta: boolean; aoAbrir: () => void; aoMudar: () => void;
}) {
  const idade = p.idade == null ? 'Sem idade' : formatarIdade(p.idade);
  const daSaude = saude ? saudeDe(p) : null;
  const whatsapp = contatos ? contatosWhatsapp(p) : [];
  return (
    <li>
      <button type="button" className={`lista-servos__linha retiros__linha ${colunas}`} aria-expanded={aberta} onClick={aoAbrir}>
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">{p.nome}</span>
          <span className="fnl-chamada__apoio retiros__so-celular">{[idade, daSaude && 'alergia, restrição ou remédio'].filter(Boolean).join(' · ')}</span>
          {!inscrito && p.cancelou && <span className="fnl-chamada__apoio">Cancelou a inscrição</span>}
        </span>
        <span className="retiros__so-pc">{idade}</span>
        {contatos && <span className="retiros__so-pc">{p.responsaveis[0]?.nome}</span>}
        {saude && <span className="retiros__so-pc">{daSaude}</span>}
        <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {aberta && (
        <div className="lista-servos__detalhe">
          <dl className="lista-servos__avaliacao">
            {contatos && p.telefone && <Dado rotulo="Celular">{formatarTelefone(p.telefone)}</Dado>}
            {contatos && p.responsaveis.map((r, i) => (
              <Dado key={i} rotulo={r.parentesco ? r.parentesco[0].toUpperCase() + r.parentesco.slice(1) : 'Responsável'}>{[r.nome, formatarTelefone(r.telefone)].filter(Boolean).join(' · ')}</Dado>
            ))}
            {daSaude && <Dado rotulo="Saúde">{daSaude}</Dado>}
            {saude && p.observacoes && <Dado rotulo="Observação">{p.observacoes}</Dado>}
          </dl>
          {whatsapp.length > 0 && (
            <div className="linha-botoes retiros__whatsapp">
              <span className="apoio">WhatsApp</span>
              {whatsapp.map((c) => (
                <a key={c.quem} className="fnl-btn fnl-btn--secundario" target="_blank" rel="noreferrer"
                  href={`${linkWhatsapp(c.telefone)}${inscrito ? '' : `?text=${encodeURIComponent(mensagemInscricao(c, p.nome, retiro))}`}`}
                  aria-label={`WhatsApp do ${c.quem === 'responsavel' ? 'responsável' : 'participante'}, ${c.nome}`}>{c.quem === 'responsavel' ? 'Responsável' : 'Participante'}</a>
              ))}
            </div>
          )}
          <div className="linha-botoes">
            <Link to={`/g/${grupo}/pessoas/${p.id}`} state={{ voltar: { para: `/g/${grupo}/retiros/${retiro.id}`, rotulo: retiro.nome } }} className="fnl-btn fnl-btn--discreto">Ver ficha</Link>
            {editar && <Botao variante="discreto" onClick={aoMudar}>{inscrito ? 'Cancelar inscrição' : 'Inscrever'}</Botao>}
          </div>
        </div>
      )}
    </li>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: string }) {
  return <><dt>{rotulo}</dt><dd>{children}</dd></>;
}
