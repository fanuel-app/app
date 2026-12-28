import { EstadoVazio, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { hojeIso } from '../../core/datas';
import { nomeDoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { formatarData, formatarIdade, formatarTelefone, linkWhatsapp } from '../pessoas/formato';
import { contatoDe, mensagemConvite, type Convite } from './regras';

/** Quem não foi aceito no ano anterior por ser novo demais e agora já pode. O app só prepara a mensagem: quem envia é a pessoa. */
export function ParaConvidar({ grupo, convites, temNaoAceitas, aoMarcar }: {
  grupo: SlugGrupo; convites: Convite[] | null; temNaoAceitas: boolean; aoMarcar: (id: string, dia: string | null) => Promise<void>;
}) {
  const { ano } = useApp();
  if (!convites) {
    return <EstadoVazio icone="calendario" titulo={temNaoAceitas ? `Falta a regra de idade de ${ano}` : 'Ninguém para convidar'}>
      {temNaoAceitas ? 'Escreva a regra lá em cima para o app saber quem já pode participar.' : `Aparecem aqui os que não foram aceitos em ${ano - 1} por serem novos demais.`}
    </EstadoVazio>;
  }
  if (!convites.length) {
    return <EstadoVazio icone="check" titulo="Ninguém para convidar">Aparecem aqui os que não foram aceitos em {ano - 1} por serem novos demais, e já têm a idade.</EstadoVazio>;
  }
  return (
    <>
      <p className="apoio">Não foram aceitos em {ano - 1} por serem novos demais e já cabem na regra de {ano}. Quem já se inscreveu aparece marcado. O app não envia nada sozinho: toque no WhatsApp, cole o link do formulário e envie.</p>
      <ul className="lista-servos">
        {convites.map((c) => {
          const contato = contatoDe(c.dados);
          return (
            <li key={c.id} className="lista-servos__detalhe inscricoes__convite">
              <span className="lista-servos__pessoa">
                <span className="fnl-chamada__nome">{c.dados.nome}</span>
                <span className="fnl-chamada__apoio">
                  {formatarIdade(c.idade)}{contato ? ` · ${contato.responsavel ? `${contato.nome}, ` : ''}${formatarTelefone(contato.telefone)}` : ' · sem celular'}
                  {c.enviadoEm && !c.inscrito ? ` · convite enviado em ${formatarData(c.enviadoEm)}` : ''}
                </span>
              </span>
              {c.inscrito ? <p className="inscricoes__inscrito"><Icone nome="check" />Já se inscreveu</p> : (
                <div className="linha-botoes">
                  {contato && contato.telefone.length === 11 && (
                    <a className="fnl-btn fnl-btn--secundario" target="_blank" rel="noreferrer"
                      href={`${linkWhatsapp(contato.telefone)}?text=${encodeURIComponent(mensagemConvite(c.dados, nomeDoGrupo(grupo), ano))}`}>WhatsApp</a>
                  )}
                  {c.enviadoEm
                    ? <Botao variante="discreto" onClick={() => aoMarcar(c.id, null)}>Desmarcar convite</Botao>
                    : <Botao variante="secundario" icone="check" onClick={() => aoMarcar(c.id, hojeIso())}>Marcar convite enviado</Botao>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
