import { useEffect, useRef, useState } from 'react';
import type { Feito } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, EstadoVazio, MaisOpcoes } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { baixarArquivo } from '../../core/arquivos';
import { useApp } from '../../core/contexto';
import { PAI_DE_FAMILIA, type FuncaoNoRetiro, type LugarNoRetiro, type MinisterioEquipe, type RetiroComInscritos, type ServoNoRetiro, type SlugGrupo } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { gerarCsv } from '../../core/importacao/planilha';
import { plural } from '../../core/plural';
import '../equipe/equipe.css';
import { EscolherFuncoes } from './EscolherFuncoes';
import { apoioDoServo, porFuncao } from './regras';

/** O que mudou na equipe, para o aviso com "Desfazer". */
export interface MudancaNaEquipe { texto: string; antes: LugarNoRetiro[] }

/** Quem serve no retiro, por função. Tocar no nome mostra (e muda) o que a pessoa faz. */
export function EquipeRetiro({ grupo, retiro, editar, feito, setFeito, aoAdicionar, aoEscolherPais, aoVerTransporte }: {
  grupo: SlugGrupo; retiro: RetiroComInscritos; editar: boolean;
  feito: Feito<MudancaNaEquipe> | null; setFeito: (f: Feito<MudancaNaEquipe> | null) => void; aoAdicionar: () => void; aoEscolherPais: () => void; /** Só para quem cuida do transporte. */ aoVerTransporte?: () => void;
}) {
  const { dados, atualizarEstado } = useApp();
  const [ministerios, setMinisterios] = useState<MinisterioEquipe[]>([]);
  const [secao, setSecao] = useState<string | null>(null);
  const [aberta, setAberta] = useState<ServoNoRetiro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    if (!editar) return;
    dados.equipeDoGrupo(grupo, retiro.ano).then((e) => setMinisterios(e.ministerios)).catch((e: unknown) => setErro(textoDoErro(e)));
  }, [dados, editar, grupo, retiro.ano]);

  const { equipe } = retiro;
  const convidados = equipe.filter((p) => p.convidado).length;
  const mudar = async (p: ServoNoRetiro, funcoes: FuncaoNoRetiro[] | null) => {
    setErro(null);
    try {
      const antes = await dados.mudarEquipeDoRetiro(retiro.id, [{ pessoaId: p.id, funcoes }]);
      if (!funcoes) { setAberta(null); setFeito({ texto: `${p.nome} saiu da equipe do retiro`, antes }); }
      await atualizarEstado();
    } catch (e) { setErro(textoDoErro(e)); }
  };
  const baixar = () => baixarArquivo(`retiro-${grupo}-${retiro.data}-equipe.csv`,
    gerarCsv(['Nome', 'Idade', 'Funções', 'Convidado'], equipe.map((p) => [p.nome, p.idade, p.funcoes.map((f) => f.nome).join(', '), p.convidado ? 'Sim' : ''])), 'text/csv;charset=utf-8');

  const aviso = (
    <>
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await dados.mudarEquipeDoRetiro(retiro.id, feito.antes); await atualizarEstado(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
    </>
  );
  if (equipe.length === 0) {
    return <>{aviso}<EstadoVazio icone="cruz" titulo="A equipe ainda não foi montada" acao={editar ? <Botao icone="mais" onClick={aoAdicionar}>Adicionar</Botao> : undefined} /></>;
  }
  return (
    <>
      {aviso}
      <div className="pessoas-contagem">
        <p className="apoio" role="status"><strong>{equipe.length}</strong> {equipe.length === 1 ? 'pessoa' : 'pessoas'}{convidados > 0 && ` · ${plural(convidados, 'convidado', 'convidados')}`}</p>
        <MaisOpcoes>
          {editar && <button type="button" onClick={aoEscolherPais}><Icone nome="pessoas" />Escolher pais de família</button>}
          {aoVerTransporte && <button type="button" onClick={aoVerTransporte}><Icone nome="onibus" />Transporte da equipe</button>}
          <button type="button" onClick={baixar}><Icone nome="baixar" />Baixar planilha</button>
        </MaisOpcoes>
      </div>
      <ul className="lista-servos">
        {porFuncao(equipe).map((s) => {
          const estaAberta = secao === s.chave;
          // Quem está sendo mudado continua na lista até fechar, mesmo se saiu desta função.
          const pessoas = estaAberta && aberta && !s.pessoas.some((p) => p.id === aberta.id) ? [aberta, ...s.pessoas] : s.pessoas;
          return (
            <li key={s.chave}>
              <button type="button" className="lista-servos__linha retiros__funcao" aria-expanded={estaAberta} onClick={() => { setSecao(estaAberta ? null : s.chave); setAberta(null); }}>
                <span className="lista-servos__pessoa fnl-chamada__nome">{s.nome}</span>
                <span className="apoio">{s.pessoas.length}</span>
                <Icone nome="seta" className={`lista-servos__seta${estaAberta ? ' lista-servos__seta--aberta' : ''}`} />
              </button>
              {estaAberta && (
                <div className="lista-servos__detalhe">
                  <ul className="equipe__lista">
                    {pessoas.map((p) => {
                      const texto = <span className="equipe__pessoa"><span className="fnl-chamada__nome">{p.nome}</span><span className="fnl-chamada__apoio">{apoioDoServo(p, s.chave)}</span></span>;
                      if (!editar) return <li key={p.id} className="equipe__linha">{texto}</li>;
                      const aqui = aberta?.id === p.id;
                      return (
                        <li key={p.id} className="equipe__linha retiros__servo">
                          <button type="button" className="retiros__abrir" aria-expanded={aqui} onClick={() => setAberta(aqui ? null : p)}>
                            {texto}<Icone nome="seta" className={`lista-servos__seta${aqui ? ' lista-servos__seta--aberta' : ''}`} />
                          </button>
                          {aqui && <FuncoesDaPessoa pessoa={p} ministerios={ministerios} aoMudar={(f) => mudar(p, f)} />}
                        </li>
                      );
                    })}
                  </ul>
                  {editar && s.nome === PAI_DE_FAMILIA && <div><Botao variante="discreto" onClick={aoEscolherPais}>Escolher pais de família</Botao></div>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Marcar e desmarcar grava na hora, uma mudança depois da outra. */
function FuncoesDaPessoa({ pessoa, ministerios, aoMudar }: { pessoa: ServoNoRetiro; ministerios: MinisterioEquipe[]; aoMudar: (f: FuncaoNoRetiro[] | null) => Promise<void> }) {
  const [funcoes, setFuncoes] = useState(pessoa.funcoes);
  const fila = useRef(Promise.resolve());
  const gravar = (f: FuncaoNoRetiro[] | null) => { fila.current = fila.current.then(() => aoMudar(f)); };
  return (
    <div className="retiros__detalhe">
      <EscolherFuncoes titulo="O que faz no retiro" ministerios={ministerios} valor={funcoes} aoMudar={(f) => { setFuncoes(f); gravar(f); }}>
        <Botao variante="discreto" onClick={() => gravar(null)}>Tirar da equipe</Botao>
      </EscolherFuncoes>
    </div>
  );
}
