import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AlertCircle, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import { evaluatePrediction, sortLeaderboard } from './lib/scoring';
import {
  ArsenalScheduleResponse,
  DEFAULT_ACTIVE_FIXTURE,
  GoogleFixture,
  MatchQuiz,
  PredictionEntry,
  SCHEMA_LIMITS,
  WinnerChoice,
} from './types/quiz';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PredictionForm } from './components/PredictionForm';
import { OfficialResultPanel } from './components/OfficialResultPanel';
import { LeaderboardTable } from './components/LeaderboardTable';
import { OwnerPasswordModal } from './components/OwnerPasswordModal';
import {
  ScheduleSyncPanel,
  formatKickoffLocal,
} from './components/ScheduleSyncPanel';

type PendingOwnerAction =
  | { type: 'togglePredictionsClosed' }
  | { type: 'toggleExtraChecklist'; entry: PredictionEntry }
  | { type: 'resetLeaderboard' };

const DEFAULT_QUIZ_ID = 'current';
const ADMIN_EMAIL = 'ozzsenal.id@gmail.com';
const HERO_STADIUM_IMAGE =
  '/src/assets/images/arsenal_matchday_stadium_1796786585214.jpg';
const OZZSENAL_LOGO_IMAGE =
  '/assets/aistudio/WhatsApp_Image_2026-12-09_at_11.00.20_9fcaaf2d.jpeg';

function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked') {
    return 'Popup login Google diblokir oleh browser. Izinkan popup untuk halaman ini atau buka langsung di browser Chrome / Safari.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return 'Login Google dibatalkan sebelum selesai. Klik tombol Masuk dengan Google untuk mencoba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi Google Login. Periksa jaringan lalu coba lagi.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Domain ini belum diotorisasi di pengaturan Firebase Authentication.';
  }
  return error instanceof Error
    ? error.message
    : 'Gagal masuk dengan Google. Coba lagi.';
}

function formatWorkspaceError(error: unknown, context: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const message = error instanceof Error ? error.message : String(error || '');
  const lower = message.toLowerCase();

  if (
    lower.includes('quota exceeded') ||
    code === 'resource-exhausted'
  ) {
    return 'Kuota harian database Firestore telah habis (reset tengah malam waktu Pacific). Periksa konsol database proyek Anda: https://console.firebase.google.com/project/gen-lang-client-0709983428/firestore/databases/ai-studio-30095f53-7e95-4759-b337-65176cf7def5/data?openUpgradeDialog=true';
  }
  if (code === 'permission-denied' || lower.includes('permission')) {
    return `Izin akses Firestore ditolak saat ${context}. Pastikan Anda masuk dengan akun Google terverifikasi dan aturan Firestore sudah terbaru (${code || 'permission-denied'}).`;
  }
  if (code === 'unavailable' || lower.includes('offline')) {
    return `Koneksi ke server Firestore terputus saat ${context}. Periksa jaringan lalu tekan Coba Lagi.`;
  }
  return `Gagal ${context}: ${code ? `[${code}] ` : ''}${message || 'Terjadi gangguan koneksi.'}`;
}

function OzzSenalLogo({
  size = 'md',
  showText = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}) {
  const circleSizeClass =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-14 h-14 sm:w-16 sm:h-16'
        : 'w-12 h-12';

  return (
    <div className="inline-flex items-center gap-3.5 shrink-0">
      <div
        className={`relative ${circleSizeClass} rounded-full overflow-hidden shrink-0 border border-amber-400/40 bg-[#071836] shadow-sm`}
      >
        <img
          src={OZZSENAL_LOGO_IMAGE}
          alt="Logo OzzSenal"
          referrerPolicy="no-referrer"
          className="absolute max-w-none h-[134%] w-auto -left-[21.5%] -top-[15.5%]"
        />
      </div>
      {showText && (
        <div className="leading-tight">
          <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            OzzSenal
          </div>
          <div className="text-xs font-medium text-slate-300">@GoonerOzz</div>
        </div>
      )}
    </div>
  );
}

function QuizAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [match, setMatch] = useState<MatchQuiz | null>(null);
  const [publicEntries, setPublicEntries] = useState<PredictionEntry[]>([]);
  const [contactsMap, setContactsMap] = useState<Record<string, string>>({});
  const [quizMissing, setQuizMissing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceRetryTick, setWorkspaceRetryTick] = useState(0);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [schedule, setSchedule] = useState<ArsenalScheduleResponse | null>(
    null
  );
  const [isLoadingSchedule, setIsLoadingSchedule] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [isApplyingFixture, setIsApplyingFixture] = useState(false);
  const [lastAutoSyncMessage, setLastAutoSyncMessage] = useState<string | null>(
    null
  );
  const hasAttemptedAutoFetchRef = useRef(false);

  const [editingEntry, setEditingEntry] = useState<PredictionEntry | null>(
    null
  );
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [isSavingMatch, setIsSavingMatch] = useState(false);
  const [isTogglingClosed, setIsTogglingClosed] = useState(false);
  const [isResettingLeaderboard, setIsResettingLeaderboard] = useState(false);
  const [togglingExtraId, setTogglingExtraId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingOwnerAction, setPendingOwnerAction] =
    useState<PendingOwnerAction | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setMatch(null);
        setPublicEntries([]);
        setContactsMap({});
        setQuizMissing(false);
        setWorkspaceError(null);
        setIsLoadingData(false);
        hasAttemptedAutoFetchRef.current = false;
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;
  const isOwnerAdmin = Boolean(
    user?.email && user.email.toLowerCase() === ADMIN_EMAIL
  );

  const predictions = useMemo<PredictionEntry[]>(() => {
    return publicEntries.map((item) => ({
      ...item,
      whatsappNumber: contactsMap[item.id] ?? '',
    }));
  }, [publicEntries, contactsMap]);

  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let active = true;
    setIsLoadingData(true);
    setWorkspaceError(null);

    const userPath = `users/${uid}`;
    const quizPath = `quizzes/${DEFAULT_QUIZ_ID}`;

    async function ensureWorkspace() {
      try {
        const userRef = doc(db, 'users', uid!);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const safeDisplayName =
            (user!.displayName || (isOwnerAdmin ? 'Panitia Kuis' : 'Peserta Kuis'))
              .trim()
              .slice(0, 100) || 'Peserta Kuis';
          const safeEmail =
            (user!.email || 'user@example.com').trim().slice(0, 150) ||
            'user@example.com';
          await setDoc(userRef, {
            uid: uid!,
            displayName: safeDisplayName,
            email: safeEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        console.error(`Gagal memastikan profil user (${userPath}):`, error);
      }

      if (!isOwnerAdmin) {
        return;
      }

      try {
        const quizRef = doc(db, 'quizzes', DEFAULT_QUIZ_ID);
        const quizSnap = await getDoc(quizRef);

        if (!quizSnap.exists()) {
          let legacyMatch: Partial<MatchQuiz> | null = null;
          try {
            const legacyMatchSnap = await getDoc(
              doc(db, 'users', uid!, 'matches', DEFAULT_QUIZ_ID)
            );
            if (legacyMatchSnap.exists()) {
              legacyMatch = legacyMatchSnap.data() as Partial<MatchQuiz>;
            }
          } catch {
            legacyMatch = null;
          }

          const isOldPlaceholder =
            legacyMatch?.opponentName === 'Chelsea' &&
            !legacyMatch?.kickoffIso &&
            legacyMatch?.status === 'open';

          const rawArsenalScore = Number(legacyMatch?.officialArsenalScore ?? 0);
          const rawOpponentScore = Number(
            legacyMatch?.officialOpponentScore ?? 0
          );
          const safeArsenalScore =
            Number.isInteger(rawArsenalScore) &&
            rawArsenalScore >= 0 &&
            rawArsenalScore <= 20
              ? rawArsenalScore
              : 0;
          const safeOpponentScore =
            Number.isInteger(rawOpponentScore) &&
            rawOpponentScore >= 0 &&
            rawOpponentScore <= 20
              ? rawOpponentScore
              : 0;

          const safeOpponentName = (
            isOldPlaceholder
              ? DEFAULT_ACTIVE_FIXTURE.opponentName
              : String(
                  legacyMatch?.opponentName ||
                    DEFAULT_ACTIVE_FIXTURE.opponentName
                ).trim()
          ).slice(0, SCHEMA_LIMITS.opponentNameMax) ||
            DEFAULT_ACTIVE_FIXTURE.opponentName;

          const safeMatchTitle = (
            isOldPlaceholder
              ? DEFAULT_ACTIVE_FIXTURE.matchTitle
              : String(
                  legacyMatch?.matchTitle || DEFAULT_ACTIVE_FIXTURE.matchTitle
                ).trim()
          ).slice(0, SCHEMA_LIMITS.matchTitleMax) ||
            DEFAULT_ACTIVE_FIXTURE.matchTitle;

          const safeCompetition = (
            isOldPlaceholder
              ? DEFAULT_ACTIVE_FIXTURE.competition
              : String(
                  legacyMatch?.competition ?? DEFAULT_ACTIVE_FIXTURE.competition
                ).trim()
          ).slice(0, SCHEMA_LIMITS.competitionMax);

          const safeVenue = (
            isOldPlaceholder
              ? DEFAULT_ACTIVE_FIXTURE.venue
              : String(legacyMatch?.venue ?? DEFAULT_ACTIVE_FIXTURE.venue).trim()
          ).slice(0, SCHEMA_LIMITS.venueMax);

          const safeKickoffIso = (
            isOldPlaceholder
              ? DEFAULT_ACTIVE_FIXTURE.kickoffIso
              : String(
                  legacyMatch?.kickoffIso ?? DEFAULT_ACTIVE_FIXTURE.kickoffIso
                ).trim()
          ).slice(0, SCHEMA_LIMITS.isoMax);

          const safeLastGoogleSyncAt = String(
            legacyMatch?.lastGoogleSyncAt ?? ''
          )
            .trim()
            .slice(0, SCHEMA_LIMITS.isoMax);

          const safeFirstGoalscorer = String(
            legacyMatch?.officialFirstGoalscorer ?? ''
          )
            .trim()
            .slice(0, SCHEMA_LIMITS.goalscorerMax);

          await setDoc(quizRef, {
            id: DEFAULT_QUIZ_ID,
            ownerId: uid!,
            opponentName: safeOpponentName,
            matchTitle: safeMatchTitle,
            competition: safeCompetition,
            venue: safeVenue,
            kickoffIso: safeKickoffIso,
            autoSyncH2: Boolean(legacyMatch?.autoSyncH2 ?? true),
            lastGoogleSyncAt: safeLastGoogleSyncAt,
            status: legacyMatch?.status === 'finished' ? 'finished' : 'open',
            predictionsClosed: Boolean(legacyMatch?.predictionsClosed),
            officialWinner:
              legacyMatch?.officialWinner === 'Arsenal' ||
              legacyMatch?.officialWinner === 'Seri' ||
              legacyMatch?.officialWinner === 'Lawan'
                ? legacyMatch.officialWinner
                : '',
            officialArsenalScore: safeArsenalScore,
            officialOpponentScore: safeOpponentScore,
            officialFirstGoalscorer: safeFirstGoalscorer,
            bonusMode:
              legacyMatch?.bonusMode === 'per_category'
                ? 'per_category'
                : 'per_correct',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Migrate legacy private predictions into shared split collections
          try {
            const legacyPredSnap = await getDocs(
              query(
                collection(
                  db,
                  'users',
                  uid!,
                  'matches',
                  DEFAULT_QUIZ_ID,
                  'predictions'
                ),
                where('ownerId', '==', uid!),
                limit(450)
              )
            );

            if (!legacyPredSnap.empty) {
              const docs = legacyPredSnap.docs;
              for (let i = 0; i < docs.length; i += 200) {
                const chunk = docs.slice(i, i + 200);
                const batch = writeBatch(db);
                let hasValidMigrationItem = false;
                for (const d of chunk) {
                  const legacy = d.data() as Partial<PredictionEntry>;
                  const entryId = String(legacy.id || d.id).trim();
                  const accountName = String(legacy.accountName || '')
                    .trim()
                    .slice(0, SCHEMA_LIMITS.accountNameMax);
                  const whatsappNumber = String(legacy.whatsappNumber || '')
                    .trim()
                    .slice(0, SCHEMA_LIMITS.whatsappMax);
                  const goalscorer = String(legacy.predictedGoalscorer || '')
                    .trim()
                    .slice(0, SCHEMA_LIMITS.goalscorerMax);
                  const arsenalScore = Number(legacy.predictedArsenalScore ?? 0);
                  const opponentScore = Number(legacy.predictedOpponentScore ?? 0);
                  const winner: WinnerChoice =
                    legacy.predictedWinner === 'Arsenal' ||
                    legacy.predictedWinner === 'Seri' ||
                    legacy.predictedWinner === 'Lawan'
                      ? legacy.predictedWinner
                      : 'Arsenal';

                  if (
                    !/^[a-zA-Z0-9_-]{1,128}$/.test(entryId) ||
                    !accountName ||
                    whatsappNumber.length < SCHEMA_LIMITS.whatsappMin ||
                    !SCHEMA_LIMITS.whatsappPattern.test(whatsappNumber) ||
                    !goalscorer ||
                    !Number.isInteger(arsenalScore) ||
                    arsenalScore < 0 ||
                    arsenalScore > 20 ||
                    !Number.isInteger(opponentScore) ||
                    opponentScore < 0 ||
                    opponentScore > 20
                  ) {
                    continue;
                  }

                  hasValidMigrationItem = true;
                  const pubRef = doc(
                    db,
                    'quizzes',
                    DEFAULT_QUIZ_ID,
                    'publicEntries',
                    entryId
                  );
                  const contactRef = doc(
                    db,
                    'quizzes',
                    DEFAULT_QUIZ_ID,
                    'contacts',
                    entryId
                  );
                  batch.set(pubRef, {
                    id: entryId,
                    quizId: DEFAULT_QUIZ_ID,
                    submitterUid: uid!,
                    accountName,
                    predictedWinner: winner,
                    predictedArsenalScore: arsenalScore,
                    predictedOpponentScore: opponentScore,
                    predictedGoalscorer: goalscorer,
                    isSpecialCustomer: Boolean(legacy.isSpecialCustomer),
                    hasExtraChecklist: Boolean(legacy.hasExtraChecklist),
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  batch.set(contactRef, {
                    id: entryId,
                    quizId: DEFAULT_QUIZ_ID,
                    submitterUid: uid!,
                    whatsappNumber,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                }
                if (hasValidMigrationItem) {
                  await batch.commit();
                }
              }
            }
          } catch (migrationError) {
            console.error(
              'Gagal memigrasikan tebakan lama ke ruang bersama:',
              migrationError
            );
          }
        } else {
          const existingData = quizSnap.data() as Partial<MatchQuiz>;
          if (
            typeof existingData.competition !== 'string' ||
            typeof existingData.venue !== 'string' ||
            typeof existingData.kickoffIso !== 'string' ||
            typeof existingData.autoSyncH2 !== 'boolean' ||
            typeof existingData.lastGoogleSyncAt !== 'string' ||
            typeof existingData.predictionsClosed !== 'boolean'
          ) {
            await updateDoc(quizRef, {
              competition: String(
                existingData.competition ?? DEFAULT_ACTIVE_FIXTURE.competition
              ).slice(0, SCHEMA_LIMITS.competitionMax),
              venue: String(
                existingData.venue ?? DEFAULT_ACTIVE_FIXTURE.venue
              ).slice(0, SCHEMA_LIMITS.venueMax),
              kickoffIso: String(existingData.kickoffIso ?? '').slice(
                0,
                SCHEMA_LIMITS.isoMax
              ),
              autoSyncH2: Boolean(existingData.autoSyncH2 ?? true),
              lastGoogleSyncAt: String(
                existingData.lastGoogleSyncAt ?? ''
              ).slice(0, SCHEMA_LIMITS.isoMax),
              predictionsClosed: Boolean(existingData.predictionsClosed ?? false),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        console.error(`Gagal menyiapkan kuis (${quizPath}):`, error);
        if (active) {
          setWorkspaceError(
            formatWorkspaceError(error, 'menyiapkan ruang kuis')
          );
        }
      }
    }

    let unsubMatch: (() => void) | null = null;
    let unsubPublicEntries: (() => void) | null = null;
    let unsubContacts: (() => void) | null = null;

    ensureWorkspace()
      .then(() => {
        if (!active) return;

        const quizRef = doc(db, 'quizzes', DEFAULT_QUIZ_ID);
        unsubMatch = onSnapshot(
          quizRef,
          (snap) => {
            if (snap.exists()) {
              const raw = snap.data() as Partial<MatchQuiz>;
              setQuizMissing(false);
              setMatch({
                id: raw.id || DEFAULT_QUIZ_ID,
                ownerId: raw.ownerId || '',
                opponentName:
                  raw.opponentName || DEFAULT_ACTIVE_FIXTURE.opponentName,
                matchTitle:
                  raw.matchTitle || DEFAULT_ACTIVE_FIXTURE.matchTitle,
                competition:
                  raw.competition ?? DEFAULT_ACTIVE_FIXTURE.competition,
                venue: raw.venue ?? DEFAULT_ACTIVE_FIXTURE.venue,
                kickoffIso: raw.kickoffIso ?? '',
                autoSyncH2: raw.autoSyncH2 ?? true,
                lastGoogleSyncAt: raw.lastGoogleSyncAt ?? '',
                status: raw.status === 'finished' ? 'finished' : 'open',
                predictionsClosed: Boolean(raw.predictionsClosed),
                officialWinner:
                  raw.officialWinner === 'Arsenal' ||
                  raw.officialWinner === 'Seri' ||
                  raw.officialWinner === 'Lawan'
                    ? raw.officialWinner
                    : '',
                officialArsenalScore: Number(raw.officialArsenalScore ?? 0),
                officialOpponentScore: Number(raw.officialOpponentScore ?? 0),
                officialFirstGoalscorer: raw.officialFirstGoalscorer ?? '',
                bonusMode:
                  raw.bonusMode === 'per_category'
                    ? 'per_category'
                    : 'per_correct',
                createdAt: raw.createdAt,
                updatedAt: raw.updatedAt,
              });
            } else {
              setMatch(null);
              setQuizMissing(true);
              setIsLoadingData(false);
            }
          },
          (error) => {
            console.error(`Error snapshot ${quizPath}:`, error);
            setWorkspaceError(
              formatWorkspaceError(error, 'memuat data kuis pertandingan')
            );
            setIsLoadingData(false);
          }
        );

        const publicPath = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries`;
        const publicQuery = query(
          collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries'),
          where('quizId', '==', DEFAULT_QUIZ_ID),
          limit(450)
        );
        unsubPublicEntries = onSnapshot(
          publicQuery,
          (snapshot) => {
            const items: PredictionEntry[] = snapshot.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                id: String(raw.id || d.id),
                ownerId: String(raw.submitterUid || ''),
                matchId: String(raw.quizId || DEFAULT_QUIZ_ID),
                submitterUid: String(raw.submitterUid || ''),
                accountName: String(raw.accountName || ''),
                whatsappNumber: '',
                predictedWinner: raw.predictedWinner as WinnerChoice,
                predictedArsenalScore: Number(raw.predictedArsenalScore || 0),
                predictedOpponentScore: Number(raw.predictedOpponentScore || 0),
                predictedGoalscorer: String(raw.predictedGoalscorer || ''),
                isSpecialCustomer: Boolean(raw.isSpecialCustomer),
                hasExtraChecklist: Boolean(raw.hasExtraChecklist),
                createdAt: raw.createdAt,
                updatedAt: raw.updatedAt,
              };
            });
            setPublicEntries(items);
            setIsLoadingData(false);
          },
          (error) => {
            console.error(`Error snapshot ${publicPath}:`, error);
            setWorkspaceError(
              formatWorkspaceError(error, 'memuat daftar klasemen tebakan')
            );
            setIsLoadingData(false);
          }
        );

        const contactsPath = `quizzes/${DEFAULT_QUIZ_ID}/contacts`;
        const contactsQuery = isOwnerAdmin
          ? query(
              collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'contacts'),
              limit(450)
            )
          : query(
              collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'contacts'),
              where('submitterUid', '==', uid),
              limit(250)
            );

        unsubContacts = onSnapshot(
          contactsQuery,
          (snapshot) => {
            const nextMap: Record<string, string> = {};
            for (const d of snapshot.docs) {
              const raw = d.data() as { whatsappNumber?: unknown };
              if (typeof raw.whatsappNumber === 'string') {
                nextMap[d.id] = raw.whatsappNumber;
              }
            }
            setContactsMap(nextMap);
          },
          (error) => {
            console.error(`Error snapshot ${contactsPath}:`, error);
          }
        );
      })
      .catch((error) => {
        console.error('Gagal menginisialisasi workspace:', error);
        if (active) {
          setWorkspaceError(
            formatWorkspaceError(error, 'menghubungkan ke database kuis')
          );
          setIsLoadingData(false);
        }
      });

    return () => {
      active = false;
      if (unsubMatch) unsubMatch();
      if (unsubPublicEntries) unsubPublicEntries();
      if (unsubContacts) unsubContacts();
    };
  }, [authReady, uid, user, isOwnerAdmin, workspaceRetryTick]);

  const fetchSchedule = useCallback(async (forceRefresh = false) => {
    setIsLoadingSchedule(true);
    setScheduleError(null);
    try {
      const url = forceRefresh
        ? '/api/arsenal-schedule?refresh=1'
        : '/api/arsenal-schedule';
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Gagal memuat Fixtures Arsenal.'
        );
      }
      setSchedule(data as ArsenalScheduleResponse);
    } catch (error) {
      setScheduleError(
        error instanceof Error ? error.message : 'Gagal menghubungi server.'
      );
    } finally {
      setIsLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !uid || !match) return;
    if (!hasAttemptedAutoFetchRef.current) {
      hasAttemptedAutoFetchRef.current = true;
      fetchSchedule(false);
    }

    const intervalId = window.setInterval(() => {
      fetchSchedule(false);
    }, 10 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [authReady, uid, match, fetchSchedule]);

  // Automatic H-2 Sync: admin updates open fixture 2 days before kickoff
  useEffect(() => {
    if (!uid || !isOwnerAdmin || !match || !schedule?.activeH2Fixture) return;
    if (!match.autoSyncH2 || match.status !== 'open') return;

    const target = schedule.activeH2Fixture;
    const isDifferent =
      match.opponentName !== target.opponentName ||
      match.matchTitle !== target.matchTitle ||
      match.kickoffIso !== target.kickoffIso ||
      match.competition !== target.competition;

    if (!isDifferent) return;

    updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
      opponentName: target.opponentName,
      matchTitle: target.matchTitle,
      competition: target.competition,
      venue: target.venue,
      kickoffIso: target.kickoffIso,
      lastGoogleSyncAt: schedule.fetchedAt,
      updatedAt: serverTimestamp(),
    })
      .then(() => {
        setLastAutoSyncMessage(
          `Fixtures Arsenal otomatis diperbarui (H-2 sebelum pertandingan): ${target.matchTitle} (${formatKickoffLocal(target.kickoffIso)}).`
        );
      })
      .catch((error) => {
        console.error('Gagal auto-sync H-2:', error);
      });
  }, [uid, isOwnerAdmin, match, schedule]);

  const scoredLeaderboard = useMemo(() => {
    const scored = predictions.map((entry) => evaluatePrediction(entry, match));
    return sortLeaderboard(scored);
  }, [predictions, match]);

  const stats = useMemo(() => {
    const total = scoredLeaderboard.length;
    const extraCount = scoredLeaderboard.filter((s) =>
      Boolean(s.entry.hasExtraChecklist)
    ).length;
    const topScore = total > 0 ? scoredLeaderboard[0].totalPoints : 0;
    const perfectCount = scoredLeaderboard.filter(
      (s) => s.correctCount === 3
    ).length;
    return { total, extraCount, topScore, perfectCount };
  }, [scoredLeaderboard]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(formatAuthError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleToggleAutoSyncH2 = async () => {
    if (!uid || !isOwnerAdmin || !match) return;
    setIsApplyingFixture(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
        autoSyncH2: !match.autoSyncH2,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsApplyingFixture(false);
    }
  };

  const handleApplyFixture = async (fixture: GoogleFixture) => {
    if (!uid || !isOwnerAdmin || !match) return;
    setIsApplyingFixture(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      const payload =
        match.status === 'finished'
          ? {
              status: 'open',
              predictionsClosed: false,
              opponentName: fixture.opponentName,
              matchTitle: fixture.matchTitle,
              competition: fixture.competition,
              venue: fixture.venue,
              kickoffIso: fixture.kickoffIso,
              lastGoogleSyncAt:
                schedule?.fetchedAt || new Date().toISOString(),
              officialWinner: '',
              officialArsenalScore: 0,
              officialOpponentScore: 0,
              officialFirstGoalscorer: '',
              updatedAt: serverTimestamp(),
            }
          : {
              opponentName: fixture.opponentName,
              matchTitle: fixture.matchTitle,
              competition: fixture.competition,
              venue: fixture.venue,
              kickoffIso: fixture.kickoffIso,
              lastGoogleSyncAt:
                schedule?.fetchedAt || new Date().toISOString(),
              updatedAt: serverTimestamp(),
            };

      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), payload);
      setLastAutoSyncMessage(
        `Jadwal pertandingan diperbarui ke ${fixture.matchTitle} (${formatKickoffLocal(fixture.kickoffIso)}).`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsApplyingFixture(false);
    }
  };

  const handleSubmitPrediction = async (data: {
    accountName: string;
    whatsappNumber: string;
    predictedWinner: WinnerChoice;
    predictedArsenalScore: number;
    predictedOpponentScore: number;
    predictedGoalscorer: string;
  }) => {
    if (!uid) return;
    if (!match) {
      throw new Error('Kuis pertandingan belum diaktifkan oleh pemilik.');
    }
    if (
      !editingEntry &&
      (match.predictionsClosed || match.status === 'finished')
    ) {
      throw new Error('Input tebak skor telah berakhir.');
    }
    if (
      editingEntry &&
      !isOwnerAdmin &&
      (editingEntry.submitterUid !== uid ||
        match.predictionsClosed ||
        match.status === 'finished')
    ) {
      throw new Error('Anda hanya dapat mengubah tebakan Anda saat input masih dibuka.');
    }

    setIsSubmittingForm(true);
    try {
      if (editingEntry) {
        const path = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries/${editingEntry.id}`;
        try {
          const batch = writeBatch(db);
          batch.update(
            doc(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries', editingEntry.id),
            {
              accountName: data.accountName,
              predictedWinner: data.predictedWinner,
              predictedArsenalScore: data.predictedArsenalScore,
              predictedOpponentScore: data.predictedOpponentScore,
              predictedGoalscorer: data.predictedGoalscorer,
              updatedAt: serverTimestamp(),
            }
          );
          batch.update(
            doc(db, 'quizzes', DEFAULT_QUIZ_ID, 'contacts', editingEntry.id),
            {
              whatsappNumber: data.whatsappNumber,
              updatedAt: serverTimestamp(),
            }
          );
          await batch.commit();
          setEditingEntry(null);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const newPublicRef = doc(
          collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries')
        );
        const newContactRef = doc(
          db,
          'quizzes',
          DEFAULT_QUIZ_ID,
          'contacts',
          newPublicRef.id
        );
        const path = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries/${newPublicRef.id}`;
        try {
          const batch = writeBatch(db);
          batch.set(newPublicRef, {
            id: newPublicRef.id,
            quizId: DEFAULT_QUIZ_ID,
            submitterUid: uid,
            accountName: data.accountName,
            predictedWinner: data.predictedWinner,
            predictedArsenalScore: data.predictedArsenalScore,
            predictedOpponentScore: data.predictedOpponentScore,
            predictedGoalscorer: data.predictedGoalscorer,
            isSpecialCustomer: false,
            hasExtraChecklist: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(newContactRef, {
            id: newPublicRef.id,
            quizId: DEFAULT_QUIZ_ID,
            submitterUid: uid,
            whatsappNumber: data.whatsappNumber,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleUpdateFixture = async (data: {
    opponentName: string;
    matchTitle: string;
  }) => {
    if (!uid || !isOwnerAdmin) return;
    setIsSavingMatch(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
        opponentName: data.opponentName,
        matchTitle: data.matchTitle,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsSavingMatch(false);
    }
  };

  const handleSubmitOfficialResult = async (data: {
    officialWinner: WinnerChoice;
    officialArsenalScore: number;
    officialOpponentScore: number;
    officialFirstGoalscorer: string;
  }) => {
    if (!uid || !isOwnerAdmin) return;
    setIsSavingMatch(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
        status: 'finished',
        officialWinner: data.officialWinner,
        officialArsenalScore: data.officialArsenalScore,
        officialOpponentScore: data.officialOpponentScore,
        officialFirstGoalscorer: data.officialFirstGoalscorer,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsSavingMatch(false);
    }
  };

  const handleReopenMatch = async () => {
    if (!uid || !isOwnerAdmin || !match) return;
    setIsSavingMatch(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
        status: 'open',
        officialWinner: match.officialWinner,
        officialArsenalScore: match.officialArsenalScore,
        officialOpponentScore: match.officialOpponentScore,
        officialFirstGoalscorer: match.officialFirstGoalscorer,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsSavingMatch(false);
    }
  };

  const executeTogglePredictionsClosed = async () => {
    if (!uid || !isOwnerAdmin || !match) return;
    setIsTogglingClosed(true);
    const path = `quizzes/${DEFAULT_QUIZ_ID}`;
    try {
      const nextClosed = !match.predictionsClosed;
      await updateDoc(doc(db, 'quizzes', DEFAULT_QUIZ_ID), {
        predictionsClosed: nextClosed,
        updatedAt: serverTimestamp(),
      });
      if (nextClosed && editingEntry) {
        setEditingEntry(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsTogglingClosed(false);
    }
  };


  const executeToggleExtraChecklist = async (entry: PredictionEntry) => {
    if (!uid || !isOwnerAdmin) return;
    setTogglingExtraId(entry.id);
    const path = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries/${entry.id}`;
    try {
      await updateDoc(
        doc(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries', entry.id),
        {
          hasExtraChecklist: !entry.hasExtraChecklist,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setTogglingExtraId(null);
    }
  };

  const executeResetLeaderboard = async () => {
    if (!uid || !isOwnerAdmin) return;
    setIsResettingLeaderboard(true);
    const publicPath = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries`;
    try {
      while (true) {
        const snap = await getDocs(
          query(
            collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries'),
            where('quizId', '==', DEFAULT_QUIZ_ID),
            limit(250)
          )
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        for (const docSnap of snap.docs) {
          batch.delete(docSnap.ref);
        }
        await batch.commit();
        if (snap.size < 250) break;
      }

      while (true) {
        const contactSnap = await getDocs(
          query(
            collection(db, 'quizzes', DEFAULT_QUIZ_ID, 'contacts'),
            limit(250)
          )
        );
        if (contactSnap.empty) break;
        const batch = writeBatch(db);
        for (const docSnap of contactSnap.docs) {
          batch.delete(docSnap.ref);
        }
        await batch.commit();
        if (contactSnap.size < 250) break;
      }

      setEditingEntry(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, publicPath);
    } finally {
      setIsResettingLeaderboard(false);
    }
  };

  const handleRequestTogglePredictionsClosed = () => {
    if (!match || !isOwnerAdmin) return;
    setPendingOwnerAction({ type: 'togglePredictionsClosed' });
  };

  const handleRequestResetLeaderboard = () => {
    if (!isOwnerAdmin) return;
    setPendingOwnerAction({ type: 'resetLeaderboard' });
  };

  const handleToggleExtraChecklist = async (entry: PredictionEntry) => {
    if (!isOwnerAdmin) return;
    setPendingOwnerAction({ type: 'toggleExtraChecklist', entry });
  };

  const handleConfirmOwnerAction = async () => {
    if (!pendingOwnerAction || !isOwnerAdmin) return;
    if (pendingOwnerAction.type === 'togglePredictionsClosed') {
      await executeTogglePredictionsClosed();
    } else if (pendingOwnerAction.type === 'toggleExtraChecklist') {
      await executeToggleExtraChecklist(pendingOwnerAction.entry);
    } else if (pendingOwnerAction.type === 'resetLeaderboard') {
      await executeResetLeaderboard();
    }
  };

  const handleDeleteEntry = async (entry: PredictionEntry) => {
    if (!uid || !isOwnerAdmin) return;
    setDeletingId(entry.id);
    const path = `quizzes/${DEFAULT_QUIZ_ID}/publicEntries/${entry.id}`;
    try {
      const batch = writeBatch(db);
      batch.delete(
        doc(db, 'quizzes', DEFAULT_QUIZ_ID, 'publicEntries', entry.id)
      );
      batch.delete(doc(db, 'quizzes', DEFAULT_QUIZ_ID, 'contacts', entry.id));
      await batch.commit();
      if (editingEntry?.id === entry.id) {
        setEditingEntry(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa] text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <OzzSenalLogo size="sm" />
            <span>Kuis Tebak Skor Arsenal</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#fixtures-arsenal"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fixtures Arsenal
            </a>
            <a
              href="#input-tebakan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Input Tebakan
            </a>
            <a
              href="#hasil-pertandingan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Hasil Resmi
            </a>
            <a
              href="#tabel-klasemen"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Tabel Klasemen
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Akun
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady || signingIn}
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Google
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {!authReady ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
            <div className="h-64 bg-slate-200 rounded-2xl animate-pulse" />
          </div>
        ) : !user ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800">
              <img
                src={HERO_STADIUM_IMAGE}
                alt="Stadion Pertandingan Arsenal"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-slate-950/65" />

              <div className="relative z-10 p-8 sm:p-14 max-w-2xl">
                <div className="mb-5">
                  <OzzSenalLogo size="lg" showText />
                </div>
                <div className="text-xs font-semibold text-red-400 tracking-wide mb-3">
                  Panel Manajemen Kuis · Arsenal Matchday
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white mb-4 text-balance">
                  Input Tebak Skor &amp; Klasemen Resmi Pertandingan Arsenal
                </h1>
                <p className="text-base text-slate-200 leading-relaxed mb-8">
                  Fixtures Arsenal selalu diperbarui otomatis untuk 5 jadwal pertandingan ke depan (termasuk pembaruan H-2 sebelum kickoff), lengkap dengan pencocokan 3 hasil resmi (Pemenang +1, Skor +2, Pencetak Gol +2), serta tombol Poin Extra Member +1 di tabel klasemen.
                </p>

                {authError && (
                  <div className="mb-5 px-4 py-3 text-sm text-red-200 bg-red-950/80 border border-red-700 rounded-lg">
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  {signingIn
                    ? 'Menghubungkan Akun...'
                    : 'Masuk dengan Google untuk Mulai'}
                </button>

                <div className="mt-6 flex items-center gap-2 text-xs text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Setiap perangkat/akun dapat mengirim lebih dari 1 tebakan skor, dengan nomor WhatsApp peserta terlindungi aman di Firestore.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
            {workspaceError && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="break-words">{workspaceError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkspaceRetryTick((t) => t + 1)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {quizMissing && !isOwnerAdmin && (
              <div className="p-5 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
                Menunggu pemilik kuis ({ADMIN_EMAIL}) mengaktifkan kuis pertandingan ini. Setelah diaktifkan, formulir tebakan dan tabel klasemen akan tampil otomatis.
              </div>
            )}
            <section className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800">
              <img
                src={HERO_STADIUM_IMAGE}
                alt="Stadion Pertandingan Arsenal"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-slate-900/75" />

              <div className="relative z-10 p-6 sm:p-10">
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-8 border-b border-white/15">
                  <div>
                    <div className="mb-4">
                      <OzzSenalLogo size="lg" showText />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mb-2">
                      <span>
                        {match?.competition || DEFAULT_ACTIVE_FIXTURE.competition}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{match?.venue || DEFAULT_ACTIVE_FIXTURE.venue}</span>
                      {match?.kickoffIso && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatKickoffLocal(match.kickoffIso)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {match?.status === 'finished'
                          ? 'Pertandingan Selesai'
                          : match?.predictionsClosed
                            ? 'Input Tebak Skor Berakhir'
                            : 'Penerimaan Tebakan Aktif'}
                      </span>
                    </div>
                    <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                      {match?.matchTitle || DEFAULT_ACTIVE_FIXTURE.matchTitle}
                    </h1>
                  </div>

                  {match?.status === 'finished' && (
                    <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-5 py-3 text-white">
                      <div className="text-xs text-slate-300 mb-1">
                        Skor Resmi · Gol Pertama: {match.officialFirstGoalscorer}
                      </div>
                      <div className="font-mono tabular-nums text-2xl font-bold">
                        Arsenal {match.officialArsenalScore} -{' '}
                        {match.officialOpponentScore} {match.opponentName}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
                  <div>
                    <div className="text-xs text-slate-300 mb-1">
                      Total Penebak
                    </div>
                    <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">
                      {stats.total}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-300 mb-1">
                      Poin Extra Member +1
                    </div>
                    <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-400">
                      {stats.extraCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-300 mb-1">
                      Nilai Tertinggi
                    </div>
                    <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">
                      {stats.topScore}{' '}
                      <span className="text-sm font-sans font-normal text-slate-300">
                        poin
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-300 mb-1">
                      Tebak 3/3 Benar
                    </div>
                    <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-400">
                      {stats.perfectCount}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {match && (
              <ScheduleSyncPanel
                match={match}
                isOwnerAdmin={isOwnerAdmin}
                schedule={schedule}
                isLoading={isLoadingSchedule}
                isApplying={isApplyingFixture}
                error={scheduleError}
                lastAutoSyncMessage={lastAutoSyncMessage}
                onRefreshSchedule={() => fetchSchedule(true)}
                onToggleAutoSyncH2={handleToggleAutoSyncH2}
                onApplyFixture={handleApplyFixture}
              />
            )}

            {match && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7">
                  <PredictionForm
                    opponentName={
                      match.opponentName || DEFAULT_ACTIVE_FIXTURE.opponentName
                    }
                    isOwnerAdmin={isOwnerAdmin}
                    predictionsClosed={Boolean(match.predictionsClosed)}
                    matchFinished={match.status === 'finished'}
                    isTogglingClosed={isTogglingClosed}
                    editingEntry={editingEntry}
                    isSubmitting={isSubmittingForm}
                    onRequestToggleClosed={handleRequestTogglePredictionsClosed}
                    onSubmit={handleSubmitPrediction}
                    onCancelEdit={() => setEditingEntry(null)}
                  />
                </div>

                <div className="lg:col-span-5">
                  <OfficialResultPanel
                    match={match}
                    isOwnerAdmin={isOwnerAdmin}
                    isSaving={isSavingMatch}
                    onUpdateFixture={handleUpdateFixture}
                    onSubmitOfficialResult={handleSubmitOfficialResult}
                    onReopenMatch={handleReopenMatch}
                  />
                </div>
              </div>
            )}

            {!match && !quizMissing && isLoadingData && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="lg:col-span-5 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            )}

            {match && (
              <LeaderboardTable
                match={match}
                isOwnerAdmin={isOwnerAdmin}
                currentUid={uid || ''}
                scoredList={scoredLeaderboard}
                isLoading={isLoadingData}
                isResetting={isResettingLeaderboard}
                togglingExtraId={togglingExtraId}
                deletingId={deletingId}
                onToggleExtraChecklist={handleToggleExtraChecklist}
                onEditEntry={(entry) => {
                  setEditingEntry(entry);
                  document
                    .getElementById('input-tebakan')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                onDeleteEntry={handleDeleteEntry}
                onResetLeaderboard={handleRequestResetLeaderboard}
              />
            )}

            <section
              id="aturan-poin"
              className="pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-8"
            >
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-1.5">
                  01. Fixtures Arsenal (5 Jadwal Ke Depan)
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Aplikasi selalu memperbarui 5 jadwal pertandingan resmi Arsenal berikutnya dan menyinkronkan lawan, kompetisi, stadion, serta jam kickoff secara otomatis mulai 2 hari (48 jam) sebelum kickoff.
                </p>
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-1.5">
                  02. Penilaian 3 Tebakan (1 / 2 / 2 Poin)
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tebakan Tim Pemenang benar mendapat <strong className="text-slate-900">1 poin</strong>, Skor Final benar mendapat <strong className="text-slate-900">2 poin</strong>, dan Pencetak Gol Pertama Arsenal benar mendapat <strong className="text-slate-900">2 poin</strong> (maksimal 5 poin dasar).
                </p>
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-1.5">
                  03. Poin Extra Member +1
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Gunakan tombol <strong className="text-slate-900">Poin Extra Member +1</strong> di Tabel Klasemen (dilindungi password pemilik) untuk menambahkan 1 poin ekstra bagi member.
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      <OwnerPasswordModal
        isOpen={Boolean(pendingOwnerAction)}
        actionTitle={
          pendingOwnerAction?.type === 'togglePredictionsClosed'
            ? match?.predictionsClosed
              ? 'Buka Kembali Input Tebak Skor'
              : 'Hentikan Input Tebak Skor'
            : pendingOwnerAction?.type === 'toggleExtraChecklist'
              ? 'Poin Extra Member +1'
              : pendingOwnerAction?.type === 'resetLeaderboard'
                ? 'Reset Tabel Klasemen'
                : ''
        }
        actionDescription={
          pendingOwnerAction?.type === 'togglePredictionsClosed'
            ? match?.predictionsClosed
              ? 'Masukkan password pemilik yang sama untuk membuka kembali penerimaan tebakan peserta.'
              : 'Masukkan password pemilik untuk menghentikan pengiriman tebakan baru dari peserta.'
            : pendingOwnerAction?.type === 'toggleExtraChecklist'
              ? `Masukkan password pemilik untuk ${
                  pendingOwnerAction.entry.hasExtraChecklist
                    ? 'mencabut'
                    : 'menambahkan'
                } Poin Extra Member +1 bagi ${pendingOwnerAction.entry.accountName}.`
              : pendingOwnerAction?.type === 'resetLeaderboard'
                ? 'Masukkan password pemilik untuk menghapus semua data peserta dari tabel klasemen pertandingan ini.'
                : ''
        }
        onClose={() => setPendingOwnerAction(null)}
        onAuthorized={handleConfirmOwnerAction}
      />

      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Kuis Tebak Skor Arsenal · Manajemen Skor &amp; Klasemen</span>
          <span>Pemenang +1 · Skor +2 · Pencetak Gol +2 · Poin Extra Member +1</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QuizAppContent />
    </ErrorBoundary>
  );
}
