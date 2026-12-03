import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Store } from '@ngrx/store';
import { selectAuthError, selectCurrentUser } from '../auth/state/auth.selectors';
import { Profile } from './profile.models';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <main class="page">
      <section class="card">
        <div class="profile-banner" aria-hidden="true"></div>
        <div class="profile-body">
          @if (authError()) { <p class="error" role="alert">{{ authError() }}</p> }
          <header class="profile-heading">
            <div class="identity">
              <div class="photo-preview">
                @if (photoPreview()) {
                  <img [src]="photoPreview()" alt="Your profile photo">
                } @else {
                  <span aria-hidden="true">{{ form.controls.displayName.value.slice(0, 1).toUpperCase() || '?' }}</span>
                }
              </div>
              <div class="identity-copy">
                <h1>{{ form.controls.displayName.value || 'Your profile' }}</h1>
                <p>{{ currentUser()?.email }}</p>
              </div>
            </div>
            <div class="photo-controls">
              <label class="choose-photo">
                Choose image
                <input type="file" accept="image/jpeg,image/png" (change)="selectPhoto($event)">
              </label>
              <button mat-flat-button color="primary" type="button" class="upload-photo"
                [disabled]="!profileSaved() || !selectedPhoto() || photoUploading()" (click)="uploadPhoto()">
                @if (photoUploading()) { <mat-spinner diameter="18" /> } @else { Upload photo }
              </button>
              @if (!profileSaved()) { <p class="photo-hint">Save your details before uploading a photo.</p> }
              @if (photoError()) { <p class="error" role="alert">{{ photoError() }}</p> }
              @if (photoSaved()) { <p class="success" role="status">Your photo is uploaded.</p> }
            </div>
          </header>
          <p class="intro">Tell people a little about yourself. You must be 18 or older to use Pairly.</p>
          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="fields">
              <mat-form-field appearance="outline">
                <mat-label>Display name</mat-label>
                <input matInput formControlName="displayName" maxlength="40" autocomplete="nickname">
                @if (form.controls.displayName.hasError('minlength')) {
                  <mat-error>Use at least 2 characters.</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Date of birth</mat-label>
                <input matInput type="date" formControlName="birthDate" autocomplete="bday">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Gender</mat-label>
                <input matInput formControlName="gender" maxlength="24">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Interested in</mat-label>
                <input matInput formControlName="interestedIn" maxlength="24">
              </mat-form-field>
              <mat-form-field appearance="outline" class="bio-field">
                <mat-label>A few words about you</mat-label>
                <textarea matInput formControlName="bio" maxlength="500" rows="4"></textarea>
                <mat-hint align="end">{{ form.controls.bio.value.length }}/500</mat-hint>
              </mat-form-field>
            </div>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            @if (saved()) { <p class="success" role="status">Your profile is saved.</p> }
            <button mat-flat-button color="primary" class="submit" [disabled]="saving()">
              @if (saving()) { <mat-spinner diameter="20" /> } @else { Save profile }
            </button>
          </form>
          <section class="email-section" aria-labelledby="email-heading">
            <h2 id="email-heading">My email address</h2>
            <div class="email-row">
              <span class="email-icon" aria-hidden="true">✉</span>
              <div>
                <strong>{{ currentUser()?.email }}</strong>
                <span>Used for your Pairly account</span>
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  `,
  styles: [`
    .page { min-height: 0; display: block; padding: 0; background: transparent; }
    .card { width: min(100%, 1100px); overflow: hidden; border: 1px solid #edf0f5;
      border-radius: 18px; background: #fff; color: #263248; }
    .profile-banner { min-height: 76px; background: linear-gradient(105deg, #b8d7f4 0%, #dce5ef 54%, #fbf5dc 100%); }
    .profile-body { padding: 22px 28px 28px; }
    .profile-heading { display: flex; align-items: center; justify-content: space-between; gap: 22px; }
    .identity { display: flex; min-width: 0; align-items: center; gap: 14px; }
    .identity-copy { min-width: 0; }
    .identity-copy h1 { overflow: hidden; margin: 0 0 5px; color: #29364d; font-size: 18px; font-weight: 650;
      letter-spacing: -.02em; text-overflow: ellipsis; white-space: nowrap; }
    .identity-copy p { overflow: hidden; margin: 0; color: #8993a3; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .photo-preview { display: grid; width: 58px; height: 58px; flex: 0 0 58px; place-items: center;
      overflow: hidden; border-radius: 50%; background: linear-gradient(145deg, #e8f1ff, #fff0ef);
      color: #7481c9; font-size: 23px; font-weight: 700; }
    .photo-preview img { width: 100%; height: 100%; object-fit: cover; }
    .photo-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; }
    .choose-photo { position: relative; display: inline-flex; min-height: 36px; align-items: center;
      justify-content: center; padding: 0 13px; border: 1px solid #e8edf5; border-radius: 8px;
      background: #f7f9fc; color: #6079bb; cursor: pointer; font-size: 12px; }
    .choose-photo input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
    .choose-photo:focus-within { outline: 2px solid #6d8ce5; outline-offset: 2px; }
    .upload-photo { min-height: 36px; border-radius: 8px; background: #4387f7; color: white; font-size: 12px; }
    .photo-controls .photo-hint, .photo-controls .error, .photo-controls .success { width: 100%; margin: 0; text-align: right; }
    .photo-controls .photo-hint { color: #8993a3; font-size: 11px; }
    .intro { margin: 16px 0 18px; color: #7d8798; font-size: 12px; line-height: 1.6; }
    form { display: grid; gap: 4px; }
    .fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 18px; }
    mat-form-field { width: 100%; }
    .bio-field { grid-column: 1 / -1; }
    .submit { min-height: 40px; justify-self: end; padding-inline: 18px; border-radius: 8px; background: #4387f7;
      color: white; font-size: 12px; }
    .email-section { margin-top: 20px; padding-top: 18px; border-top: 1px solid #edf0f5; }
    .email-section h2 { margin: 0 0 12px; color: #303d53; font-size: 14px; font-weight: 650; }
    .email-row { display: flex; align-items: center; gap: 11px; }
    .email-icon { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 50%; background: #edf4ff;
      color: #4387f7; font-size: 15px; }
    .email-row div { display: grid; gap: 4px; }
    .email-row strong { color: #414e63; font-size: 12px; font-weight: 550; }
    .email-row div span { color: #929bab; font-size: 10px; }
    .error { color: #b3261e; font-size: 13px; }
    .success { padding: 10px 12px; border-radius: 9px; background: #eaf6ed; color: #1d5e36; font-size: 12px; }
    @media (max-width: 640px) {
      .profile-body { padding: 18px 16px 22px; }
      .profile-heading { align-items: flex-start; flex-direction: column; gap: 16px; }
      .photo-controls { justify-content: flex-start; }
      .photo-controls .photo-hint, .photo-controls .error, .photo-controls .success { text-align: left; }
      .fields { grid-template-columns: 1fr; gap: 0; }
      .bio-field { grid-column: auto; }
      .submit { justify-self: stretch; }
    }
  `],
})
export class ProfilePageComponent implements OnInit, OnDestroy {
  private readonly formBuilder = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly store = inject(Store);
  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly authError = this.store.selectSignal(selectAuthError);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly error = signal<string | null>(null);
  readonly photoPreview = signal<string | null>(null);
  readonly selectedPhoto = signal<File | null>(null);
  readonly photoUploading = signal(false);
  readonly photoSaved = signal(false);
  readonly photoError = signal<string | null>(null);
  readonly profileSaved = signal(false);
  private photoObjectUrl: string | null = null;
  readonly form = this.formBuilder.nonNullable.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]],
    birthDate: ['', Validators.required],
    bio: ['', Validators.maxLength(500)],
    gender: ['', [Validators.required, Validators.maxLength(24)]],
    interestedIn: ['', [Validators.required, Validators.maxLength(24)]],
  });

  ngOnInit(): void {
    this.http.get<Profile>('/api/v1/profiles/me').subscribe({
      next: (profile) => {
        this.form.patchValue({ ...profile, bio: profile.bio ?? '' });
        this.profileSaved.set(true);
        if (profile.photoUrl) {
          this.loadPhoto(profile.photoUrl);
        }
      },
      error: (error: HttpErrorResponse) => {
        if (error.status !== 404) {
          this.error.set('Unable to load your profile. Please try again.');
        }
      },
    });
  }

  ngOnDestroy(): void {
    this.revokePhotoPreview();
  }

  selectPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.selectedPhoto.set(null);
    this.photoError.set(null);
    this.photoSaved.set(false);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.photoError.set('Choose a JPEG or PNG image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.photoError.set('Choose an image that is 5 MB or smaller.');
      return;
    }
    this.revokePhotoPreview();
    this.photoObjectUrl = URL.createObjectURL(file);
    this.photoPreview.set(this.photoObjectUrl);
    this.selectedPhoto.set(file);
  }

  uploadPhoto(): void {
    const file = this.selectedPhoto();
    if (!this.profileSaved() || !file || this.photoUploading()) {
      return;
    }
    const body = new FormData();
    body.append('photo', file);
    this.photoUploading.set(true);
    this.photoError.set(null);
    this.photoSaved.set(false);
    this.http.post<Profile>('/api/v1/profiles/me/photo', body).subscribe({
      next: () => {
        this.selectedPhoto.set(null);
        this.photoSaved.set(true);
        this.photoUploading.set(false);
        window.dispatchEvent(new Event('profile-photo-updated'));
      },
      error: (error: HttpErrorResponse) => {
        this.photoError.set(error.status === 413
          ? 'Choose an image that is 5 MB or smaller.'
          : 'Unable to upload your photo. Please try again.');
        this.photoUploading.set(false);
      },
    });
  }

  private loadPhoto(url: string): void {
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (photo) => {
        this.revokePhotoPreview();
        this.photoObjectUrl = URL.createObjectURL(photo);
        this.photoPreview.set(this.photoObjectUrl);
      },
      error: () => this.photoError.set('Unable to load your profile photo.'),
    });
  }

  private revokePhotoPreview(): void {
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
    this.photoPreview.set(null);
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.saved.set(false);
    this.error.set(null);
    this.http.put<Profile>('/api/v1/profiles/me', this.form.getRawValue()).subscribe({
      next: (profile) => {
        this.form.patchValue({ ...profile, bio: profile.bio ?? '' });
        this.profileSaved.set(true);
        this.saved.set(true);
        this.saving.set(false);
      },
      error: () => {
        this.error.set('Unable to save your profile. Please try again.');
        this.saving.set(false);
      },
    });
  }
}
