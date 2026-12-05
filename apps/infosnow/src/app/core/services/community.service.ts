import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { buildMockCommunityBundle } from '../data/community-mock.data';
import { RESORTS_BY_SLUG } from '../data/georgia-resorts.data';
import {
  DirectChatMessage,
  DirectChatThreadSummary,
  GroupChatMessage,
  GroupSkiAnnouncement,
  SkiCalendarMeeting,
  SkierBlockRecord,
  SkierGender,
  SkierLookingFor,
  SkierProfile,
  SkierSwipeAction,
  SkierVideoItem,
  TargetGenderPreference,
  buildDirectThreadId,
  resolveNationalityFlag,
} from '../models/community.model';
import { ResortSlug } from '../models/resort.model';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';

const LS_PREFIX = 'infosnow_community_v1_';
const LS_MOCK_KEY = `${LS_PREFIX}mock_enabled`;
const LS_PROFILES_KEY = `${LS_PREFIX}profiles`;
const LS_CALENDAR_KEY = `${LS_PREFIX}calendar`;
const LS_TRIPS_KEY = `${LS_PREFIX}trips`;
const LS_GMSGS_KEY = `${LS_PREFIX}group_messages`;
const LS_DMSGS_KEY = `${LS_PREFIX}direct_messages`;
const LS_SWIPES_KEY = `${LS_PREFIX}swipes`;
const LS_BLOCKS_KEY = `${LS_PREFIX}blocks`;

export interface SaveProfilePayload {
  displayName: string;
  age: number;
  sex: SkierGender;
  nationality: string;
  languages: string[];
  discipline: SkierProfile['discipline'];
  level: SkierProfile['level'];
  favoriteResort: ResortSlug;
  bio: string;
  photos: string[];
  videos: SkierVideoItem[];
  lookingFor: SkierLookingFor;
}

export interface CreateCalendarMeetingPayload {
  resortSlug: ResortSlug;
  dateYmd: string;
  meetingTime: string;
  meetingPoint: string;
  meetingPointDetails: string;
  wantsToMeet: boolean;
  targetSex: TargetGenderPreference;
  targetAgeMin: number;
  targetAgeMax: number;
  targetCompanionType: SkiCalendarMeeting['targetCompanionType'];
  notes: string;
}

export interface CreateGroupTripPayload {
  title: string;
  description: string;
  resortSlug: ResortSlug;
  specificPlace: string;
  meetingPoint: string;
  meetingTime: string;
  startDateYmd: string;
  endDateYmd: string;
  minAge: number;
  maxAge: number;
  allowedSex: GroupSkiAnnouncement['allowedSex'];
  spokenLanguages: string[];
  skiLevel: GroupSkiAnnouncement['skiLevel'];
  maxParticipants: number;
}

export interface IncomingContactRequestItem {
  swipe: SkierSwipeAction;
  profile: SkierProfile;
  alreadySwipedDirection: 'right' | 'left' | null;
}

export interface ProfileDemographicsStats {
  totalProfiles: number;
  avgAge: number;
  totalNationalities: number;
  totalLanguages: number;
  bySex: Array<{ label: SkierGender; count: number; pct: number }>;
  byAgeBracket: Array<{ label: string; count: number; pct: number }>;
  byNationality: Array<{ nationality: string; flag: string; count: number; pct: number }>;
  byLanguage: Array<{ language: string; count: number; pct: number }>;
  byResort: Array<{ resortSlug: ResortSlug; resortName: string; count: number; pct: number }>;
}

@Injectable({ providedIn: 'root' })
export class CommunityService {
  private readonly fb = inject(FirebaseService);
  private readonly auth = inject(AuthService);

  public readonly mockModeEnabled = signal<boolean>(this.readLocalBoolean(LS_MOCK_KEY, false));
  public readonly mockBusy = signal<boolean>(false);
  public readonly loading = signal<boolean>(false);
  public readonly firestoreSyncOk = signal<boolean>(false);
  public readonly lastError = signal<string>('');

  public readonly profiles = signal<SkierProfile[]>(this.readLocalArray<SkierProfile>(LS_PROFILES_KEY));
  public readonly calendarMeetings = signal<SkiCalendarMeeting[]>(
    this.readLocalArray<SkiCalendarMeeting>(LS_CALENDAR_KEY)
  );
  public readonly groupTrips = signal<GroupSkiAnnouncement[]>(
    this.readLocalArray<GroupSkiAnnouncement>(LS_TRIPS_KEY)
  );
  public readonly groupMessages = signal<GroupChatMessage[]>(
    this.readLocalArray<GroupChatMessage>(LS_GMSGS_KEY)
  );
  public readonly directMessages = signal<DirectChatMessage[]>(
    this.readLocalArray<DirectChatMessage>(LS_DMSGS_KEY)
  );
  public readonly swipes = signal<SkierSwipeAction[]>(this.readLocalArray<SkierSwipeAction>(LS_SWIPES_KEY));
  public readonly blocks = signal<SkierBlockRecord[]>(this.readLocalArray<SkierBlockRecord>(LS_BLOCKS_KEY));

  public readonly myProfile = computed<SkierProfile | null>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return null;
    return this.profiles().find((p) => p.uid === uid) || null;
  });

  public readonly myBlockedUids = computed<Set<string>>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return new Set();
    return new Set(this.blocks().filter((b) => b.blockerUid === uid).map((b) => b.blockedUid));
  });

  public readonly myBlocksList = computed<SkierBlockRecord[]>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return [];
    return this.blocks()
      .filter((b) => b.blockerUid === uid)
      .sort((a, b) => b.timestampMs - a.timestampMs);
  });

  public readonly incomingContactRequests = computed<IncomingContactRequestItem[]>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return [];
    const allProfiles = this.profiles();
    const allSwipes = this.swipes();
    const mySwipesMap = new Map<string, 'right' | 'left'>();
    for (const s of allSwipes) {
      if (s.fromUid === uid) mySwipesMap.set(s.toUid, s.direction);
    }

    const incoming = allSwipes
      .filter((s) => s.toUid === uid && s.direction === 'right' && !this.isBlockedBetween(uid, s.fromUid))
      .sort((a, b) => b.timestampMs - a.timestampMs);

    return incoming.map((s) => {
      const found = allProfiles.find((p) => p.uid === s.fromUid);
      const fallbackProfile: SkierProfile = found || {
        uid: s.fromUid,
        email: s.fromEmail,
        displayName: s.fromName,
        age: s.fromAge || 28,
        sex: s.fromSex || 'Hombre',
        nationality: s.fromNationality || 'Georgia',
        nationalityFlag: s.fromFlag || resolveNationalityFlag(s.fromNationality || 'Georgia'),
        languages: ['Inglés'],
        discipline: 'Esquí',
        level: 'Intermedio',
        favoriteResort: 'gudauri',
        bio: 'Esquiador interesado en conectar contigo.',
        photos: s.fromPhoto ? [s.fromPhoto] : ['/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg'],
        videos: [],
        lookingFor: {
          targetSex: 'Todos',
          minAge: 18,
          maxAge: 60,
          targetNationalities: [],
          targetLanguages: [],
          companionType: 'Ambos',
          description: '',
        },
        createdAtIso: s.createdAtIso,
        updatedAtIso: s.createdAtIso,
        timestampMs: s.timestampMs,
        isMock: s.isMock,
      };
      return {
        swipe: s,
        profile: fallbackProfile,
        alreadySwipedDirection: mySwipesMap.get(s.fromUid) || null,
      };
    });
  });

  public readonly outgoingRightSwipes = computed<SkierSwipeAction[]>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return [];
    return this.swipes()
      .filter((s) => s.fromUid === uid && s.direction === 'right' && !this.isBlockedBetween(uid, s.toUid))
      .sort((a, b) => b.timestampMs - a.timestampMs);
  });

  public readonly allDirectThreadsForAdmin = computed<DirectChatThreadSummary[]>(() => {
    return this.groupMessagesIntoThreads(this.directMessages());
  });

  public readonly myDirectThreads = computed<DirectChatThreadSummary[]>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return [];
    const mine = this.directMessages().filter(
      (m) =>
        (m.senderUid === uid || m.receiverUid === uid) &&
        !this.isBlockedBetween(uid, m.senderUid === uid ? m.receiverUid : m.senderUid)
    );
    return this.groupMessagesIntoThreads(mine);
  });

  public readonly profileStats = computed<ProfileDemographicsStats>(() => {
    const list = this.profiles();
    const total = list.length;
    const avgAge =
      total > 0 ? Math.round((list.reduce((sum, p) => sum + (Number(p.age) || 28), 0) / total) * 10) / 10 : 0;

    const sexes: SkierGender[] = ['Mujer', 'Hombre', 'No binario'];
    const bySex = sexes.map((label) => {
      const count = list.filter((p) => p.sex === label).length;
      return { label, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 };
    });

    const brackets: Array<{ label: string; test: (age: number) => boolean }> = [
      { label: '18-24', test: (a) => a >= 18 && a <= 24 },
      { label: '25-30', test: (a) => a >= 25 && a <= 30 },
      { label: '31-38', test: (a) => a >= 31 && a <= 38 },
      { label: '39-48', test: (a) => a >= 39 && a <= 48 },
      { label: '49+', test: (a) => a >= 49 },
    ];
    const byAgeBracket = brackets.map((b) => {
      const count = list.filter((p) => b.test(Number(p.age) || 28)).length;
      return { label: b.label, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 };
    });

    const natMap = new Map<string, { flag: string; count: number }>();
    const langMap = new Map<string, number>();
    const resortMap = new Map<ResortSlug, number>();

    for (const p of list) {
      const nat = p.nationality || 'Georgia';
      const curNat = natMap.get(nat) || { flag: p.nationalityFlag || resolveNationalityFlag(nat), count: 0 };
      curNat.count += 1;
      natMap.set(nat, curNat);

      for (const l of p.languages || []) {
        langMap.set(l, (langMap.get(l) || 0) + 1);
      }

      const rSlug = p.favoriteResort || 'gudauri';
      resortMap.set(rSlug, (resortMap.get(rSlug) || 0) + 1);
    }

    const byNationality = [...natMap.entries()]
      .map(([nationality, info]) => ({
        nationality,
        flag: info.flag,
        count: info.count,
        pct: total > 0 ? Math.round((info.count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const byLanguage = [...langMap.entries()]
      .map(([language, count]) => ({
        language,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const resortOrder: ResortSlug[] = ['gudauri', 'bakuriani', 'tetnuldi', 'hatsvali', 'goderdzi'];
    const byResort = resortOrder.map((resortSlug) => {
      const count = resortMap.get(resortSlug) || 0;
      return {
        resortSlug,
        resortName: RESORTS_BY_SLUG[resortSlug]?.name || resortSlug,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });

    return {
      totalProfiles: total,
      avgAge,
      totalNationalities: byNationality.length,
      totalLanguages: byLanguage.length,
      bySex,
      byAgeBracket,
      byNationality,
      byLanguage,
      byResort,
    };
  });

  constructor() {
    void this.syncAllFromFirestore();

    effect(() => {
      const user = this.auth.currentUser();
      const mockOn = this.mockModeEnabled();
      if (mockOn && user) {
        this.ensureUserMockInteractions(user);
      }
    });
  }

  private ensureUserMockInteractions(user: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
  }): void {
    const bundle = buildMockCommunityBundle(user);
    let updatedSwipes = false;
    const currentSwipes = [...this.swipes()];
    for (const s of bundle.swipes) {
      if (!currentSwipes.some((existing) => existing.id === s.id)) {
        currentSwipes.push(s);
        updatedSwipes = true;
      }
    }
    if (updatedSwipes) {
      currentSwipes.sort((a, b) => b.timestampMs - a.timestampMs);
      this.swipes.set(currentSwipes);
      this.writeLocalArray(LS_SWIPES_KEY, currentSwipes);
    }

    let updatedDms = false;
    const currentDms = [...this.directMessages()];
    for (const dm of bundle.directMessages) {
      if (!currentDms.some((existing) => existing.id === dm.id)) {
        currentDms.push(dm);
        updatedDms = true;
      }
    }
    if (updatedDms) {
      currentDms.sort((a, b) => a.timestampMs - b.timestampMs);
      this.directMessages.set(currentDms);
      this.writeLocalArray(LS_DMSGS_KEY, currentDms);
    }
  }

  public isBlockedBetween(uidA: string, uidB: string): boolean {
    if (!uidA || !uidB) return false;
    return this.blocks().some(
      (b) => (b.blockerUid === uidA && b.blockedUid === uidB) || (b.blockerUid === uidB && b.blockedUid === uidA)
    );
  }

  public getDirectMessagesForThread(threadId: string): DirectChatMessage[] {
    return this.directMessages()
      .filter((m) => m.threadId === threadId)
      .sort((a, b) => a.timestampMs - b.timestampMs);
  }

  public getGroupMessagesForTrip(tripId: string): GroupChatMessage[] {
    return this.groupMessages()
      .filter((m) => m.tripId === tripId)
      .sort((a, b) => a.timestampMs - b.timestampMs);
  }

  public async toggleMockData(): Promise<void> {
    if (this.mockBusy()) return;
    if (this.mockModeEnabled()) {
      await this.disableMockData();
    } else {
      await this.enableMockData();
    }
  }

  public async enableMockData(): Promise<void> {
    this.mockBusy.set(true);
    this.lastError.set('');
    try {
      const user = this.auth.currentUser();
      const bundle = buildMockCommunityBundle(user);

      const nextProfiles = this.mergeByKey(this.profiles(), bundle.profiles, (p) => p.uid);
      const nextCalendar = this.mergeByKey(this.calendarMeetings(), bundle.calendarMeetings, (c) => c.id);
      const nextTrips = this.mergeByKey(this.groupTrips(), bundle.groupTrips, (t) => t.id);
      const nextGMsgs = this.mergeByKey(this.groupMessages(), bundle.groupMessages, (m) => m.id).sort(
        (a, b) => a.timestampMs - b.timestampMs
      );
      const nextDMs = this.mergeByKey(this.directMessages(), bundle.directMessages, (m) => m.id).sort(
        (a, b) => a.timestampMs - b.timestampMs
      );
      const nextSwipes = this.mergeByKey(this.swipes(), bundle.swipes, (s) => s.id).sort(
        (a, b) => b.timestampMs - a.timestampMs
      );
      const nextBlocks = this.mergeByKey(this.blocks(), bundle.blocks, (b) => b.id).sort(
        (a, b) => b.timestampMs - a.timestampMs
      );

      this.mockModeEnabled.set(true);
      this.writeLocalBoolean(LS_MOCK_KEY, true);

      this.profiles.set(nextProfiles);
      this.calendarMeetings.set(nextCalendar);
      this.groupTrips.set(nextTrips);
      this.groupMessages.set(nextGMsgs);
      this.directMessages.set(nextDMs);
      this.swipes.set(nextSwipes);
      this.blocks.set(nextBlocks);

      this.persistAllLocal();

      // Best-effort Firestore synchronization
      await Promise.allSettled([
        setDoc(
          doc(this.fb.firestore, 'infosnow_community_settings', 'global'),
          { mockModeEnabled: true, updatedAtIso: new Date().toISOString() },
          { merge: true }
        ),
        ...bundle.profiles.map((p) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_profiles', p.uid), p, { merge: true })
        ),
        ...bundle.calendarMeetings.map((c) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_calendar', c.id), c, { merge: true })
        ),
        ...bundle.groupTrips.map((t) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_trips', t.id), t, { merge: true })
        ),
        ...bundle.groupMessages.map((m) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_group_messages', m.id), m, { merge: true })
        ),
        ...bundle.directMessages.map((m) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_direct_messages', m.id), m, { merge: true })
        ),
        ...bundle.swipes.map((s) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_swipes', s.id), s, { merge: true })
        ),
        ...bundle.blocks.map((b) =>
          setDoc(doc(this.fb.firestore, 'infosnow_community_blocks', b.id), b, { merge: true })
        ),
      ]);
    } finally {
      this.mockBusy.set(false);
    }
  }

  public async disableMockData(): Promise<void> {
    this.mockBusy.set(true);
    this.lastError.set('');
    try {
      this.mockModeEnabled.set(false);
      this.writeLocalBoolean(LS_MOCK_KEY, false);

      this.profiles.set(this.profiles().filter((p) => !p.isMock));
      this.calendarMeetings.set(this.calendarMeetings().filter((c) => !c.isMock));
      this.groupTrips.set(this.groupTrips().filter((t) => !t.isMock));
      this.groupMessages.set(this.groupMessages().filter((m) => !m.isMock));
      this.directMessages.set(this.directMessages().filter((m) => !m.isMock));
      this.swipes.set(this.swipes().filter((s) => !s.isMock));
      this.blocks.set(this.blocks().filter((b) => !b.isMock));

      this.persistAllLocal();

      // Best-effort remove mock docs from Firestore
      const collections = [
        'infosnow_community_profiles',
        'infosnow_community_calendar',
        'infosnow_community_trips',
        'infosnow_community_group_messages',
        'infosnow_community_direct_messages',
        'infosnow_community_swipes',
        'infosnow_community_blocks',
      ];

      await Promise.allSettled([
        setDoc(
          doc(this.fb.firestore, 'infosnow_community_settings', 'global'),
          { mockModeEnabled: false, updatedAtIso: new Date().toISOString() },
          { merge: true }
        ),
        ...collections.map(async (colName) => {
          const snap = await getDocs(query(collection(this.fb.firestore, colName), where('isMock', '==', true)));
          await Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)));
        }),
      ]);
    } finally {
      this.mockBusy.set(false);
    }
  }

  public async syncAllFromFirestore(): Promise<void> {
    this.loading.set(true);
    try {
      const settingsSnap = await getDoc(doc(this.fb.firestore, 'infosnow_community_settings', 'global'));
      if (settingsSnap.exists()) {
        const enabled = Boolean(settingsSnap.data()?.['mockModeEnabled']);
        this.mockModeEnabled.set(enabled);
        this.writeLocalBoolean(LS_MOCK_KEY, enabled);
      }

      const [profSnap, calSnap, tripSnap, gMsgSnap, dMsgSnap, swipeSnap, blockSnap] = await Promise.all([
        getDocs(query(collection(this.fb.firestore, 'infosnow_community_profiles'), limit(200))),
        getDocs(query(collection(this.fb.firestore, 'infosnow_community_calendar'), limit(200))),
        getDocs(query(collection(this.fb.firestore, 'infosnow_community_trips'), limit(150))),
        getDocs(
          query(collection(this.fb.firestore, 'infosnow_community_group_messages'), orderBy('timestampMs', 'asc'), limit(300))
        ),
        getDocs(
          query(collection(this.fb.firestore, 'infosnow_community_direct_messages'), orderBy('timestampMs', 'asc'), limit(400))
        ),
        getDocs(query(collection(this.fb.firestore, 'infosnow_community_swipes'), limit(400))),
        getDocs(query(collection(this.fb.firestore, 'infosnow_community_blocks'), limit(200))),
      ]);

      const mockOn = this.mockModeEnabled();
      const filterMock = <T extends { isMock?: boolean }>(items: T[]): T[] =>
        mockOn ? items : items.filter((item) => !item.isMock);

      const fsProfiles = filterMock(profSnap.docs.map((d) => ({ ...(d.data() as SkierProfile), uid: d.id })));
      const fsCal = filterMock(calSnap.docs.map((d) => ({ ...(d.data() as SkiCalendarMeeting), id: d.id })));
      const fsTrips = filterMock(tripSnap.docs.map((d) => ({ ...(d.data() as GroupSkiAnnouncement), id: d.id })));
      const fsGMsgs = filterMock(gMsgSnap.docs.map((d) => ({ ...(d.data() as GroupChatMessage), id: d.id })));
      const fsDMs = filterMock(dMsgSnap.docs.map((d) => ({ ...(d.data() as DirectChatMessage), id: d.id })));
      const fsSwipes = filterMock(swipeSnap.docs.map((d) => ({ ...(d.data() as SkierSwipeAction), id: d.id })));
      const fsBlocks = filterMock(blockSnap.docs.map((d) => ({ ...(d.data() as SkierBlockRecord), id: d.id })));

      if (fsProfiles.length > 0) {
        this.profiles.set(this.mergeByKey(this.profiles(), fsProfiles, (p) => p.uid));
      }
      if (fsCal.length > 0) {
        this.calendarMeetings.set(this.mergeByKey(this.calendarMeetings(), fsCal, (c) => c.id));
      }
      if (fsTrips.length > 0) {
        this.groupTrips.set(this.mergeByKey(this.groupTrips(), fsTrips, (t) => t.id));
      }
      if (fsGMsgs.length > 0) {
        this.groupMessages.set(
          this.mergeByKey(this.groupMessages(), fsGMsgs, (m) => m.id).sort((a, b) => a.timestampMs - b.timestampMs)
        );
      }
      if (fsDMs.length > 0) {
        this.directMessages.set(
          this.mergeByKey(this.directMessages(), fsDMs, (m) => m.id).sort((a, b) => a.timestampMs - b.timestampMs)
        );
      }
      if (fsSwipes.length > 0) {
        this.swipes.set(
          this.mergeByKey(this.swipes(), fsSwipes, (s) => s.id).sort((a, b) => b.timestampMs - a.timestampMs)
        );
      }
      if (fsBlocks.length > 0) {
        this.blocks.set(
          this.mergeByKey(this.blocks(), fsBlocks, (b) => b.id).sort((a, b) => b.timestampMs - a.timestampMs)
        );
      }

      if (mockOn) {
        const user = this.auth.currentUser();
        const bundle = buildMockCommunityBundle(user);
        this.profiles.set(this.mergeByKey(this.profiles(), bundle.profiles, (p) => p.uid));
        this.calendarMeetings.set(this.mergeByKey(this.calendarMeetings(), bundle.calendarMeetings, (c) => c.id));
        this.groupTrips.set(this.mergeByKey(this.groupTrips(), bundle.groupTrips, (t) => t.id));
        this.groupMessages.set(
          this.mergeByKey(this.groupMessages(), bundle.groupMessages, (m) => m.id).sort(
            (a, b) => a.timestampMs - b.timestampMs
          )
        );
        this.directMessages.set(
          this.mergeByKey(this.directMessages(), bundle.directMessages, (m) => m.id).sort(
            (a, b) => a.timestampMs - b.timestampMs
          )
        );
        this.swipes.set(
          this.mergeByKey(this.swipes(), bundle.swipes, (s) => s.id).sort((a, b) => b.timestampMs - a.timestampMs)
        );
        this.blocks.set(
          this.mergeByKey(this.blocks(), bundle.blocks, (b) => b.id).sort((a, b) => b.timestampMs - a.timestampMs)
        );
      }

      this.persistAllLocal();
      this.firestoreSyncOk.set(true);
    } catch {
      this.firestoreSyncOk.set(false);
    } finally {
      this.loading.set(false);
    }
  }

  public async uploadProfileMedia(file: File, kind: 'photo' | 'video'): Promise<string> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Debes iniciar sesión para subir fotos o vídeos.');
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `infosnow/community/profiles/${user.uid}/${kind}s/${Date.now()}-${safeName}`;

    try {
      const storageRef = ref(this.fb.storage, storagePath);
      await uploadBytes(storageRef, file);
      return await getDownloadURL(storageRef);
    } catch {
      // Fallback locally if Storage is unavailable (e.g. demo-local session without Firebase Auth token)
      if (kind === 'photo' || file.size <= 3 * 1024 * 1024) {
        const dataUrl = await this.readFileAsDataUrl(file);
        if (dataUrl) return dataUrl;
      }
      return URL.createObjectURL(file);
    }
  }

  public async saveMyProfile(payload: SaveProfilePayload): Promise<SkierProfile> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Debes iniciar sesión con Google para publicar tu perfil.');
    }

    const existing = this.myProfile();
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const profile: SkierProfile = {
      uid: user.uid,
      email: user.email,
      displayName: payload.displayName.trim() || user.displayName || user.email.split('@')[0],
      age: Math.min(99, Math.max(18, Math.round(Number(payload.age) || 28))),
      sex: payload.sex,
      nationality: payload.nationality,
      nationalityFlag: resolveNationalityFlag(payload.nationality),
      languages: payload.languages.length > 0 ? payload.languages : ['Español'],
      discipline: payload.discipline,
      level: payload.level,
      favoriteResort: payload.favoriteResort,
      bio: payload.bio.trim(),
      photos:
        payload.photos.length > 0
          ? payload.photos
          : [user.photoURL || '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg'],
      videos: payload.videos,
      lookingFor: payload.lookingFor,
      createdAtIso: existing?.createdAtIso || nowIso,
      updatedAtIso: nowIso,
      timestampMs: now,
      isMock: false,
    };

    const next = this.mergeByKey(this.profiles(), [profile], (p) => p.uid);
    this.profiles.set(next);
    this.writeLocalArray(LS_PROFILES_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_profiles', profile.uid), profile, { merge: true });
      this.firestoreSyncOk.set(true);
    } catch {
      this.firestoreSyncOk.set(false);
    }

    return profile;
  }

  public async addCalendarMeeting(payload: CreateCalendarMeetingPayload): Promise<SkiCalendarMeeting> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para publicar en el calendario.');
    }

    const profile = this.myProfile();
    const now = Date.now();
    const id = `cal-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const userName = profile?.displayName || user.displayName || user.email.split('@')[0];

    const entry: SkiCalendarMeeting = {
      id,
      userUid: user.uid,
      userName,
      userEmail: user.email,
      userPhoto: profile?.photos[0] || user.photoURL || '/mta-media/gallery-3200dbcac1c748f1962cfd3f1e19c550.jpg',
      userAge: profile?.age || 28,
      userSex: profile?.sex || 'Hombre',
      userNationality: profile?.nationality || 'España',
      userNationalityFlag: profile?.nationalityFlag || '🇪🇸',
      resortSlug: payload.resortSlug,
      resortName: RESORTS_BY_SLUG[payload.resortSlug]?.name || payload.resortSlug,
      dateYmd: payload.dateYmd,
      meetingTime: payload.meetingTime,
      meetingPoint: payload.meetingPoint.trim(),
      meetingPointDetails: payload.meetingPointDetails.trim(),
      wantsToMeet: payload.wantsToMeet,
      targetSex: payload.targetSex,
      targetAgeMin: Number(payload.targetAgeMin) || 18,
      targetAgeMax: Number(payload.targetAgeMax) || 60,
      targetCompanionType: payload.targetCompanionType,
      notes: payload.notes.trim(),
      attendeeUids: [user.uid],
      attendeeNames: [userName],
      createdAtIso: new Date(now).toISOString(),
      timestampMs: now,
      isMock: false,
    };

    const next = [entry, ...this.calendarMeetings()].sort((a, b) => a.dateYmd.localeCompare(b.dateYmd));
    this.calendarMeetings.set(next);
    this.writeLocalArray(LS_CALENDAR_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_calendar', entry.id), entry);
    } catch {
      // keep local fallback
    }

    return entry;
  }

  public async toggleJoinCalendarMeeting(meetingId: string): Promise<void> {
    const user = this.auth.currentUser();
    if (!user) return;
    const profile = this.myProfile();
    const userName = profile?.displayName || user.displayName || user.email.split('@')[0];

    let updatedEntry: SkiCalendarMeeting | null = null;
    const next = this.calendarMeetings().map((m) => {
      if (m.id !== meetingId) return m;
      const joined = m.attendeeUids.includes(user.uid);
      const attendeeUids = joined ? m.attendeeUids.filter((id) => id !== user.uid) : [...m.attendeeUids, user.uid];
      const attendeeNames = joined
        ? m.attendeeNames.filter((_, idx) => m.attendeeUids[idx] !== user.uid)
        : [...m.attendeeNames, userName];
      updatedEntry = { ...m, attendeeUids, attendeeNames };
      return updatedEntry;
    });

    this.calendarMeetings.set(next);
    this.writeLocalArray(LS_CALENDAR_KEY, next);

    if (updatedEntry) {
      try {
        await setDoc(doc(this.fb.firestore, 'infosnow_community_calendar', meetingId), updatedEntry, { merge: true });
      } catch {
        // keep local
      }
    }
  }

  public async deleteCalendarMeeting(meetingId: string): Promise<void> {
    const next = this.calendarMeetings().filter((m) => m.id !== meetingId);
    this.calendarMeetings.set(next);
    this.writeLocalArray(LS_CALENDAR_KEY, next);
    try {
      await deleteDoc(doc(this.fb.firestore, 'infosnow_community_calendar', meetingId));
    } catch {
      // ignore
    }
  }

  public async addGroupTrip(payload: CreateGroupTripPayload): Promise<GroupSkiAnnouncement> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para publicar un anuncio de esquiada en grupo.');
    }

    const profile = this.myProfile();
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const id = `trip-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const organizerName = profile?.displayName || user.displayName || user.email.split('@')[0];
    const organizerPhoto = profile?.photos[0] || user.photoURL || '/mta-media/gallery-8c83277bb42d4a159bd230e8fcb8373c.jpg';

    const trip: GroupSkiAnnouncement = {
      id,
      organizerUid: user.uid,
      organizerName,
      organizerEmail: user.email,
      organizerPhoto,
      organizerNationality: profile?.nationality || 'España',
      organizerFlag: profile?.nationalityFlag || '🇪🇸',
      title: payload.title.trim(),
      description: payload.description.trim(),
      resortSlug: payload.resortSlug,
      resortName: RESORTS_BY_SLUG[payload.resortSlug]?.name || payload.resortSlug,
      specificPlace: payload.specificPlace.trim(),
      meetingPoint: payload.meetingPoint.trim(),
      meetingTime: payload.meetingTime,
      startDateYmd: payload.startDateYmd,
      endDateYmd: payload.endDateYmd || payload.startDateYmd,
      minAge: Number(payload.minAge) || 18,
      maxAge: Number(payload.maxAge) || 60,
      allowedSex: payload.allowedSex,
      spokenLanguages: payload.spokenLanguages.length > 0 ? payload.spokenLanguages : ['Inglés'],
      skiLevel: payload.skiLevel,
      maxParticipants: Math.max(2, Number(payload.maxParticipants) || 8),
      participants: [
        {
          uid: user.uid,
          name: organizerName,
          email: user.email,
          photo: organizerPhoto,
          nationality: profile?.nationality || 'España',
          age: profile?.age || 28,
          joinedAtIso: nowIso,
        },
      ],
      createdAtIso: nowIso,
      timestampMs: now,
      isMock: false,
    };

    const next = [trip, ...this.groupTrips()];
    this.groupTrips.set(next);
    this.writeLocalArray(LS_TRIPS_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_trips', trip.id), trip);
    } catch {
      // keep local
    }

    return trip;
  }

  public async toggleJoinGroupTrip(tripId: string): Promise<void> {
    const user = this.auth.currentUser();
    if (!user) return;
    const profile = this.myProfile();
    const userName = profile?.displayName || user.displayName || user.email.split('@')[0];
    const userPhoto = profile?.photos[0] || user.photoURL || '/mta-media/gallery-8c83277bb42d4a159bd230e8fcb8373c.jpg';

    let updatedTrip: GroupSkiAnnouncement | null = null;
    const next = this.groupTrips().map((t) => {
      if (t.id !== tripId) return t;
      const alreadyIn = t.participants.some((p) => p.uid === user.uid);
      if (alreadyIn) {
        if (t.organizerUid === user.uid) return t; // organizer stays in
        updatedTrip = {
          ...t,
          participants: t.participants.filter((p) => p.uid !== user.uid),
        };
        return updatedTrip;
      }
      if (t.participants.length >= t.maxParticipants) return t;
      updatedTrip = {
        ...t,
        participants: [
          ...t.participants,
          {
            uid: user.uid,
            name: userName,
            email: user.email,
            photo: userPhoto,
            nationality: profile?.nationality || 'España',
            age: profile?.age || 28,
            joinedAtIso: new Date().toISOString(),
          },
        ],
      };
      return updatedTrip;
    });

    this.groupTrips.set(next);
    this.writeLocalArray(LS_TRIPS_KEY, next);

    if (updatedTrip) {
      try {
        await setDoc(doc(this.fb.firestore, 'infosnow_community_trips', tripId), updatedTrip, { merge: true });
      } catch {
        // keep local
      }
    }
  }

  public async deleteGroupTrip(tripId: string): Promise<void> {
    const next = this.groupTrips().filter((t) => t.id !== tripId);
    this.groupTrips.set(next);
    this.writeLocalArray(LS_TRIPS_KEY, next);
    try {
      await deleteDoc(doc(this.fb.firestore, 'infosnow_community_trips', tripId));
    } catch {
      // ignore
    }
  }

  public async sendGroupMessage(tripId: string, text: string): Promise<GroupChatMessage> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para escribir en el chat de la excursión.');
    }
    const clean = text.trim();
    if (!clean) {
      throw new Error('Escribe un mensaje antes de enviar.');
    }

    const trip = this.groupTrips().find((t) => t.id === tripId);
    const profile = this.myProfile();
    const now = Date.now();
    const msg: GroupChatMessage = {
      id: `gmsg-${now}-${Math.random().toString(36).slice(2, 7)}`,
      tripId,
      tripTitle: trip?.title || 'Excursión en Grupo',
      senderUid: user.uid,
      senderName: profile?.displayName || user.displayName || user.email.split('@')[0],
      senderEmail: user.email,
      senderPhoto: profile?.photos[0] || user.photoURL || '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg',
      text: clean,
      createdAtIso: new Date(now).toISOString(),
      timestampMs: now,
      isMock: false,
    };

    const next = [...this.groupMessages(), msg];
    this.groupMessages.set(next);
    this.writeLocalArray(LS_GMSGS_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_group_messages', msg.id), msg);
    } catch {
      // keep local
    }

    return msg;
  }

  public async sendDirectMessage(
    receiver: { uid: string; displayName: string; email: string; photoURL?: string; photos?: string[] },
    text: string
  ): Promise<DirectChatMessage> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para enviar mensajes 1 a 1.');
    }
    if (this.isBlockedBetween(user.uid, receiver.uid)) {
      throw new Error('No puedes enviar mensajes porque existe un bloqueo activo entre ambos perfiles.');
    }
    const clean = text.trim();
    if (!clean) {
      throw new Error('Escribe un mensaje antes de enviar.');
    }

    const myProf = this.myProfile();
    const now = Date.now();
    const threadId = buildDirectThreadId(user.uid, receiver.uid);
    const participantUids = [user.uid, receiver.uid].sort() as [string, string];
    const receiverPhoto =
      receiver.photos?.[0] || receiver.photoURL || '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg';

    const msg: DirectChatMessage = {
      id: `dm-${now}-${Math.random().toString(36).slice(2, 7)}`,
      threadId,
      participantUids,
      senderUid: user.uid,
      senderName: myProf?.displayName || user.displayName || user.email.split('@')[0],
      senderEmail: user.email,
      senderPhoto: myProf?.photos[0] || user.photoURL || '/mta-media/gallery-3200dbcac1c748f1962cfd3f1e19c550.jpg',
      receiverUid: receiver.uid,
      receiverName: receiver.displayName,
      receiverEmail: receiver.email,
      receiverPhoto,
      text: clean,
      createdAtIso: new Date(now).toISOString(),
      timestampMs: now,
      isMock: false,
    };

    const next = [...this.directMessages(), msg];
    this.directMessages.set(next);
    this.writeLocalArray(LS_DMSGS_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_direct_messages', msg.id), msg);
    } catch {
      // keep local
    }

    return msg;
  }

  public async swipeProfile(target: SkierProfile, direction: 'right' | 'left'): Promise<SkierSwipeAction> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para hacer swipe.');
    }

    const myProf = this.myProfile();
    const now = Date.now();
    const id = `${user.uid}__${target.uid}`;

    const action: SkierSwipeAction = {
      id,
      fromUid: user.uid,
      fromName: myProf?.displayName || user.displayName || user.email.split('@')[0],
      fromEmail: user.email,
      fromPhoto: myProf?.photos[0] || user.photoURL || '/mta-media/gallery-3200dbcac1c748f1962cfd3f1e19c550.jpg',
      fromAge: myProf?.age || 28,
      fromSex: myProf?.sex || 'Hombre',
      fromNationality: myProf?.nationality || 'España',
      fromFlag: myProf?.nationalityFlag || '🇪🇸',
      toUid: target.uid,
      toName: target.displayName,
      toEmail: target.email,
      direction,
      createdAtIso: new Date(now).toISOString(),
      timestampMs: now,
      isMock: false,
    };

    const next = this.mergeByKey(this.swipes(), [action], (s) => s.id).sort(
      (a, b) => b.timestampMs - a.timestampMs
    );
    this.swipes.set(next);
    this.writeLocalArray(LS_SWIPES_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_swipes', action.id), action, { merge: true });
    } catch {
      // keep local
    }

    return action;
  }

  public async blockUser(
    targetUid: string,
    targetName: string,
    targetEmail: string,
    targetPhoto: string,
    reason = 'Bloqueado desde Comunidad'
  ): Promise<SkierBlockRecord> {
    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Inicia sesión para bloquear usuarios.');
    }

    const myProf = this.myProfile();
    const now = Date.now();
    const id = `${user.uid}__${targetUid}`;

    const record: SkierBlockRecord = {
      id,
      blockerUid: user.uid,
      blockerName: myProf?.displayName || user.displayName || user.email.split('@')[0],
      blockerEmail: user.email,
      blockedUid: targetUid,
      blockedName: targetName,
      blockedEmail: targetEmail,
      blockedPhoto: targetPhoto || '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg',
      reason: reason.trim() || 'Usuario bloqueado por el perfil',
      createdAtIso: new Date(now).toISOString(),
      timestampMs: now,
      isMock: false,
    };

    const next = this.mergeByKey(this.blocks(), [record], (b) => b.id).sort(
      (a, b) => b.timestampMs - a.timestampMs
    );
    this.blocks.set(next);
    this.writeLocalArray(LS_BLOCKS_KEY, next);

    try {
      await setDoc(doc(this.fb.firestore, 'infosnow_community_blocks', record.id), record, { merge: true });
    } catch {
      // keep local
    }

    return record;
  }

  public async unblockUser(targetUid: string): Promise<void> {
    const user = this.auth.currentUser();
    if (!user) return;
    const id = `${user.uid}__${targetUid}`;
    const next = this.blocks().filter((b) => b.id !== id);
    this.blocks.set(next);
    this.writeLocalArray(LS_BLOCKS_KEY, next);

    try {
      await deleteDoc(doc(this.fb.firestore, 'infosnow_community_blocks', id));
    } catch {
      // keep local
    }
  }

  private groupMessagesIntoThreads(msgs: DirectChatMessage[]): DirectChatThreadSummary[] {
    const byThread = new Map<string, DirectChatMessage[]>();
    for (const m of msgs) {
      const list = byThread.get(m.threadId) || [];
      list.push(m);
      byThread.set(m.threadId, list);
    }

    const summaries: DirectChatThreadSummary[] = [];
    for (const [threadId, threadMsgs] of byThread.entries()) {
      const sorted = [...threadMsgs].sort((a, b) => a.timestampMs - b.timestampMs);
      const latest = sorted[sorted.length - 1];
      const first = sorted[0];

      const pMap = new Map<string, { uid: string; name: string; email: string; photo: string }>();
      pMap.set(first.senderUid, {
        uid: first.senderUid,
        name: first.senderName,
        email: first.senderEmail,
        photo: first.senderPhoto,
      });
      pMap.set(first.receiverUid, {
        uid: first.receiverUid,
        name: first.receiverName,
        email: first.receiverEmail,
        photo: first.receiverPhoto,
      });

      summaries.push({
        threadId,
        participantUids: latest.participantUids,
        participants: [...pMap.values()],
        lastMessage: latest,
        messageCount: sorted.length,
        messages: sorted,
        hasMock: sorted.some((m) => Boolean(m.isMock)),
      });
    }

    return summaries.sort((a, b) => b.lastMessage.timestampMs - a.lastMessage.timestampMs);
  }

  private mergeByKey<T>(base: T[], incoming: T[], keyFn: (item: T) => string): T[] {
    const map = new Map<string, T>();
    for (const item of base) map.set(keyFn(item), item);
    for (const item of incoming) map.set(keyFn(item), item);
    return [...map.values()];
  }

  private persistAllLocal(): void {
    this.writeLocalArray(LS_PROFILES_KEY, this.profiles());
    this.writeLocalArray(LS_CALENDAR_KEY, this.calendarMeetings());
    this.writeLocalArray(LS_TRIPS_KEY, this.groupTrips());
    this.writeLocalArray(LS_GMSGS_KEY, this.groupMessages());
    this.writeLocalArray(LS_DMSGS_KEY, this.directMessages());
    this.writeLocalArray(LS_SWIPES_KEY, this.swipes());
    this.writeLocalArray(LS_BLOCKS_KEY, this.blocks());
  }

  private readLocalBoolean(key: string, fallback: boolean): boolean {
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val === 'true';
    } catch {
      return fallback;
    }
  }

  private writeLocalBoolean(key: string, value: boolean): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, value ? 'true' : 'false');
    } catch {
      // ignore
    }
  }

  private readLocalArray<T>(key: string): T[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
      return [];
    }
  }

  private writeLocalArray<T>(key: string, arr: T[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(arr));
    } catch {
      // ignore storage quota errors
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
