import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialogComponent } from './confirm-dialog';

describe('ConfirmDialogComponent', () => {
  function crear(data: Record<string, unknown>) {
    const dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();
    return { fixture, dialogRef, el: fixture.nativeElement as HTMLElement };
  }

  it('muestra el título y el mensaje', () => {
    const { el } = crear({ titulo: 'Eliminar módulo', mensaje: '¿Seguro?' });
    expect(el.textContent).toContain('Eliminar módulo');
    expect(el.textContent).toContain('¿Seguro?');
  });

  it('cancelar cierra con false', () => {
    const { fixture, dialogRef } = crear({ titulo: 't', mensaje: 'm' });
    fixture.componentInstance.onNoClick();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });

  it('confirmar cierra con true', () => {
    const { fixture, dialogRef } = crear({ titulo: 't', mensaje: 'm' });
    fixture.componentInstance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('si pide motivo, lo devuelve sin espacios sobrantes', () => {
    const { fixture, dialogRef, el } = crear({ titulo: 't', mensaje: 'm', pedirMotivo: true });
    expect(el.querySelector('textarea')).toBeTruthy();
    fixture.componentInstance.motivo.set('  pago duplicado  ');
    fixture.componentInstance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith({ motivo: 'pago duplicado' });
  });
});
