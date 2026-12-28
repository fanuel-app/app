import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aviso, Botao, Carregando, CartaoNumero, EstadoVazio } from '../../design-system/componentes';
import { dataEscrita, hojeIso, porcentagem } from '../../core/datas';
import { conferencia } from '../inscricoes/carregar';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { nomeDoGrupo, temChamada, type ResumoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeFazerChamada, podeVerFaltas, podeVerInscricoes } from '../../core/permissoes/perfis';
import { plural } from '../../core/plural';


export function InicioGrupo({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, perfil, ano, anos } = useApp();
  const navegar = useNavigate();
  const [r, setR] = useState<ResumoGrupo | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.resumoGrupo(grupo, ano), setR), [buscar, dados, grupo, versao, ano]);
  const [aConferir, setAConferir] = useState(0);
  const vigia = !!perfil && podeVerInscricoes(perfil, grupo);
  useEffect(() => {
    setAConferir(0);
    if (vigia) conferencia(dados, grupo, ano).then((c) => setAConferir(c.itens.filter((x) => x.lista === 'conferir').length));
  }, [dados, grupo, versao, ano, vigia]);
  if (falhou || !r) return <Carregando falhou={falhou} oQue="o início do grupo" />;

  const temTurma = r.participantesAtivos > 0;
  return (
    <div className="tela">
      {r.proximoEncontro && temChamada(grupo) && ano === anos[0] && (
        <section className="cartao">
          <p className="sobretitulo">{dataEscrita(r.proximoEncontro.data, 'longo')}</p>
          <h2 className="titulo-2" style={{ margin: 0 }}>{r.proximoEncontro.nome}</h2>
          {r.proximoEncontro.conteudo && <p className="apoio">{r.proximoEncontro.conteudo}</p>}
          {perfil && podeFazerChamada(perfil, grupo) && <Botao largo icone="check" onClick={() => navegar(`/g/${grupo}/chamada${r.proximoEncontro!.data === hojeIso() ? `/${r.proximoEncontro!.id}` : ''}`)}>{r.proximoEncontro.data === hojeIso() ? 'Fazer chamada' : 'Abrir chamadas'}</Botao>}
        </section>
      )}
      {aConferir > 0 && (
        <Aviso tipo="atencao" titulo={plural(aConferir, 'inscrição para conferir', 'inscrições para conferir')} acao={<Link to={`/g/${grupo}/inscricoes`} className="fnl-btn fnl-btn--secundario">Conferir</Link>} />
      )}
      {temTurma ? (
        <section className="grade-numeros" aria-label={`Números da ${nomeDoGrupo(grupo)} ${r.ano}`}>
          <CartaoNumero rotulo={ano === anos[0] ? 'Turma atual' : `Turma ${r.ano}`} valor={String(r.participantesAtivos)} contexto={`saíram ${r.sairam}`} />
          {r.presencaMediaRecente != null && <CartaoNumero rotulo="Presença recente" valor={porcentagem(r.presencaMediaRecente)} contexto="últimos 4 encontros" />}
          {r.presencaMediaRecente != null && (perfil && podeVerFaltas(perfil, grupo)
            ? <Link to={`/g/${grupo}/faltas`} className="cartao-link" aria-label={`Em risco: ${r.emRisco}. Ver faltas`}><CartaoNumero rotulo="Em risco" valor={String(r.emRisco)} contexto={<><strong>acima do limite</strong> de faltas</>} alerta={r.emRisco > 0} /></Link>
            : <CartaoNumero rotulo="Em risco" valor={String(r.emRisco)} contexto={<><strong>acima do limite</strong> de faltas</>} alerta={r.emRisco > 0} />)}
          <CartaoNumero rotulo="Equipe" valor={String(r.servos)} contexto={`servos em ${r.ano}`} />
        </section>
      ) : null}
      {temTurma && perfil && podeVerFaltas(perfil, grupo) && <Link to={`/g/${grupo}/painel`} className="fnl-btn fnl-btn--secundario importar__baixar"><Icone nome="painel" />Ver painel</Link>}
      {temTurma && temChamada(grupo) && r.presencaMediaRecente == null && (
        <Aviso tipo="info" titulo={`Sem presença registrada em ${r.ano}`}>As chamadas deste ano ainda não foram importadas para o app.</Aviso>
      )}
      {temTurma ? null : (
        <>
          <section className="grade-numeros">
            <CartaoNumero rotulo="Equipe" valor={String(r.servos)} contexto={`servos em ${r.ano}`} />
          </section>
          <EstadoVazio icone="upload" titulo="Ainda não há participantes" acao={perfil && podeEditarPessoas(perfil, grupo) ? <Link to={`/g/${grupo}/pessoas/importar`} className="fnl-btn fnl-btn--secundario"><Icone nome="upload" />Importar planilha</Link> : undefined}>
            Eles entram pela planilha das inscrições ou um a um, em Pessoas.
          </EstadoVazio>
        </>
      )}
    </div>
  );
}
