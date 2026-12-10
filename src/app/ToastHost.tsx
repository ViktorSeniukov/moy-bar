import { useUi } from '../store/uiStore';
import { Toast } from '../ui';
import { undoLog } from './notify';

/** Тост из useUi; «Отменить» — если есть id записи журнала. */
export function ToastHost() {
  const t = useUi((s) => s.toast);
  const hide = useUi((s) => s.hideToast);
  if (!t) return null;
  const undoId = t.undoId;
  return <Toast text={t.text} showKey={t.key} onHide={hide} onUndo={undoId ? () => undoLog(undoId) : undefined} />;
}
