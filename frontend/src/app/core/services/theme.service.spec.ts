import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('reprend le thème mémorisé', () => {
    localStorage.setItem('taskflow.theme', 'dark');
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('dark');
  });

  it('bascule, applique data-theme sur <html> et mémorise le choix', () => {
    const service = TestBed.inject(ThemeService);
    const start = service.theme();
    service.toggle();
    TestBed.tick();
    const next = start === 'dark' ? 'light' : 'dark';
    expect(service.theme()).toBe(next);
    expect(document.documentElement.getAttribute('data-theme')).toBe(next);
    expect(localStorage.getItem('taskflow.theme')).toBe(next);
  });
});
