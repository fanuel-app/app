import { useNavigate } from 'react-router-dom';
import { LogoChamas } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { grupoInicial, PERFIS_DEMONSTRACAO, rotuloPerfil, type Perfil } from '../../core/permissoes/perfis';

/** Primeira tela. Protótipo: escolher o perfil ("Ver como"). Produção: "Entrar com Google". */
export function TelaEntrada() {
  const { escolherPerfil } = useApp();
  const navegar = useNavigate();
  const entrar = (p: Perfil) => {
    escolherPerfil(p);
    const g = grupoInicial(p);
    navegar(g ? `/g/${g}` : '/nucleo');
  };
  return (
    <div className="entrada">
      <div className="entrada__conteudo">
        <LogoChamas className="entrada__logo" alt="Fanuel" />
        <h1 className="entrada__titulo">Como você quer ver o app?</h1>
        <p className="entrada__texto">No protótipo, escolha um perfil para ver o que cada pessoa enxerga.</p>
        <div className="entrada__perfis">
          {PERFIS_DEMONSTRACAO.map(({ perfil, descricao }) => (
            <button key={rotuloPerfil(perfil)} type="button" className="entrada__perfil" onClick={() => entrar(perfil)}>
              <span>{rotuloPerfil(perfil)}<small>{descricao}</small></span>
              <Icone nome="seta" />
            </button>
          ))}
        </div>
        <div className="entrada__aviso"><Icone nome="info" /><span>Modo demonstração: os dados ficam só neste aparelho.</span></div>
      </div>
    </div>
  );
}
