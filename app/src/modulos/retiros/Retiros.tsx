import { useEffect, useState } from 'react';
import { Carregando, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { Link } from 'react-router-dom';
import { podeEditarPessoas } from '../../core/permissoes/perfis';
import { dataEscrita, hojeIso } from '../../core/datas';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { doGrupo, GRUPOS_COM_RETIRO, nomeDoGrupo, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';


/**
 * Retiros do grupo no ano escolhido. Para a Inter, os retiros de todos os grupos (ela intercede em todos).
 * Primeira versão: lista com data e números. Inscrições, pagamentos, check-in e pendências chegam no C1.
 */
export function Retiros({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil } = useApp();
  const editar = !!perfil && podeEditarPessoas(perfil, grupo);
  const [retiros, setRetiros] = useState<RetiroInfo[] | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.retiros(), setRetiros), [buscar, dados, versao]);
  if (falhou || !retiros) return <Carregando falhou={falhou} oQue="os retiros" />;

  const ehInter = grupo === 'inter';
  const doAno = retiros
    .filter((r) => r.ano === ano && (ehInter ? GRUPOS_COM_RETIRO.includes(r.grupo) : r.grupo === grupo))
    .sort((a, b) => a.data.localeCompare(b.data));
  const hoje = hojeIso();

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Retiros">
        {ehInter ? `Os retiros de todos os grupos em ${ano}, com quantos servos da Inter intercederam em cada um.` : `Os retiros ${doGrupo(grupo)} em ${ano}.`}
      </CabecalhoPagina>
      {doAno.length === 0 ? (
        <EstadoVazio icone="chama" titulo={`Nenhum retiro em ${ano}`}>Os retiros aparecem aqui quando forem cadastrados ou importados.</EstadoVazio>
      ) : (
        <ul className="lista-retiros">
          {doAno.map((r) => {
            const passou = r.data <= hoje;
            return (
              <li key={r.chave} className="cartao lista-retiros__item">
                <div className="lista-retiros__cab">
                  <div>
                    <p className="sobretitulo">{dataEscrita(r.data, 'diaMes')}{passou ? '' : ' · próximo'}</p>
                    <h2 className="titulo-2" style={{ margin: 0 }}>{r.nome}</h2>
                  </div>
                  {ehInter && <EtiquetaGrupo grupo={r.grupo}>{nomeDoGrupo(r.grupo)}</EtiquetaGrupo>}
                </div>
                {passou || r.participantes + r.servos > 0 ? (
                  <dl className="lista-retiros__numeros">
                    {!ehInter && r.participantes > 0 && <div><dt>{passou ? 'Participantes' : 'Inscritos'}</dt><dd>{r.participantes}</dd></div>}
                    {!ehInter && <div><dt>Servos</dt><dd>{r.servos}</dd></div>}
                    <div><dt>Intercessão</dt><dd>{r.intercessores}</dd></div>
                  </dl>
                ) : (
                  <p className="apoio"><Icone nome="calendario" style={{ width: 16, height: 16, verticalAlign: '-3px' }} /> Ainda não aconteceu.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editar && !ehInter && doAno.length > 0 && (
        <Link to={`/g/${grupo}/pessoas/planilhas`} className="fnl-btn fnl-btn--secundario" style={{ justifySelf: 'start' }}><Icone nome="trocar" />Conectar planilha de inscrições</Link>
      )}
      <EstadoVazio icone="check" titulo="Em breve neste espaço">
        Inscrições importadas do formulário, vagas e lista de espera, pagamentos, equipe do retiro, check-in no celular e pendências (como o Saco Chorão).
      </EstadoVazio>
    </div>
  );
}
