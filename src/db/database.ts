import Dexie, { type Table } from 'dexie';
import { TKPI_SEED_FOODS } from '../data/tkpiSeed';
import { calculateTdeeTargets, getProtocolFastingHours } from '../lib/nutritionMath';
import type {
  FastingProtocol,
  FastingSession,
  FoodLogEntry,
  TkpiFood,
  UserProfile,
} from '../types/nutrition';

class KaloriNusantaraDB extends Dexie {
  userProfile!: Table<UserProfile, 'default'>;
  tkpiFoods!: Table<TkpiFood, string>;
  foodLogs!: Table<FoodLogEntry, string>;
  fastingSessions!: Table<FastingSession, string>;

  constructor() {
    super('KaloriNusantaraDB');
    this.version(1).stores({
      userProfile: 'id',
      tkpiFoods: 'id, name, category, *aliases',
      foodLogs: 'id, date, mealType, createdAt',
      hydrationLogs: 'date',
    });
    this.version(2)
      .stores({
        userProfile: 'id',
        tkpiFoods: 'id, name, category, *aliases',
        foodLogs: 'id, date, mealType, createdAt',
        hydrationLogs: null,
        fastingSessions: 'id, status, startTime',
      })
      .upgrade(async (tx) => {
        await tx
          .table('userProfile')
          .toCollection()
          .modify((profile: Record<string, unknown>) => {
            delete profile.waterTargetMl;
            if (!profile.fastingProtocol) {
              profile.fastingProtocol = '16:8';
            }
            if (!profile.customFastingHours) {
              profile.customFastingHours = 14;
            }
          });
      });
  }
}

export const db = new KaloriNusantaraDB();

export function createDefaultProfile(): UserProfile {
  const targets = calculateTdeeTargets({
    gender: 'male',
    age: 26,
    weightKg: 68,
    heightCm: 170,
    activityLevel: 'light',
    goal: 'maintain',
  });

  return {
    id: 'default',
    name: 'Sahabat Nusantara',
    gender: 'male',
    age: 26,
    weightKg: 68,
    heightCm: 170,
    activityLevel: 'light',
    goal: 'maintain',
    dailyCalorieTarget: targets.dailyCalorieTarget,
    proteinTargetG: targets.proteinTargetG,
    carbsTargetG: targets.carbsTargetG,
    fatTargetG: targets.fatTargetG,
    fastingProtocol: '16:8',
    customFastingHours: 14,
    byokApiKey: '',
    theme: 'light',
    onboardingCompleted: false,
    updatedAt: Date.now(),
  };
}

let initPromise: Promise<void> | null = null;

export async function ensureDatabaseInitialized(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const existingFoodsCount = await db.tkpiFoods.count();
    if (existingFoodsCount === 0) {
      await db.tkpiFoods.bulkPut(TKPI_SEED_FOODS);
    } else {
      const existingIds = new Set(await db.tkpiFoods.toCollection().primaryKeys());
      const missingSeeds = TKPI_SEED_FOODS.filter((item) => !existingIds.has(item.id));
      if (missingSeeds.length > 0) {
        await db.tkpiFoods.bulkPut(missingSeeds);
      }
    }

    const profile = await db.userProfile.get('default');
    if (!profile) {
      await db.userProfile.put(createDefaultProfile());
    } else if (!profile.fastingProtocol) {
      await db.userProfile.put({
        ...profile,
        fastingProtocol: '16:8',
        customFastingHours: profile.customFastingHours || 14,
      });
    }
  })();

  return initPromise;
}

export async function getProfile(): Promise<UserProfile> {
  await ensureDatabaseInitialized();
  const profile = await db.userProfile.get('default');
  return profile ?? createDefaultProfile();
}

export async function saveProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
  const current = await getProfile();
  const next: UserProfile = {
    ...current,
    ...updates,
    id: 'default',
    updatedAt: Date.now(),
  };
  await db.userProfile.put(next);
  return next;
}

export async function getLogsByDate(date: string): Promise<FoodLogEntry[]> {
  await ensureDatabaseInitialized();
  const entries = await db.foodLogs.where('date').equals(date).toArray();
  return entries.sort((a, b) => a.createdAt - b.createdAt);
}

export async function addFoodLogs(entries: FoodLogEntry[]): Promise<void> {
  await ensureDatabaseInitialized();
  await db.foodLogs.bulkPut(entries);
}

export async function updateFoodLog(entry: FoodLogEntry): Promise<void> {
  await db.foodLogs.put(entry);
}

export async function deleteFoodLog(id: string): Promise<void> {
  await db.foodLogs.delete(id);
}

export async function getActiveFastingSession(): Promise<FastingSession | null> {
  await ensureDatabaseInitialized();
  const active = await db.fastingSessions.where('status').equals('fasting').toArray();
  if (active.length === 0) return null;
  active.sort((a, b) => b.startTime - a.startTime);
  return active[0];
}

export async function getRecentFastingSessions(limit = 5): Promise<FastingSession[]> {
  await ensureDatabaseInitialized();
  const completed = await db.fastingSessions.where('status').equals('completed').toArray();
  return completed.sort((a, b) => b.startTime - a.startTime).slice(0, limit);
}

export async function startFastingSession(params: {
  protocol: FastingProtocol;
  customHours: number;
  startTime?: number;
  targetEndTime?: number;
}): Promise<FastingSession> {
  await ensureDatabaseInitialized();
  // Ensure any lingering active sessions are marked completed first
  const activeList = await db.fastingSessions.where('status').equals('fasting').toArray();
  const now = Date.now();
  if (activeList.length > 0) {
    await db.fastingSessions.bulkPut(
      activeList.map((s) => ({ ...s, status: 'completed' as const, actualEndTime: s.actualEndTime ?? now }))
    );
  }

  const startTime = params.startTime ?? now;
  const durationHours = getProtocolFastingHours(params.protocol, params.customHours);
  const targetEndTime = params.targetEndTime ?? startTime + durationHours * 3600 * 1000;

  const session: FastingSession = {
    id: `fast-${now}-${Math.random().toString(36).slice(2, 6)}`,
    protocol: params.protocol,
    startTime,
    targetEndTime,
    actualEndTime: null,
    status: 'fasting',
  };
  await db.fastingSessions.put(session);
  return session;
}

export async function completeFastingSession(id: string, actualEndTime?: number): Promise<FastingSession | null> {
  await ensureDatabaseInitialized();
  const existing = await db.fastingSessions.get(id);
  if (!existing) return null;
  const updated: FastingSession = {
    ...existing,
    actualEndTime: actualEndTime ?? Date.now(),
    status: 'completed',
  };
  await db.fastingSessions.put(updated);
  return updated;
}

export async function updateFastingSessionTimes(
  id: string,
  updates: { protocol?: FastingProtocol; startTime: number; targetEndTime: number }
): Promise<FastingSession | null> {
  await ensureDatabaseInitialized();
  const existing = await db.fastingSessions.get(id);
  if (!existing) return null;
  const updated: FastingSession = {
    ...existing,
    protocol: updates.protocol ?? existing.protocol,
    startTime: updates.startTime,
    targetEndTime: updates.targetEndTime,
  };
  await db.fastingSessions.put(updated);
  return updated;
}

export async function searchTkpiFoods(query: string, category?: string): Promise<TkpiFood[]> {
  await ensureDatabaseInitialized();
  let all = await db.tkpiFoods.toArray();
  if (category && category !== 'Semua') {
    all = all.filter((f) => f.category === category);
  }
  const q = query.trim().toLowerCase();
  if (!q) {
    return all.sort((a, b) => a.name.localeCompare(b.name));
  }
  return all
    .filter((f) => {
      const inName = f.name.toLowerCase().includes(q);
      const inAliases = f.aliases.some((a) => a.toLowerCase().includes(q));
      return inName || inAliases;
    })
    .sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.name.localeCompare(b.name);
    });
}

export async function addCustomTkpiFood(food: TkpiFood): Promise<void> {
  await ensureDatabaseInitialized();
  await db.tkpiFoods.put(food);
}
