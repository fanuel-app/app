import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Aviso, Botao, Carregando, CartaoNumero, EstadoVazio } from '../../design-system/componentes';
import { dataEscrita, hojeIso, porcentagem } from '../../core/datas';
import { conferencia } from '../inscricoes/carregar';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { NOME_PARTICIPANTE, TURMA_DO_GRUPO, nomeDoGrupo, temChamada, type ResumoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeFazerChamada, podeVerEquipe, podeVerPresenca, podeVerInscricoes } from '../../core/permissoes/perfis';
import { plural } from '../../core/plural';
import { Painel } from '../painel/Painel';
import { AvisoFeriado } from '../cronograma/AvisoFeriado';
import { tituloDaData } from '../cronograma/regras';
import './inicio.css';

export function InicioGrupo({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, perfil, ano, anos } = useApp();
  const navegar = useNavigate();
  // No endereço, para o painel continuar aberto ao voltar de uma ficha.
  const [busca, setBusca] = useSearchParams();
  const painelAberto = busca.has('painel');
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
  // Fora da Crisma não há turma fixa: conta quem se inscreveu, foi a retiro ou está em célula.
  const turmaFixa = TURMA_DO_GRUPO[grupo] === 'matricula_crisma';
  const proximo = ano === anos[0] ? r.proximaData : null;
  // Um retiro de vários dias continua sendo "hoje" até acabar.
  const eHoje = !!proximo && proximo.data <= hojeIso();
  const temLista = proximo?.tipo === 'encontro' || proximo?.tipo === 'retiro';
  const emRisco = <CartaoNumero rotulo="Em risco" valor={String(r.emRisco)} contexto={<strong>muitas faltas</strong>} alerta={r.emRisco > 0} />;
  const equipe = <CartaoNumero rotulo="Servos" valor={String(r.servos)} contexto="na equipe" />;
  const cartaoEquipe = perfil && podeVerEquipe(perfil, grupo)
    ? <Link to={`/g/${grupo}/equipe`} className="cartao-link" aria-label={`Servos: ${r.servos}. Ver servos`}>{equipe}</Link>
    : equipe;
  return (
    <div className="tela inicio">
      {proximo && (
        <section className="cartao inicio__encontro" aria-label="Próxima data">
          <Link to={`/g/${grupo}/cronograma`} className="inicio__data">
            <p className="sobretitulo">{eHoje ? 'Hoje · ' : ''}{dataEscrita(proximo.data, 'longo')}</p>
            {/* O destaque é o que vai acontecer (pregação ou salinha), não o dia da semana. */}
            <h2 className="titulo-2 inicio__tema">{tituloDaData(proximo)}</h2>
            {proximo.pregador && <p className="titulo-3 inicio__pregador">{proximo.pregador}</p>}
            <AvisoFeriado grupo={grupo} d={proximo} />
          </Link>
          {temLista && perfil && podeFazerChamada(perfil, grupo) && <Botao icone="check" onClick={() => navegar(`/g/${grupo}/chamada${eHoje ? `/${proximo.id}` : ''}`)}>{eHoje ? 'Fazer chamada' : 'Abrir chamadas'}</Botao>}
        </section>
      )}
      {aConferir > 0 && (
        <Link to={`/g/${grupo}/inscricoes`} className="inicio__conferir">
          <Aviso tipo="atencao" titulo={plural(aConferir, 'inscrição para conferir', 'inscrições para conferir')} acao={<Icone nome="seta" />} />
        </Link>
      )}
      {temTurma ? (
        <section className="grade-numeros" aria-label={`Números da ${nomeDoGrupo(grupo)} ${r.ano}`}>
          <Link to={`/g/${grupo}/pessoas`} className="cartao-link" aria-label={`${turmaFixa ? 'Turma' : 'Participantes'}: ${r.participantesAtivos}. Ver participantes`}>
            <CartaoNumero rotulo={!turmaFixa ? NOME_PARTICIPANTE[grupo].varios : ano === anos[0] ? 'Turma atual' : `Turma ${r.ano}`} valor={String(r.participantesAtivos)} contexto={turmaFixa ? `saíram ${r.sairam}` : `em ${r.ano}`} />
          </Link>
          {r.presencaMediaRecente != null && <CartaoNumero rotulo="Presença" valor={porcentagem(r.presencaMediaRecente)} contexto="últimos 4 encontros" />}
          {r.presencaMediaRecente != null && (perfil && podeFazerChamada(perfil, grupo)
            ? <Link to={`/g/${grupo}/chamada/faltas`} className="cartao-link" aria-label={`Em risco: ${r.emRisco}. Ver faltas`}>{emRisco}</Link>
            : emRisco)}
          {cartaoEquipe}
        </section>
      ) : null}
      {temTurma && perfil && podeVerPresenca(perfil, grupo) && (
        <>
          <Botao variante="discreto" icone="painel" className="importar__baixar" aria-expanded={painelAberto} aria-controls="painel"
            onClick={() => setBusca(painelAberto ? {} : { painel: 'turma' }, { replace: true })}>{painelAberto ? 'Fechar painel' : 'Ver painel'}</Botao>
          {painelAberto && <Painel grupo={grupo} />}
        </>
      )}
      {temTurma && temChamada(grupo) && r.presencaMediaRecente == null && (
        <Aviso tipo="info" titulo={`Sem presença registrada em ${r.ano}`}>As chamadas deste ano ainda não foram importadas para o app.</Aviso>
      )}
      {temTurma ? null : (
        <>
          <section className="grade-numeros">
            {cartaoEquipe}
          </section>
          <EstadoVazio icone="upload" titulo="Ainda não há participantes" acao={perfil && podeEditarPessoas(perfil, grupo) ? <Link to={`/g/${grupo}/pessoas/importar`} className="fnl-btn fnl-btn--secundario"><Icone nome="upload" />Importar planilha</Link> : undefined}>
            Eles entram pela planilha das inscrições ou um a um, em Participantes.
          </EstadoVazio>
        </>
      )}
    </div>
  );
}
