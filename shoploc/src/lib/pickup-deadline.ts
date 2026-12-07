import type { Store } from '@/types/store';
import { DAYS_ORDER, computeStoreOpenStatus, parseOpeningHours } from '@/lib/opening-hours';

export interface QuickPickupPreset {
  id: string;
  label: string;
  sublabel: string;
  date: string;
  time: string;
}

export interface DeadlineEvaluation {
  urgency: 'none' | 'comfortable' | 'approaching' | 'urgent' | 'overdue';
  formattedDeadline: string;
  remainingLabel: string | null;
}

export function toLocalDateInput(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalTimeInput(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function evaluatePickupDeadline(pickupDeadline?: string | null): DeadlineEvaluation {
  if (!pickupDeadline) {
    return { urgency: 'none', formattedDeadline: '', remainingLabel: null };
  }
  const target = new Date(pickupDeadline);
  if (Number.isNaN(target.getTime())) {
    return { urgency: 'none', formattedDeadline: pickupDeadline, remainingLabel: null };
  }

  const formattedDeadline = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  }).format(target);

  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) {
    return {
      urgency: 'overdue',
      formattedDeadline,
      remainingLabel: 'Délai limite dépassé',
    };
  }

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours <= 3) {
    const mins = Math.max(1, Math.round(diffMs / 60000));
    const remainingLabel =
      mins < 60
        ? `Il reste ${mins} min`
        : `Il reste ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`;
    return {
      urgency: 'urgent',
      formattedDeadline,
      remainingLabel,
    };
  }

  if (diffHours <= 24) {
    const hours = Math.ceil(diffHours);
    return {
      urgency: 'approaching',
      formattedDeadline,
      remainingLabel: `Moins de ${hours}h restantes`,
    };
  }

  return {
    urgency: 'comfortable',
    formattedDeadline,
    remainingLabel: null,
  };
}

function findDaySchedule(store: Store, targetDate: Date) {
  const parsed = parseOpeningHours(store.openingHours);
  const dayIdx = targetDate.getDay();
  const dayMeta = DAYS_ORDER.find((item) => item.dayIndex === dayIdx);
  if (!dayMeta) return null;
  return parsed.find((s) => s.day.toLowerCase() === dayMeta.day.toLowerCase()) || null;
}

export function buildSmartPickupPresets(store: Store, now: Date = new Date()): QuickPickupPreset[] {
  const presets: QuickPickupPreset[] = [];
  const todayStr = toLocalDateInput(now);
  const todaySchedule = findDaySchedule(store, now);

  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  inTwoHours.setMinutes(Math.ceil(inTwoHours.getMinutes() / 15) * 15, 0, 0);
  if (toLocalDateInput(inTwoHours) === todayStr) {
    const timeStr = toLocalTimeInput(inTwoHours);
    if (!todaySchedule || (todaySchedule.open && timeStr <= todaySchedule.end)) {
      presets.push({
        id: 'in-2h',
        label: 'Dans 2 heures',
        sublabel: `Auj. ${timeStr}`,
        date: todayStr,
        time: timeStr,
      });
    }
  }

  const todayClosing = todaySchedule?.open ? todaySchedule.end : '19:00';
  const todayCloseDate = new Date(`${todayStr}T${todayClosing}:00`);
  if (
    (!todaySchedule || todaySchedule.open) &&
    todayCloseDate.getTime() > now.getTime() + 20 * 60 * 1000
  ) {
    presets.push({
      id: 'today-close',
      label: 'Auj. fermeture',
      sublabel: `Auj. ${todayClosing}`,
      date: todayStr,
      time: todayClosing,
    });
  }

  for (let offset = 1; offset <= 7; offset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    const sched = findDaySchedule(store, candidate);
    if (!store.openingHours || (sched && sched.open)) {
      const dateStr = toLocalDateInput(candidate);
      const dayLabel =
        offset === 1
          ? 'Demain'
          : candidate.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
      const closeTime = sched?.end || '19:00';

      if (offset === 1 && (!sched || ('12:30' >= sched.start && '12:30' <= closeTime))) {
        presets.push({
          id: 'tomorrow-noon',
          label: 'Demain midi',
          sublabel: '12:30',
          date: dateStr,
          time: '12:30',
        });
      }

      presets.push({
        id: 'next-open-close',
        label: `${dayLabel} fermeture`,
        sublabel: closeTime,
        date: dateStr,
        time: closeTime,
      });
      break;
    }
  }

  const in48h = new Date(now);
  in48h.setDate(now.getDate() + 2);
  const sched48 = findDaySchedule(store, in48h);
  const date48Str = toLocalDateInput(in48h);
  const close48 = sched48?.open ? sched48.end : '19:00';
  if (!presets.some((p) => p.date === date48Str && p.time === close48)) {
    const label48 = in48h.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
    presets.push({
      id: 'plus-48h',
      label: `Sous 48h (${label48})`,
      sublabel: close48,
      date: date48Str,
      time: close48,
    });
  }

  return presets.slice(0, 4);
}

export function checkPickupScheduleWarning(
  store: Store,
  date: string,
  time: string
): string | null {
  if (!date || !time) return null;
  const candidate = new Date(`${date}T${time}:00`);
  if (Number.isNaN(candidate.getTime()) || candidate.getTime() <= Date.now()) {
    return null;
  }
  if (
    !store.openingHours &&
    !store.absenceStartDate &&
    (!store.absences || store.absences.length === 0)
  ) {
    return null;
  }

  const checkMoment = new Date(candidate.getTime() - 60 * 1000);
  const status = computeStoreOpenStatus(
    store.openingHours,
    store.absenceStartDate,
    store.absenceEndDate,
    store.absences,
    checkMoment
  );
  if (status.isAbsent) {
    return `Attention : cette échéance tombe pendant une période d'absence déclarée (${status.statusText}).`;
  }
  if (status.hasHours && !status.isOpen) {
    const sched = findDaySchedule(store, candidate);
    if (sched && !sched.open) {
      return `Attention : votre commerce est habituellement fermé le ${sched.day}.`;
    }
    if (sched) {
      return `Info : cette heure dépasse vos horaires habituels du ${sched.day} (${sched.start} - ${sched.end}).`;
    }
  }
  return null;
}
