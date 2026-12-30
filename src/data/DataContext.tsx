import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_COMPANY } from '../config';
import { buildModel, type Model, type ScootRow } from '../lib/analytics';
import { ApiError, clearSheetCache, fetchData, getToken, refreshToken, setToken, signOut as apiSignOut, tokenMinutesLeft, type ApiCall, type ApiData } from '../lib/api';
import { mk } from '../lib/format';

export interface Filters {
  coordinator: string; // Marketing Executive, '' = all
  salesCor: string; // Sales Co-ordinator, '' = all
  search: string;
}

interface Ctx {
  companyId: string;
  setCompanyId: (id: string) => void;
  data: ApiData | null;
  model: Model | null;
  loading: boolean;
  error: string | null;
  needSignIn: boolean;
  signIn: (idToken: string) => void;
  signOut: () => void;
  reload: (fresh?: boolean) => void;
  refMonth: number;
  setRefMonth: (k: number) => void;
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  /** Approved parties that are Active (Do Not Deal and Non Active ones are left out) */
  filteredRows: ScootRow[];
  /** Approved parties the CRM marked Non Active, same filters */
  inactiveRows: ScootRow[];
  /** The Company Master "Do Not Deal" parties of this company, same filters */
  dndRows: ScootRow[];
  coordinators: string[];
  salesCors: string[];
  addLocalCall: (c: ApiCall) => void;
}

const DataCtx = createContext<Ctx | null>(null);

const now = new Date();
const CURRENT_MONTH = mk(now.getFullYear(), now.getMonth());

export function DataProvider({ children }: { children: ReactNode }) {
  const [companyId, setCompanyIdState] = useState(() => localStorage.getItem('company') || DEFAULT_COMPANY);
  const [data, setData] = useState<ApiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needSignIn, setNeedSignIn] = useState(false);
  const [nonce, setNonce] = useState({ n: 0, fresh: false });
  const [refMonth, setRefMonth] = useState(CURRENT_MONTH);
  const [filters, setFiltersState] = useState<Filters>({ coordinator: '', salesCor: '', search: '' });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetchData(companyId, nonce.fresh)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setNeedSignIn(false);
      })
      .catch((e: Error) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 401) {
          setNeedSignIn(true);
          setData(null);
        } else {
          setError(e.message);
          setData(null);
        }
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [companyId, nonce]);

  // keep the 1-hour Google token fresh while the app is open; show sign-in if Google wants a click
  useEffect(() => {
    const onAsk = () => setNeedSignIn(true);
    window.addEventListener('scoot:signin', onAsk);
    const id = setInterval(() => {
      if (getToken() && tokenMinutesLeft() < 10) void refreshToken();
    }, 4 * 60_000);
    return () => { window.removeEventListener('scoot:signin', onAsk); clearInterval(id); };
  }, []);

  const setCompanyId = useCallback((id: string) => {
    localStorage.setItem('company', id);
    setCompanyIdState(id);
    setFiltersState({ coordinator: '', salesCor: '', search: '' });
  }, []);

  const model = useMemo(() => (data ? buildModel(data, refMonth) : null), [data, refMonth]);

  const matching = useMemo(() => {
    if (!model) return [];
    const q = filters.search.trim().toLowerCase();
    return model.rows.filter(
      (r) =>
        (!filters.coordinator || r.coordinator === filters.coordinator) &&
        (!filters.salesCor || r.salesCor === filters.salesCor) &&
        (!q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.city.toLowerCase().includes(q)),
    );
  }, [model, filters]);
  const filteredRows = useMemo(() => matching.filter((r) => !r.doNotDeal && !r.nonActive), [matching]);
  const inactiveRows = useMemo(() => matching.filter((r) => !r.doNotDeal && r.nonActive), [matching]);
  const dndRows = useMemo(() => matching.filter((r) => r.doNotDeal), [matching]);

  const coordinators = useMemo(() => [...new Set(model?.rows.map((r) => r.coordinator).filter(Boolean))].sort(), [model]);
  const salesCors = useMemo(() => [...new Set(model?.rows.map((r) => r.salesCor).filter(Boolean))].sort(), [model]);

  const addLocalCall = useCallback((c: ApiCall) => {
    setData((d) => (d ? { ...d, calls: [...d.calls, c] } : d));
  }, []);

  const value: Ctx = {
    companyId,
    setCompanyId,
    data,
    model,
    loading,
    error,
    needSignIn: needSignIn && !getToken(),
    signIn: (t) => { setToken(t); setNeedSignIn(false); setNonce((x) => ({ n: x.n + 1, fresh: false })); },
    signOut: () => { apiSignOut(); setData(null); setNeedSignIn(true); },
    reload: (fresh = true) => { if (fresh) clearSheetCache(); setNonce((x) => ({ n: x.n + 1, fresh })); },
    refMonth,
    setRefMonth,
    filters,
    setFilters: (f) => setFiltersState((s) => ({ ...s, ...f })),
    filteredRows,
    dndRows,
    inactiveRows,
    coordinators,
    salesCors,
    addLocalCall,
  };
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData must be used inside DataProvider');
  return c;
}
