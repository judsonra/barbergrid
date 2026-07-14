import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { App } from './app';
import { AuthService } from './core/auth/auth.service';
import { ProfileService } from './core/auth/profile.service';

describe('App', () => {
  const authServiceMock = {
    authenticated: signal(false),
    user: signal(null),
    init: () => Promise.resolve(),
    login: () => Promise.resolve(),
    logout: () => Promise.resolve(),
    getToken: () => Promise.resolve(undefined),
  };

  const profileServiceMock = {
    me: signal(null),
    hasTenant: () => false,
    role: () => null,
    load: () => Promise.resolve(null),
    canManage: () => false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: AuthService, useValue: authServiceMock },
        { provide: ProfileService, useValue: profileServiceMock },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should show the login screen when not authenticated', () => {
    const fixture = TestBed.createComponent(App);
    fixture.componentInstance['ready'].set(true);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('BarberHub');
    expect(compiled.querySelector('p-button')?.textContent).toContain('Entrar');
  });
});
