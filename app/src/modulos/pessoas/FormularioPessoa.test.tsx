// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FormularioPessoa } from './FormularioPessoa';

const criarPessoa = vi.fn<() => Promise<string>>();
vi.mock('../../core/contexto', () => ({ useApp: () => ({ dados: { criarPessoa }, ano: 2026, atualizarEstado: async () => {} }) }));

let raiz: Root;
let caixa: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => { act(() => raiz.unmount()); caixa.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('se salvar falhar, o que foi digitado continua no formulário e dá para tentar de novo', async () => {
  criarPessoa.mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce('id-novo');
  act(() => raiz.render(
    <MemoryRouter initialEntries={['/g/crisma/pessoas/nova']}>
      <Routes>
        <Route path="/g/crisma/pessoas/nova" element={<FormularioPessoa grupo="crisma" />} />
        <Route path="/g/crisma/pessoas/id-novo" element="Ficha aberta" />
      </Routes>
    </MemoryRouter>,
  ));
  const nome = () => caixa.querySelector<HTMLInputElement>('#p-nome')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nome(), 'Ana Fictícia Souza');
    nome().dispatchEvent(new Event('input', { bubbles: true }));
  });
  const salvar = () => act(async () => { caixa.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

  await salvar();
  expect(caixa.textContent).toContain('O que você escreveu continua aqui');
  expect(nome().value).toBe('Ana Fictícia Souza');

  await salvar();
  expect(criarPessoa).toHaveBeenCalledTimes(2);
  expect(caixa.textContent).toBe('Ficha aberta');
});
