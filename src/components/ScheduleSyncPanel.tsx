import React, { useMemo } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  ARSENAL_UPCOMING_FIXTURES,
  ArsenalScheduleResponse,
  GoogleFixture,
  MatchQuiz,
} from '../types/quiz';

interface ScheduleSyncPanelProps {
  match: MatchQuiz;
  isOwnerAdmin: boolean;
  schedule: ArsenalScheduleResponse | null;
  isLoading: boolean;
  isApplying: boolean;
  error: string | null;
  lastAutoSyncMessage: string | null;
  onRefreshSchedule: () => Promise<void>;
  onToggleAutoSyncH2: () => Promise<void>;
  onApplyFixture: (fixture: GoogleFixture) => Promise<void>;
}

export function formatKickoffLocal(iso: string): string {
  if (!iso) return 'Belum dijadwalkan';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Belum dijadwalkan';
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

function formatCountdown(hoursUntilKickoff: number): string {
  if (hoursUntilKickoff <= 0) {
    return 'Hari Pertandingan';
  }
  const totalHours = Math.floor(hoursUntilKickoff);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) {
    return `${days} hari ${hours} jam lagi`;
  }
  return `${hours} jam lagi`;
}

export const ScheduleSyncPanel: React.FC<ScheduleSyncPanelProps> = ({
  match,
  isOwnerAdmin,
  schedule,
  isLoading,
  isApplying,
  error,
  lastAutoSyncMessage,
  onRefreshSchedule,
  onToggleAutoSyncH2,
  onApplyFixture,
}) => {
  const displayFixtures: GoogleFixture[] = useMemo(() => {
    const nowMs = Date.now();
    if (schedule?.fixtures && schedule.fixtures.length > 0) {
      return schedule.fixtures
        .map((f) => {
          const hoursUntilKickoff =
            (new Date(f.kickoffIso).getTime() - nowMs) / (1000 * 60 * 60);
          return {
            ...f,
            hoursUntilKickoff,
            withinTwoDays: hoursUntilKickoff <= 48 && hoursUntilKickoff >= -6,
          };
        })
        .filter((f) => f.hoursUntilKickoff >= -3)
        .slice(0, 5);
    }
    return ARSENAL_UPCOMING_FIXTURES.map((f) => {
      const hoursUntilKickoff =
        (new Date(f.kickoffIso).getTime() - nowMs) / (1000 * 60 * 60);
      return {
        ...f,
        hoursUntilKickoff,
        withinTwoDays: hoursUntilKickoff <= 48 && hoursUntilKickoff >= -6,
      };
    })
      .filter((f) => f.hoursUntilKickoff >= -3)
      .slice(0, 5);
  }, [schedule]);

  const activeH2 =
    schedule?.activeH2Fixture ??
    displayFixtures.find((f) => f.withinTwoDays) ??
    null;
  const nextFixture = displayFixtures[0] ?? null;

  const h2Notice = activeH2
    ? `Laga ${activeH2.matchTitle} berada dalam jendela H-2 (≤ 48 jam sebelum kickoff). Menampilkan 5 jadwal ke depan.`
    : nextFixture
      ? `Menampilkan 5 jadwal ke depan. Laga terdekat (${nextFixture.matchTitle}) dimulai ${formatCountdown(nextFixture.hoursUntilKickoff)}.`
      : 'Belum ada jadwal mendatang yang terdeteksi.';

  return (
    <section
      id="fixtures-arsenal"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 mb-5 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Fixtures Arsenal (5 Jadwal Ke Depan)
          </h2>
          <p className="text-sm text-slate-600 mt-1">{h2Notice}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isOwnerAdmin && (
            <button
              type="button"
              disabled={isApplying}
              onClick={onToggleAutoSyncH2}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                match.autoSyncH2
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : 'border-slate-300 bg-slate-50 text-slate-700'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              {match.autoSyncH2
                ? 'Auto-Update H-2: Aktif'
                : 'Auto-Update H-2: Nonaktif'}
            </button>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={onRefreshSchedule}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            {isLoading ? 'Memperbarui Fixtures...' : 'Perbarui Fixtures'}
          </button>
        </div>
      </div>

      {lastAutoSyncMessage && (
        <div className="mb-5 flex items-center gap-2 px-4 py-3 text-sm font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
          <Check className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{lastAutoSyncMessage}</span>
        </div>
      )}

      {schedule?.fallbackNotice && !error && (
        <div className="mb-5 flex items-center gap-2 px-4 py-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
          <Calendar className="w-4 h-4 shrink-0 text-slate-500" />
          <span>{schedule.fallbackNotice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 px-4 py-3 text-sm font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && displayFixtures.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 bg-slate-100 rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
          {displayFixtures.map((fixture) => {
            const isCurrent =
              (match.opponentName || '').toLowerCase() ===
                (fixture.opponentName || '').toLowerCase() &&
              match.kickoffIso === fixture.kickoffIso;

            return (
              <div
                key={`${fixture.opponentName}-${fixture.kickoffIso}`}
                className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isCurrent ? 'bg-red-50/50' : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold text-slate-900">
                      {fixture.matchTitle}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {fixture.competition}
                    </span>
                    {fixture.withinTwoDays && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs font-semibold text-red-700">
                          Dalam Jendela H-2 (Siap Otomatis)
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1 font-mono tabular-nums">
                    <span>{formatKickoffLocal(fixture.kickoffIso)}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-sans">{fixture.venue}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-sans font-medium text-slate-700">
                      {formatCountdown(fixture.hoursUntilKickoff)}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {isCurrent ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md whitespace-nowrap">
                      <Check className="w-3.5 h-3.5" />
                      Laga Aktif
                    </span>
                  ) : isOwnerAdmin ? (
                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => onApplyFixture(fixture)}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                    >
                      {match.status === 'finished'
                        ? 'Mulai Kuis Laga Ini'
                        : 'Terapkan Jadwal'}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {schedule && schedule.sources.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="font-semibold text-slate-600">
            Sumber Fixtures:
          </span>
          {schedule.sources.map((src) => (
            <a
              key={src.uri}
              href={src.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-slate-900 underline underline-offset-2"
            >
              <span className="truncate max-w-[200px]">{src.title}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
};
