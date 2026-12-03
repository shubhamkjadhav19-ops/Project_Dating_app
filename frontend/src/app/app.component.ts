import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Store } from '@ngrx/store';
import { selectAccessToken } from './features/auth/state/auth.selectors';
import { PresenceClientService } from './core/presence-client.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  private readonly store = inject(Store);
  private readonly presence = inject(PresenceClientService);
  private readonly token = this.store.selectSignal(selectAccessToken);

  constructor() {
    effect(() => this.presence.connect(this.token()));
  }
}
