import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { CustomersPage } from './customers-page';

describe('CustomersPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomersPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
        MessageService,
      ],
    }).compileComponents();
  });

  it('renders the customer form fields when the dialog opens', () => {
    const fixture = TestBed.createComponent(CustomersPage);
    fixture.detectChanges();

    // Antes de abrir: nenhum diálogo no DOM.
    expect(document.querySelector('input#name')).toBeNull();

    fixture.componentInstance['openCreate']();
    fixture.detectChanges();

    // Após abrir: o formulário (input de nome) deve renderizar — não só a máscara.
    const nameInput = document.querySelector('input#name');
    expect(nameInput).not.toBeNull();
  });
});
