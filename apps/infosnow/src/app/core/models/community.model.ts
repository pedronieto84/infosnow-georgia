import { ResortSlug } from './resort.model';

export type SkierGender = 'Hombre' | 'Mujer' | 'No binario';
export type TargetGenderPreference = 'Todos' | 'Hombre' | 'Mujer' | 'No binario';

export interface SkierVideoItem {
  url: string;
  title: string;
  kind: 'mp4' | 'youtube';
  youtubeId?: string;
}

export interface SkierLookingFor {
  targetSex: TargetGenderPreference;
  minAge: number;
  maxAge: number;
  targetNationalities: string[];
  targetLanguages: string[];
  companionType: 'Una persona (1 a 1)' | 'Grupo de personas' | 'Ambos';
  description: string;
}

export interface SkierProfile {
  uid: string;
  email: string;
  displayName: string;
  age: number;
  sex: SkierGender;
  nationality: string;
  nationalityFlag: string;
  languages: string[];
  discipline: 'Esquí' | 'Snowboard' | 'Ambos' | 'Freeride / Backcountry';
  level: 'Principiante' | 'Intermedio' | 'Avanzado' | 'Experto / Freeride';
  favoriteResort: ResortSlug;
  bio: string;
  photos: string[];
  videos: SkierVideoItem[];
  lookingFor: SkierLookingFor;
  createdAtIso: string;
  updatedAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface SkiCalendarMeeting {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  userPhoto: string;
  userAge: number;
  userSex: SkierGender;
  userNationality: string;
  userNationalityFlag: string;
  resortSlug: ResortSlug;
  resortName: string;
  dateYmd: string;
  meetingTime: string;
  meetingPoint: string;
  meetingPointDetails: string;
  wantsToMeet: boolean;
  targetSex: TargetGenderPreference;
  targetAgeMin: number;
  targetAgeMax: number;
  targetCompanionType: 'Una persona (1 a 1)' | 'Grupo de personas' | 'Indiferente (1 a 1 o Grupo)';
  notes: string;
  attendeeUids: string[];
  attendeeNames: string[];
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface GroupParticipant {
  uid: string;
  name: string;
  email: string;
  photo: string;
  nationality: string;
  age: number;
  joinedAtIso: string;
}

export interface GroupSkiAnnouncement {
  id: string;
  organizerUid: string;
  organizerName: string;
  organizerEmail: string;
  organizerPhoto: string;
  organizerNationality: string;
  organizerFlag: string;
  title: string;
  description: string;
  resortSlug: ResortSlug;
  resortName: string;
  specificPlace: string;
  meetingPoint: string;
  meetingTime: string;
  startDateYmd: string;
  endDateYmd: string;
  minAge: number;
  maxAge: number;
  allowedSex: 'Mixto (Todos)' | 'Solo Mujeres' | 'Solo Hombres';
  spokenLanguages: string[];
  skiLevel: 'Todos los niveles' | 'Principiante' | 'Intermedio' | 'Avanzado' | 'Freeride Experto';
  maxParticipants: number;
  participants: GroupParticipant[];
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface GroupChatMessage {
  id: string;
  tripId: string;
  tripTitle: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderPhoto: string;
  text: string;
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface DirectChatMessage {
  id: string;
  threadId: string;
  participantUids: [string, string];
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderPhoto: string;
  receiverUid: string;
  receiverName: string;
  receiverEmail: string;
  receiverPhoto: string;
  text: string;
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface DirectChatThreadSummary {
  threadId: string;
  participantUids: [string, string];
  participants: Array<{
    uid: string;
    name: string;
    email: string;
    photo: string;
  }>;
  lastMessage: DirectChatMessage;
  messageCount: number;
  messages: DirectChatMessage[];
  hasMock: boolean;
}

export interface SkierSwipeAction {
  id: string;
  fromUid: string;
  fromName: string;
  fromEmail: string;
  fromPhoto: string;
  fromAge: number;
  fromSex: SkierGender;
  fromNationality: string;
  fromFlag: string;
  toUid: string;
  toName: string;
  toEmail: string;
  direction: 'right' | 'left';
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface SkierBlockRecord {
  id: string;
  blockerUid: string;
  blockerName: string;
  blockerEmail: string;
  blockedUid: string;
  blockedName: string;
  blockedEmail: string;
  blockedPhoto: string;
  reason: string;
  createdAtIso: string;
  timestampMs: number;
  isMock?: boolean;
}

export interface NationalityOption {
  name: string;
  flag: string;
}

export const NATIONALITY_OPTIONS: NationalityOption[] = [
  { name: 'Georgia', flag: '🇬🇪' },
  { name: 'España', flag: '🇪🇸' },
  { name: 'Reino Unido', flag: '🇬🇧' },
  { name: 'Alemania', flag: '🇩🇪' },
  { name: 'Francia', flag: '🇫🇷' },
  { name: 'Italia', flag: '🇮🇹' },
  { name: 'Polonia', flag: '🇵🇱' },
  { name: 'Turquía', flag: '🇹🇷' },
  { name: 'Ucrania', flag: '🇺🇦' },
  { name: 'Rusia', flag: '🇷🇺' },
  { name: 'Argentina', flag: '🇦🇷' },
  { name: 'Canadá', flag: '🇨🇦' },
  { name: 'Suecia', flag: '🇸🇪' },
  { name: 'Suiza', flag: '🇨🇭' },
  { name: 'Estados Unidos', flag: '🇺🇸' },
  { name: 'Austria', flag: '🇦🇹' },
  { name: 'Israel', flag: '🇮🇱' },
  { name: 'Países Bajos', flag: '🇳🇱' },
];

export const COMMUNITY_LANGUAGES: string[] = [
  'Español',
  'Inglés',
  'Georgiano',
  'Ruso',
  'Francés',
  'Alemán',
  'Italiano',
  'Polaco',
  'Turco',
  'Ucraniano',
  'Portugués',
  'Árabe',
];

export function resolveNationalityFlag(nationality: string): string {
  const found = NATIONALITY_OPTIONS.find(
    (n) => n.name.toLowerCase() === (nationality || '').trim().toLowerCase()
  );
  return found?.flag || '🏔️';
}

export function buildDirectThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}
