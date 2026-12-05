import { NotificationType } from '../constants.ts';
import { store } from './store.ts';

export async function notifyAllAuthorities(params: {
  title: string;
  message: string;
  incidentId?: string | null;
  type: NotificationType;
  severity?: string;
  locality?: string;
}): Promise<number> {
  const authorities = await store.listUsersByRole('admin');
  if (authorities.length === 0) return 0;
  return store.createNotificationsBulk(
    authorities.map((auth) => ({
      userId: auth.id,
      title: params.title,
      message: params.message,
      incidentId: params.incidentId ?? null,
      type: params.type,
      severity: params.severity || '',
      locality: params.locality || '',
    }))
  );
}
