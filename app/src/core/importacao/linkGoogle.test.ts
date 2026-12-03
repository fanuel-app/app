import { describe, expect, it } from 'vitest';
import { lerLinkPlanilha } from './linkGoogle';

const ID = 'abcDEF0123456789_-abcDEF0123456789';
const base = `https://docs.google.com/spreadsheets/d/${ID}`;

describe('link da planilha do Google', () => {
  it('acha a planilha e a aba', () => {
    expect(lerLinkPlanilha(`${base}/edit?gid=77#gid=77`)).toEqual({ ok: true, googleId: ID, gid: 77 });
    expect(lerLinkPlanilha(` ${base}/edit?usp=sharing `)).toEqual({ ok: true, googleId: ID, gid: null });
    expect(lerLinkPlanilha(`docs.google.com/spreadsheets/u/1/d/${ID}/edit?gid=0`)).toEqual({ ok: true, googleId: ID, gid: 0 });
  });
  it('explica os links que não servem e recusa outros sites', () => {
    const e = (t: string) => { const r = lerLinkPlanilha(t); return r.ok ? 'ok' : r.erro; };
    expect(e('https://docs.google.com/forms/d/e/x/viewform')).toMatch(/formulário/);
    expect(e('https://drive.google.com/file/d/x/view')).toMatch(/Drive/);
    expect(e(`https://docs.google.com/spreadsheets/d/e/${ID}/pubhtml`)).toMatch(/publicada/);
    expect(e(`https://docs.google.com.exemplo.com/spreadsheets/d/${ID}`)).toMatch(/Só funciona/);
    expect(e('javascript:alert(1)')).not.toBe('ok');
    expect(e('oi tudo bem')).toMatch(/não parece/);
  });
});
