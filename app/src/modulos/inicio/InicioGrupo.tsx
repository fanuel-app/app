import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aviso, Botao, CartaoNumero, EstadoVazio } from '../../design-system/componentes';
import { dataEscrita, hojeIso, porcentagem } from '../../core/datas';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { nomeDoGrupo, temChamada, type ResumoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeFazerChamada, podeVerFaltas } from '../../core/permissoes/perfis';


export function InicioGrupo({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, perfil, ano, anos } = useApp();
  const navegar = useNavigate();
  const [r, setR] = useState<ResumoGrupo | null>(null);
  useEffect(() => { dados.resumoGrupo(grupo, ano).then(setR); }, [dados, grupo, versao, ano]);
  if (!r) return <p className="carregando">Carregando…</p>;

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
