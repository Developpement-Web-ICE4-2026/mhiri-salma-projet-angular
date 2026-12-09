import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Register } from './register';

describe('Register', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const type = (host: HTMLElement, id: string, value: string) => {
    const input = host.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  it('refuse des mots de passe différents', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;

    type(host, 'name', 'Camille Martin');
    type(host, 'email', 'camille@example.com');
    type(host, 'password', 'Motdepasse1!');
    type(host, 'confirmPassword', 'Autre1!');
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(host.querySelector('#confirm-error')?.textContent).toContain('ne correspondent pas');
    http.expectNone(() => true);
  });
});
