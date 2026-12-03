import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import * as AuthActions from './state/auth.actions';
import { selectAuthError, selectAuthLoading, selectCurrentUser } from './state/auth.selectors';

@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, RouterLink],
  template: `
    <main class="page">
      <section class="card" aria-labelledby="welcome-title">
        <div class="brand-mark" aria-hidden="true">p</div>
        <p class="eyebrow">MEET WITH INTENTION</p>
        <h1 id="welcome-title">{{ isRegistering() ? 'Make room for something real.' : 'Good connections start here.' }}</h1>
        <p class="intro">A more thoughtful way to find your person.</p>

        @if (currentUser()) {
          <div class="success" role="status">Welcome, {{ currentUser()?.email }}. Your account is ready.</div>
          <a mat-flat-button color="primary" class="continue" routerLink="/dashboard">Continue to your dashboard</a>
          <a mat-button class="matches-link" routerLink="/matches">View your matches and chats</a>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <mat-form-field appearance="outline">
              <mat-label>Email address</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="email">
              @if (form.controls.email.hasError('email')) { <mat-error>Enter a valid email address.</mat-error> }
              @if (form.controls.email.hasError('required')) { <mat-error>Email is required.</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Password</mat-label>
              <input matInput type="password" formControlName="password"
                     [attr.autocomplete]="isRegistering() ? 'new-password' : 'current-password'">
              @if (form.controls.password.hasError('minlength')) {
                <mat-error>Use at least 12 characters.</mat-error>
              }
            </mat-form-field>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <button mat-flat-button color="primary" class="submit" [disabled]="loading()">
              @if (loading()) { <mat-spinner diameter="20" /> }
              @else { {{ isRegistering() ? 'Create account' : 'Sign in' }} }
            </button>
          </form>
          <button type="button" class="switch" (click)="toggleMode()">
            {{ isRegistering() ? 'Already a member? Sign in' : 'New here? Create an account' }}
          </button>
          <p class="legal">By continuing, you agree to treat every connection with care.</p>
        }
      </section>
    </main>
  `,
  styles: [`
    .page { min-height: 100vh; display: grid; place-items: center; padding: 24px; background:
      radial-gradient(ellipse at 12% 12%, #dfe3fb 0, transparent 37%),
      radial-gradient(ellipse at 90% 85%, #e8def8 0, transparent 36%), #e9e9f8; }
    .card { width: min(100%, 440px); padding: 42px; border: 1px solid #ffffffb8; border-radius: 28px;
      background: #ffffffdc; box-shadow: 0 24px 80px #49304614; }
    .brand-mark { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 15px;
      color: white; background: linear-gradient(140deg, #718fe5, #9276d5); font-size: 27px; font-weight: 800; }
    .eyebrow { margin: 28px 0 10px; color: #796ebd; font-size: 11px; font-weight: 700; letter-spacing: .16em; }
    h1 { margin: 0; font-size: clamp(30px, 7vw, 42px); line-height: 1.08; letter-spacing: -.045em; }
    .intro { margin: 14px 0 28px; color: #736d78; }
    form { display: grid; gap: 7px; }
    mat-form-field { width: 100%; }
    .submit { min-height: 50px; border-radius: 14px; color: white; background: linear-gradient(110deg, #6d8ce5, #8975d5); }
    .switch { display: block; margin: 18px auto 0; border: 0; background: none; color: #6879ca; font-weight: 650; cursor: pointer; }
    .legal { margin: 28px 0 0; color: #918a94; font-size: 12px; text-align: center; }
    .continue { display: block; margin-top: 16px; padding: 12px; border-radius: 14px; color: white;
      background: linear-gradient(110deg, #6d8ce5, #8975d5); text-align: center; text-decoration: none; }
    .matches-link { display: block; margin: 8px auto 0; color: #6879ca; }
    .error { margin: -4px 0 10px; color: #b3261e; font-size: 13px; }
    .success { padding: 16px; border-radius: 12px; background: #e6f4ea; color: #1d5e36; }
    @media (max-width: 480px) { .card { padding: 30px 24px; } }
  `],
})
export class AuthPageComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly store = inject(Store);
  readonly isRegistering = signal(false);
  readonly loading = this.store.selectSignal(selectAuthLoading);
  readonly error = this.store.selectSignal(selectAuthError);
  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(320)]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
  });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    const credentials = this.form.getRawValue();
    this.store.dispatch(this.isRegistering()
      ? AuthActions.register({ credentials })
      : AuthActions.login({ credentials }));
  }

  toggleMode(): void {
    this.isRegistering.update((value) => !value);
    this.form.controls.password.reset();
  }
}
