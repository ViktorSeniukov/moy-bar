import { cleanWineInfo, parsePairing, stripTempUnit } from '../../domain/wine';
import type { Score, WineInfo, WineSweetness } from '../../domain/types';

/** Черновик характеристик вина для формы: текстовые поля — строками. */
export interface WineDraft {
  srce: boolean;
  producer: string;
  year: string;
  country: string;
  region: string;
  grape: string;
  sweet: WineSweetness | '';
  shade: string;
  clarity: string;
  body?: Score;
  acid?: Score;
  tannin?: Score;
  aroma: string;
  taste: string;
  temp: string;
  abv: string;
  pair: string;
  desc: string;
  rating?: Score;
  notes: string;
}

export function wineToDraft(w?: WineInfo): WineDraft {
  return {
    srce: !!w?.srce,
    producer: w?.producer ?? '',
    year: w?.year ? String(w.year) : '',
    country: w?.country ?? '',
    region: w?.region ?? '',
    grape: w?.grape ?? '',
    sweet: w?.sweet ?? '',
    shade: w?.shade ?? '',
    clarity: w?.clarity ?? '',
    body: w?.body,
    acid: w?.acid,
    tannin: w?.tannin,
    aroma: w?.aroma ?? '',
    taste: w?.taste ?? '',
    temp: stripTempUnit(w?.temp ?? ''),
    abv: w?.abv ? String(w.abv) : '',
    pair: (w?.pair ?? []).join('\n'),
    desc: w?.desc ?? '',
    rating: w?.rating,
    notes: w?.notes ?? '',
  };
}

/** Черновик → хранимый вид (через cleanWineInfo); пусто → undefined. */
export function draftToWine(d: WineDraft): WineInfo | undefined {
  return cleanWineInfo({ ...d, srce: d.srce || undefined, sweet: d.sweet || undefined, pair: parsePairing(d.pair) });
}
