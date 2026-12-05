import { Injectable, computed, inject, signal } from '@angular/core';
import { addDoc, collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { RESORTS_BY_SLUG } from '../data/georgia-resorts.data';
import { ResortSlug, TrailReview } from '../models/resort.model';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';

const LOCAL_REVIEWS_KEY = 'infosnow_user_reviews_v1';

const SEED_REVIEWS: TrailReview[] = [
  {
    id: 'seed-rev-1',
    resortSlug: 'gudauri',
    resortName: 'Gudauri',
    trailName: 'Sadzele 1',
    userUid: 'seed-u1',
    userEmail: 'giorgi.k@tbilisi.ge',
    userName: 'Giorgi K.',
    rating: 5,
    snowQuality: 'Polvo',
    crowdLevel: 'Fluida',
    comment: 'Nieve polvo espectacular desde los 3.279 m de Sadzele hasta Kudebi. Cero placas de hielo y visibilidad de 20 km.',
    createdAtIso: '2026-12-03T09:40:00.000Z',
    timestampMs: Date.parse('2026-12-03T09:40:00.000Z'),
    sourceKind: 'seed',
  },
  {
    id: 'seed-rev-2',
    resortSlug: 'gudauri',
    resortName: 'Gudauri',
    trailName: 'Pirveli',
    userUid: 'seed-u2',
    userEmail: 'nino.m@batumi.ge',
    userName: 'Nino M.',
    rating: 4,
    snowQuality: 'Recién pisada',
    crowdLevel: 'Moderada',
    comment: 'Muy bien pisada para calentar o debutantes; los cañones de innivación mantienen una base uniforme.',
    createdAtIso: '2026-12-02T14:15:00.000Z',
    timestampMs: Date.parse('2026-12-02T14:15:00.000Z'),
    sourceKind: 'seed',
  },
  {
    id: 'seed-rev-3',
    resortSlug: 'bakuriani',
    resortName: 'Bakuriani',
    trailName: 'Didveli 1',
    userUid: 'seed-u3',
    userEmail: 'carlos.alpine@madrid.es',
    userName: 'Carlos R.',
    rating: 5,
    snowQuality: 'Recién pisada',
    crowdLevel: 'Fluida',
    comment: 'Pista azul comodísima para esquiar en familia entre pinos. Muy buena iluminación en la bajada nocturna.',
    createdAtIso: '2026-12-02T18:22:00.000Z',
    timestampMs: Date.parse('2026-12-02T18:22:00.000Z'),
    sourceKind: 'seed',
  },
  {
    id: 'seed-rev-4',
    resortSlug: 'tetnuldi',
    resortName: 'Tetnuldi',
    trailName: 'Chvabiani',
    userUid: 'seed-u4',
    userEmail: 'lukas.powder@vienna.at',
    userName: 'Lukas B.',
    rating: 5,
    snowQuality: 'Polvo',
    crowdLevel: 'Vacía',
    comment: 'Más de 2,9 km sin cruzarte apenas con nadie. El glaciar de Tetnuldi retiene polvo seco todo el día.',
    createdAtIso: '2026-12-01T12:05:00.000Z',
    timestampMs: Date.parse('2026-12-01T12:05:00.000Z'),
    sourceKind: 'seed',
  },
  {
    id: 'seed-rev-5',
    resortSlug: 'hatsvali',
    resortName: 'Hatsvali',
    trailName: 'Tezo 1',
    userUid: 'seed-u5',
    userEmail: 'ana.svaneti@gmail.com',
    userName: 'Ana T.',
    rating: 5,
    snowQuality: 'Polvo',
    crowdLevel: 'Vacía',
    comment: 'Trazado precioso rodeado de abetos; si hay viento arriba en Tetnuldi, Hatsvali se esquía perfecto.',
    createdAtIso: '2026-12-01T15:30:00.000Z',
    timestampMs: Date.parse('2026-12-01T15:30:00.000Z'),
    sourceKind: 'seed',
  },
  {
    id: 'seed-rev-6',
    resortSlug: 'goderdzi',
    resortName: 'Goderdzi',
    trailName: 'Zanka',
    userUid: 'seed-u6',
    userEmail: 'david.adjara@gmail.com',
    userName: 'David G.',
    rating: 5,
    snowQuality: 'Polvo',
    crowdLevel: 'Vacía',
    comment: 'Espesor brutal en Adjara. Zanka y los bordes entre hayas tienen nieve virgen hasta la rodilla.',
    createdAtIso: '2026-11-30T11:10:00.000Z',
    timestampMs: Date.parse('2026-11-30T11:10:00.000Z'),
    sourceKind: 'seed',
  },
];

export interface CreateReviewPayload {
  resortSlug: ResortSlug;
  trailName: string;
  rating: number;
  snowQuality: TrailReview['snowQuality'];
  crowdLevel: TrailReview['crowdLevel'];
  comment: string;
  photoFile?: File | null;
}

@Injectable({ providedIn: 'root' })
export class ReviewsService {
  private readonly fb = inject(FirebaseService);
  private readonly auth = inject(AuthService);

  private readonly firestoreReviews = signal<TrailReview[]>([]);
  private readonly localReviews = signal<TrailReview[]>(this.loadLocalReviews());
  public readonly submitting = signal<boolean>(false);
  public readonly lastError = signal<string>('');

  public readonly allReviews = computed<TrailReview[]>(() => {
    const map = new Map<string, TrailReview>();
    for (const r of SEED_REVIEWS) map.set(r.id, r);
    for (const r of this.localReviews()) map.set(r.id, r);
    for (const r of this.firestoreReviews()) map.set(r.id, r);
    return [...map.values()].sort((a, b) => b.timestampMs - a.timestampMs);
  });

  constructor() {
    void this.loadFromFirestore();
  }

  private loadLocalReviews(): TrailReview[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(LOCAL_REVIEWS_KEY);
      return raw ? (JSON.parse(raw) as TrailReview[]) : [];
    } catch {
      return [];
    }
  }

  private saveLocalReviews(reviews: TrailReview[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(reviews));
    } catch {
      // ignore
    }
  }

  public async loadFromFirestore(): Promise<void> {
    try {
      const q = query(
        collection(this.fb.firestore, 'infosnow_reviews'),
        orderBy('timestampMs', 'desc'),
        limit(120)
      );
      const snap = await getDocs(q);
      const items: TrailReview[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Partial<TrailReview>;
        if (d.resortSlug && d.trailName && d.comment) {
          items.push({
            id: docSnap.id,
            resortSlug: d.resortSlug,
            resortName: d.resortName || RESORTS_BY_SLUG[d.resortSlug]?.name || d.resortSlug,
            trailName: d.trailName,
            userUid: d.userUid || 'uid',
            userEmail: d.userEmail || 'usuario@infosnow.ge',
            userName: d.userName || 'Esquiador',
            rating: Number(d.rating || 5),
            snowQuality: d.snowQuality || 'Polvo',
            crowdLevel: d.crowdLevel || 'Fluida',
            comment: d.comment,
            photoUrl: d.photoUrl,
            createdAtIso: d.createdAtIso || new Date().toISOString(),
            timestampMs: Number(d.timestampMs || Date.now()),
            sourceKind: 'firestore',
          });
        }
      });
      this.firestoreReviews.set(items);
    } catch {
      // Fall back quietly to local + seed if Firestore isn't populated or rules block read
    }
  }

  public async addReview(payload: CreateReviewPayload): Promise<TrailReview> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Debes iniciar sesión para publicar una opinión.');
    }

    this.submitting.set(true);
    this.lastError.set('');
    const now = Date.now();
    const createdAtIso = new Date(now).toISOString();
    const resortName = RESORTS_BY_SLUG[payload.resortSlug]?.name || payload.resortSlug;
    let uploadedPhotoUrl: string | undefined;

    try {
      if (payload.photoFile) {
        try {
          const storageRef = ref(
            this.fb.storage,
            `infosnow/reviews/${payload.resortSlug}/${now}-${payload.photoFile.name}`
          );
          await uploadBytes(storageRef, payload.photoFile);
          uploadedPhotoUrl = await getDownloadURL(storageRef);
        } catch {
          // Fallback data URL preview locally if Storage rules aren't deployed yet
          uploadedPhotoUrl = await this.readFileAsDataUrl(payload.photoFile);
        }
      }

      const baseReview: Omit<TrailReview, 'id'> = {
        resortSlug: payload.resortSlug,
        resortName,
        trailName: payload.trailName,
        userUid: user.uid,
        userEmail: user.email,
        userName: user.displayName || user.email.split('@')[0],
        rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
        snowQuality: payload.snowQuality,
        crowdLevel: payload.crowdLevel,
        comment: payload.comment.trim(),
        ...(uploadedPhotoUrl ? { photoUrl: uploadedPhotoUrl } : {}),
        createdAtIso,
        timestampMs: now,
        sourceKind: 'firestore',
      };

      try {
        const docRef = await addDoc(collection(this.fb.firestore, 'infosnow_reviews'), baseReview);
        const created: TrailReview = { ...baseReview, id: docRef.id, sourceKind: 'firestore' };
        this.firestoreReviews.set([created, ...this.firestoreReviews()]);
        return created;
      } catch {
        const localItem: TrailReview = {
          ...baseReview,
          id: `local-rev-${now}`,
          sourceKind: 'local',
        };
        const updatedLocal = [localItem, ...this.localReviews()];
        this.localReviews.set(updatedLocal);
        this.saveLocalReviews(updatedLocal);
        return localItem;
      }
    } finally {
      this.submitting.set(false);
    }
  }

  private readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }
}
