import { useEffect, useMemo, useState } from 'react';
import { parseBarState } from '../../domain/logic';
import { pickState, useBar } from '../../store/barStore';
import { toast } from '../../app/notify';
import { Button, Field, Hint, Muted, Row, Sheet, buttonClass } from '../../ui';
import s from './Journal.module.css';

/** Экспорт: JSON в поле + «Скопировать» + «Скачать файл». */
export function ExportSheet({ onClose }: { onClose: () => void }) {
  const json = useMemo(() => JSON.stringify(pickState(useBar.getState())), []);
  const url = useMemo(() => URL.createObjectURL(new Blob([json], { type: 'application/json' })), [json]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const copy = () =>
    navigator.clipboard.writeText(json).then(
      () => toast('Скопировано'),
      () => {
        (document.getElementById('sh-ex') as HTMLTextAreaElement | null)?.select();
        toast('Выделено — скопируйте вручную');
      },
    );
  return (
    <Sheet title="Экспорт" onClose={onClose} okText="">
      <Muted as="p" className={s.intro}>Скопируйте текст или скачайте файл, потом загрузите его через «Импорт» на другом устройстве.</Muted>
      <textarea id="sh-ex" className={s.ta} rows={6} readOnly value={json} aria-label="Данные бара в формате JSON" />
      <Row className={s.dl}>
        <Button size="sm" onClick={copy}>Скопировать</Button>
        <a className={buttonClass({ variant: 'ghost', size: 'sm' })} download={`moy-bar-${new Date().toLocaleDateString('sv')}.json`} href={url}>
          Скачать файл
        </a>
      </Row>
    </Sheet>
  );
}

/** Импорт: файл или вставленный текст; текущие данные заменяются. */
export function ImportSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const submit = () => {
    const d = parseBarState(text);
    if (!d) {
      toast('Не получилось прочитать файл');
      return false;
    }
    useBar.getState().replaceAll(d);
    toast('Данные загружены');
  };
  return (
    <Sheet title="Импорт" onClose={onClose} onSubmit={submit} okText="Загрузить">
      <Field label="Файл резервной копии" htmlFor="sh-fi">
        <input
          type="file"
          id="sh-fi"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void f.text().then(setText);
          }}
        />
      </Field>
      <Field label="или вставьте текст" htmlFor="sh-it">
        <textarea id="sh-it" className={s.ta} rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Hint>Текущие данные будут заменены.</Hint>
    </Sheet>
  );
}
