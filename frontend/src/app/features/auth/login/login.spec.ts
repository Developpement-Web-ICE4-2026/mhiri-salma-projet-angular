import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { Login } from './login';

describe('Login', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const render = async () => {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('affiche les erreurs sans appeler l’API si le formulaire est vide', async () => {
    const { fixture, host } = await render();

    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(host.querySelectorAll('.field-error').length).toBeGreaterThan(0);
    http.expectNone(() => true);
  });

  it('connecte le compte de démonstration et redirige vers le tableau de bord', async () => {
    const { fixture, host } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    const demo = [...host.querySelectorAll('button')].find(b => /démo/i.test(b.textContent ?? ''))!;
    demo.click();

    const request = http.expectOne(r => r.url.endsWith('/auth/login'));
    expect(request.request.body.email).toBe('demo@taskflow.dev');
    request.flush({ success: true, message: 'ok', token: 'x.eyJleHAiOjk5OTk5OTk5OTl9.y', user: { id: 1, name: 'Alex', email: 'demo@taskflow.dev' } });
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith('/dashboard');
    expect(localStorage.getItem('taskflow.token')).toBeTruthy();
  });
});
