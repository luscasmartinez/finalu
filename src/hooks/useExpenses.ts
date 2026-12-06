import { useEffect, useState } from 'react';
import { subscribeExpenses } from '../services/expenses';
import type { Expense } from '../types';

export function useExpenses(userId: string | undefined, all = false) {
  const [items, setItems] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subscriptionKey, setSubscriptionKey] = useState('');
  const key = `${userId || ''}:${all}`;
  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    setError('');
    setSubscriptionKey(key);
    return subscribeExpenses(userId, all, (data) => { setItems(data); setLoading(false); }, (err) => { setError(err.message); setLoading(false); });
  }, [userId, all, key]);
  return { items: subscriptionKey === key ? items : [], loading: subscriptionKey !== key || loading, error: subscriptionKey === key ? error : '' };
}
