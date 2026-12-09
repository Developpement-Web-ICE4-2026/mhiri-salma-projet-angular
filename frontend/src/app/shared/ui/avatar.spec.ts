import { TestBed } from '@angular/core/testing';

import { Avatar } from './avatar';

describe('Avatar', () => {
  const render = async (src: string | null) => {
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('name', 'Inès Laurent');
    fixture.componentRef.setInput('src', src);
    await fixture.whenStable();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('affiche les initiales sans photo', async () => {
    const { host } = await render(null);
    expect(host.textContent?.trim()).toBe('IL');
  });

  it('sert les photos envoyées depuis l’origine de l’API', async () => {
    const { host } = await render('/uploads/avatars/1-abc.jpg');
    expect(host.querySelector('img')?.getAttribute('src')).toBe('http://localhost:5000/uploads/avatars/1-abc.jpg');
  });

  it('revient aux initiales si l’image ne charge pas', async () => {
    const { fixture, host } = await render('https://example.com/absente.jpg');
    host.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent?.trim()).toBe('IL');
  });
});
