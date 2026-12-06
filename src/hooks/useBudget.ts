import { useEffect, useState } from 'react';
import { subscribeBudgetSettings, subscribeSalaries } from '../services/budget';
import type { BudgetSettings, Salary } from '../types';

export function useBudget(userId: string | undefined) {
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [settings, setSettings] = useState<BudgetSettings | null>(null);
  const [salaryLoading, setSalaryLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadedUserId, setLoadedUserId] = useState<string>();
  useEffect(() => {
    if (!userId) return;
    setSalaries([]); setSettings(null); setSalaryLoading(true); setSettingsLoading(true); setError(''); setLoadedUserId(userId);
    const fail = (err: Error) => { setError(err.message); setSalaryLoading(false); setSettingsLoading(false); };
    const unsubscribeSalary = subscribeSalaries(userId, (items) => { setSalaries(items); setSalaryLoading(false); }, fail);
    const unsubscribeSettings = subscribeBudgetSettings(userId, (data) => { setSettings(data); setSettingsLoading(false); }, fail);
    return () => { unsubscribeSalary(); unsubscribeSettings(); };
  }, [userId]);
  const current = loadedUserId === userId;
  return { salaries: current ? salaries : [], settings: current ? settings : null, loading: !current || salaryLoading || settingsLoading, error: current ? error : '' };
}
