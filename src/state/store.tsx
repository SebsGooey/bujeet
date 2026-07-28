import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Category, Expense, IncomeEntry, MonthBudget } from '../lib/types';
import { emptyMonth, id, isValidAppData, loadData, saveData } from '../lib/storage';
import { addMonths, currentMonthKey } from '../lib/month';

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export type Action =
  | { type: 'SET_CURRENCY'; currency: string }
  | { type: 'ADD_INCOME'; monthKey: string; input: Omit<IncomeEntry, 'id'> }
  | { type: 'UPDATE_INCOME'; monthKey: string; id: string; patch: Partial<Omit<IncomeEntry, 'id'>> }
  | { type: 'REMOVE_INCOME'; monthKey: string; id: string }
  | { type: 'ADD_CATEGORY'; monthKey: string; input: Omit<Category, 'id' | 'sortOrder'> }
  | { type: 'UPDATE_CATEGORY'; monthKey: string; id: string; patch: Partial<Omit<Category, 'id'>> }
  | { type: 'REMOVE_CATEGORY'; monthKey: string; id: string }
  | { type: 'MOVE_CATEGORY'; monthKey: string; id: string; direction: 'up' | 'down' }
  | { type: 'ADD_EXPENSE'; monthKey: string; input: Omit<Expense, 'id'> }
  | { type: 'UPDATE_EXPENSE'; monthKey: string; id: string; patch: Partial<Omit<Expense, 'id'>> }
  | { type: 'REMOVE_EXPENSE'; monthKey: string; id: string }
  | { type: 'COPY_FROM_PREVIOUS_MONTH'; monthKey: string }
  | { type: 'REPLACE_ALL'; data: AppData };

function withMonth(
  data: AppData,
  monthKey: string,
  update: (month: MonthBudget) => MonthBudget,
): AppData {
  const month = data.months[monthKey] ?? emptyMonth();
  return { ...data, months: { ...data.months, [monthKey]: update(month) } };
}

export function reducer(data: AppData, action: Action): AppData {
  switch (action.type) {
    case 'SET_CURRENCY':
      return { ...data, settings: { ...data.settings, currency: action.currency } };

    case 'ADD_INCOME':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        incomes: [...m.incomes, { id: id(), ...action.input }],
      }));
    case 'UPDATE_INCOME':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        incomes: m.incomes.map((i) => (i.id === action.id ? { ...i, ...action.patch } : i)),
      }));
    case 'REMOVE_INCOME':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        incomes: m.incomes.filter((i) => i.id !== action.id),
      }));

    case 'ADD_CATEGORY':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        categories: [
          ...m.categories,
          {
            id: id(),
            ...action.input,
            sortOrder: m.categories.reduce((max, c) => Math.max(max, c.sortOrder + 1), 0),
          },
        ],
      }));
    case 'UPDATE_CATEGORY':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        categories: m.categories.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c)),
      }));
    case 'REMOVE_CATEGORY':
      // Removing a category also removes its expenses (no orphans).
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        categories: m.categories.filter((c) => c.id !== action.id),
        expenses: m.expenses.filter((e) => e.categoryId !== action.id),
      }));
    case 'MOVE_CATEGORY':
      return withMonth(data, action.monthKey, (m) => {
        const sorted = [...m.categories].sort((a, b) => a.sortOrder - b.sortOrder);
        const idx = sorted.findIndex((c) => c.id === action.id);
        const swapWith = action.direction === 'up' ? idx - 1 : idx + 1;
        if (idx === -1 || swapWith < 0 || swapWith >= sorted.length) return m;
        const a = sorted[idx];
        const b = sorted[swapWith];
        return {
          ...m,
          categories: m.categories.map((c) =>
            c.id === a.id
              ? { ...c, sortOrder: b.sortOrder }
              : c.id === b.id
                ? { ...c, sortOrder: a.sortOrder }
                : c,
          ),
        };
      });

    case 'ADD_EXPENSE':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        expenses: [...m.expenses, { id: id(), ...action.input }],
      }));
    case 'UPDATE_EXPENSE':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        expenses: m.expenses.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)),
      }));
    case 'REMOVE_EXPENSE':
      return withMonth(data, action.monthKey, (m) => ({
        ...m,
        expenses: m.expenses.filter((e) => e.id !== action.id),
      }));

    case 'COPY_FROM_PREVIOUS_MONTH': {
      const prev = data.months[addMonths(action.monthKey, -1)];
      if (!prev) return data;
      // Replaces this month's incomes and planned categories with fresh copies
      // (new ids); existing expenses of the target month are dropped because
      // their categoryIds would no longer resolve.
      return withMonth(data, action.monthKey, () => ({
        incomes: prev.incomes.map((i) => ({ ...i, id: id() })),
        categories: prev.categories.map((c) => ({ ...c, id: id() })),
        expenses: [],
      }));
    }

    case 'REPLACE_ALL':
      return isValidAppData(action.data) ? action.data : data;
  }
}

// ---------------------------------------------------------------------------
// Context + provider
// ---------------------------------------------------------------------------

interface StoreContextValue {
  data: AppData;
  dispatch: React.Dispatch<Action>;
  monthKey: string;
  setMonthKey: (key: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, loadData);
  const [monthKey, setMonthKey] = useState(currentMonthKey);

  // Persist on every state change.
  useEffect(() => {
    saveData(data);
  }, [data]);

  const value = useMemo(
    () => ({ data, dispatch, monthKey, setMonthKey }),
    [data, monthKey],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('Bujeet hooks must be used inside <StoreProvider>');
  return ctx;
}

// ---------------------------------------------------------------------------
// Public hooks (frozen by src/CONTRACT.md)
// ---------------------------------------------------------------------------

export function useSettings() {
  const { data, dispatch } = useStore();
  const setCurrency = useCallback(
    (currency: string) => dispatch({ type: 'SET_CURRENCY', currency }),
    [dispatch],
  );
  return { currency: data.settings.currency, setCurrency };
}

export function useMonthKey() {
  const { monthKey, setMonthKey } = useStore();
  const nextMonth = useCallback(() => setMonthKey(addMonths(monthKey, 1)), [monthKey, setMonthKey]);
  const prevMonth = useCallback(() => setMonthKey(addMonths(monthKey, -1)), [monthKey, setMonthKey]);
  return { monthKey, setMonthKey, nextMonth, prevMonth };
}

export function useMonth(monthKey: string) {
  const { data, dispatch } = useStore();
  const month: MonthBudget = data.months[monthKey] ?? emptyMonth();

  const actions = useMemo(
    () => ({
      addIncome: (input: Omit<IncomeEntry, 'id'>) =>
        dispatch({ type: 'ADD_INCOME', monthKey, input }),
      updateIncome: (id: string, patch: Partial<Omit<IncomeEntry, 'id'>>) =>
        dispatch({ type: 'UPDATE_INCOME', monthKey, id, patch }),
      removeIncome: (id: string) => dispatch({ type: 'REMOVE_INCOME', monthKey, id }),

      addCategory: (input: Omit<Category, 'id' | 'sortOrder'>) =>
        dispatch({ type: 'ADD_CATEGORY', monthKey, input }),
      updateCategory: (id: string, patch: Partial<Omit<Category, 'id'>>) =>
        dispatch({ type: 'UPDATE_CATEGORY', monthKey, id, patch }),
      removeCategory: (id: string) => dispatch({ type: 'REMOVE_CATEGORY', monthKey, id }),
      moveCategory: (id: string, direction: 'up' | 'down') =>
        dispatch({ type: 'MOVE_CATEGORY', monthKey, id, direction }),

      addExpense: (input: Omit<Expense, 'id'>) =>
        dispatch({ type: 'ADD_EXPENSE', monthKey, input }),
      updateExpense: (id: string, patch: Partial<Omit<Expense, 'id'>>) =>
        dispatch({ type: 'UPDATE_EXPENSE', monthKey, id, patch }),
      removeExpense: (id: string) => dispatch({ type: 'REMOVE_EXPENSE', monthKey, id }),

      copyFromPreviousMonth: () => dispatch({ type: 'COPY_FROM_PREVIOUS_MONTH', monthKey }),
      replaceAllData: (data: AppData) => dispatch({ type: 'REPLACE_ALL', data }),
    }),
    [dispatch, monthKey],
  );

  const getAllData = useCallback((): AppData => data, [data]);

  return { month, ...actions, getAllData };
}
