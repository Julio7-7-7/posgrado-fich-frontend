import { Component, EventEmitter, OnDestroy, OnInit, Output, ElementRef, ViewChild } from '@angular/core';
import { environment } from '../../../../environments/environment';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: { sitekey: string; callback: (token: string) => void; 'expired-callback'?: () => void }) => string;
      remove: (widgetId: string) => void;
    };
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
let scriptPromise: Promise<void> | null = null;

function cargarScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar Turnstile'));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/**
 * Widget de Cloudflare Turnstile. Sin TURNSTILE_SITE_KEY configurada en el
 * environment (todavía no se creó la cuenta en Cloudflare), no renderiza
 * nada y emite un token vacío de una — el backend hace el mismo bypass
 * cuando TURNSTILE_SECRET_KEY no está seteada, así que el formulario sigue
 * funcionando en desarrollo sin bloquear por un captcha que no existe aún.
 */
@Component({
  selector: 'app-turnstile-widget',
  standalone: true,
  template: `<div #container></div>`,
})
export class TurnstileWidgetComponent implements OnInit, OnDestroy {
  @ViewChild('container', { static: true }) container!: ElementRef<HTMLElement>;
  @Output() tokenChange = new EventEmitter<string>();

  private widgetId: string | null = null;
  readonly siteKey = environment.turnstileSiteKey;

  ngOnInit(): void {
    if (!this.siteKey) {
      this.tokenChange.emit('');
      return;
    }
    cargarScript()
      .then(() => {
        if (!window.turnstile) return;
        this.widgetId = window.turnstile.render(this.container.nativeElement, {
          sitekey: this.siteKey,
          callback: (token: string) => this.tokenChange.emit(token),
          'expired-callback': () => this.tokenChange.emit(''),
        });
      })
      .catch(() => this.tokenChange.emit(''));
  }

  ngOnDestroy(): void {
    if (this.widgetId && window.turnstile) {
      window.turnstile.remove(this.widgetId);
    }
  }
}
