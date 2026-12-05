import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GEORGIA_RESORTS, RESORTS_BY_SLUG } from '../../core/data/georgia-resorts.data';
import { ResortSlug, TrailReview } from '../../core/models/resort.model';
import { AuthService } from '../../core/services/auth.service';
import { ReviewsService } from '../../core/services/reviews.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

@Component({
  selector: 'app-opiniones',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataOriginInfoComponent],
  template: `
    <div class="space-y-6">
      <section class="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-emerald-950/50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-2">
            <span class="badge badge-success badge-xs font-mono font-bold whitespace-nowrap">💬 COMUNIDAD INFOSNOW</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Partes de Usuarios por Pista"
              source="Opiniones guardadas en Firebase Firestore (colección infosnow_reviews) con timestamp exacto y fotos en Firebase Storage."
              caveat="Incluye partes de muestra iniciales etiquetados y todas las reseñas reales publicadas por usuarios autenticados.">
            </app-data-origin-info>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black text-white">
            Opiniones y Partes de Pistas de Usuarios
          </h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1">
            Consulta la experiencia real de esquiadores en cada pista de Georgia o inicia sesión arriba a la derecha para publicar tu parte con hora exacta.
          </p>
        </div>

        <button
          *ngIf="!auth.isAuthenticated()"
          type="button"
          (click)="auth.openLoginModal()"
          class="btn btn-sm btn-success text-slate-950 font-extrabold shrink-0">
          🔐 Entrar para Publicar Opinión
        </button>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Publish Review Card -->
        <div class="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 h-fit">
          <h2 class="text-base font-extrabold text-white">✍️ Escribir Opinión de Pista</h2>

          <div *ngIf="!auth.isAuthenticated()" class="rounded-xl bg-slate-950 border border-sky-500/35 p-4 space-y-3">
            <p class="text-xs text-slate-300 leading-relaxed">
              Si inicias sesión con cualquier cuenta (distinta de Admin), se habilitará este formulario para valorar cualquier pista de las 5 estaciones y subir foto.
            </p>
            <button type="button" (click)="auth.openLoginModal()" class="btn btn-sm btn-info text-slate-950 font-bold w-full">
              Abrir Login Firebase
            </button>
          </div>

          <form *ngIf="auth.isAuthenticated()" (ngSubmit)="submit()" class="space-y-3">
            <div class="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 text-[11px] font-mono text-emerald-300 truncate">
              Autor: {{ auth.currentUser()?.email }}
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Estación</label>
              <select
                [ngModel]="selectedResort()"
                (ngModelChange)="onResortChange($event)"
                name="selectedResort"
                class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }} ({{ r.trails.length }} pistas)</option>
              </select>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Pista</label>
              <select [(ngModel)]="selectedTrail" name="selectedTrail" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                <option *ngFor="let t of currentTrails()" [value]="t.name">{{ t.name }} · {{ t.difficultyLabel }} ({{ t.lengthDisplay }})</option>
              </select>
            </div>

            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Nota</label>
                <select [(ngModel)]="rating" name="rating" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option [ngValue]="5">5 ★</option>
                  <option [ngValue]="4">4 ★</option>
                  <option [ngValue]="3">3 ★</option>
                  <option [ngValue]="2">2 ★</option>
                  <option [ngValue]="1">1 ★</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Nieve</label>
                <select [(ngModel)]="snowQuality" name="snowQuality" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Polvo">Polvo</option>
                  <option value="Recién pisada">Pisada</option>
                  <option value="Dura">Dura</option>
                  <option value="Primavera">Primavera</option>
                  <option value="Húmeda">Húmeda</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Gente</label>
                <select [(ngModel)]="crowdLevel" name="crowdLevel" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Vacía">Vacía</option>
                  <option value="Fluida">Fluida</option>
                  <option value="Moderada">Moderada</option>
                  <option value="Concurrida">Concurrida</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Comentario</label>
              <textarea
                [(ngModel)]="comment"
                name="comment"
                rows="3"
                required
                placeholder="Describe el estado de la nieve, viento, visibilidad..."
                class="textarea textarea-bordered w-full bg-slate-950 border-slate-700 text-white text-xs"></textarea>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Foto opcional (Firebase Storage)</label>
              <input type="file" accept="image/*" (change)="onFile($event)" class="file-input file-input-xs file-input-bordered w-full bg-slate-950 border-slate-700 text-slate-300" />
            </div>

            <div *ngIf="successMsg()" class="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200">
              {{ successMsg() }}
            </div>

            <button type="submit" [disabled]="reviewsSvc.submitting() || !comment.trim()" class="btn btn-sm btn-success text-slate-950 font-extrabold w-full">
              {{ reviewsSvc.submitting() ? 'Enviando...' : 'Publicar Opinión con Hora Exacta' }}
            </button>
          </form>
        </div>

        <!-- All Reviews Table -->
        <div class="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white">📋 Historial de Opiniones ({{ displayedReviews().length }})</h2>
              <p class="text-xs text-slate-400">Todas las opiniones registran marca temporal exacta de envío.</p>
            </div>
            <input
              type="text"
              [ngModel]="filterText()"
              (ngModelChange)="filterText.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
          </div>

          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="onSort('timestampMs')" class="cursor-pointer whitespace-nowrap">Fecha / Hora {{ ind('timestampMs') }}</th>
                  <th (click)="onSort('resortName')" class="cursor-pointer whitespace-nowrap">Estación {{ ind('resortName') }}</th>
                  <th (click)="onSort('trailName')" class="cursor-pointer whitespace-nowrap">Pista {{ ind('trailName') }}</th>
                  <th (click)="onSort('rating')" class="cursor-pointer whitespace-nowrap">Nota {{ ind('rating') }}</th>
                  <th (click)="onSort('snowQuality')" class="cursor-pointer whitespace-nowrap">Nieve {{ ind('snowQuality') }}</th>
                  <th class="whitespace-nowrap">Opinión</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let rev of displayedReviews()" class="hover:bg-slate-800/40">
                  <td class="whitespace-nowrap font-mono text-[11px] text-slate-400">
                    {{ rev.createdAtIso | date:'dd/MM/yy HH:mm:ss' }}
                  </td>
                  <td class="whitespace-nowrap">
                    <a [routerLink]="['/estacion', rev.resortSlug]" class="font-bold text-sky-300 hover:underline">{{ rev.resortName }}</a>
                  </td>
                  <td class="whitespace-nowrap">
                    <div class="font-bold text-white text-xs">{{ rev.trailName }}</div>
                    <div class="text-[10px] text-slate-400">{{ rev.userName }}</div>
                  </td>
                  <td class="whitespace-nowrap font-mono text-xs text-amber-300">{{ rev.rating }}/5 ★</td>
                  <td class="whitespace-nowrap">
                    <span class="badge badge-xs badge-info whitespace-nowrap">{{ rev.snowQuality }}</span>
                  </td>
                  <td class="text-xs text-slate-200 max-w-sm">
                    <p>{{ rev.comment }}</p>
                    <img *ngIf="rev.photoUrl" [src]="rev.photoUrl" alt="Foto opinión" class="mt-1.5 h-16 rounded-lg border border-slate-700 object-cover" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class OpinionesComponent {
  public readonly auth = inject(AuthService);
  public readonly reviewsSvc = inject(ReviewsService);
  public readonly resorts = GEORGIA_RESORTS;

  public selectedResort = signal<ResortSlug>('gudauri');
  public selectedTrail = GEORGIA_RESORTS[0].trails[0].name;
  public rating = 5;
  public snowQuality: TrailReview['snowQuality'] = 'Polvo';
  public crowdLevel: TrailReview['crowdLevel'] = 'Fluida';
  public comment = '';
  public photoFile: File | null = null;
  public successMsg = signal('');

  public filterText = signal('');
  public sortState = signal<SortState>({ column: 'timestampMs', direction: 'desc' });

  public readonly currentTrails = computed(
    () => (RESORTS_BY_SLUG[this.selectedResort()] || GEORGIA_RESORTS[0]).trails
  );

  public readonly displayedReviews = computed(() =>
    sortAndFilterRows(this.reviewsSvc.allReviews(), this.filterText(), this.sortState())
  );

  public onResortChange(slug: ResortSlug): void {
    this.selectedResort.set(slug);
    this.selectedTrail = RESORTS_BY_SLUG[slug]?.trails[0]?.name || '';
  }

  public onFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    this.photoFile = input.files?.[0] || null;
  }

  public async submit(): Promise<void> {
    if (!this.comment.trim()) return;
    const trail = this.selectedTrail || this.currentTrails()[0]?.name || 'Pista';
    await this.reviewsSvc.addReview({
      resortSlug: this.selectedResort(),
      trailName: trail,
      rating: this.rating,
      snowQuality: this.snowQuality,
      crowdLevel: this.crowdLevel,
      comment: this.comment,
      photoFile: this.photoFile,
    });
    this.comment = '';
    this.photoFile = null;
    this.successMsg.set(`Opinión guardada en ${trail} (${new Date().toLocaleTimeString('es-ES')}).`);
    setTimeout(() => this.successMsg.set(''), 4500);
  }

  public onSort(c: string): void { this.sortState.set(toggleSortState(this.sortState(), c)); }
  public ind(c: string): string { return sortIndicator(this.sortState(), c); }
}
