import { Pipe, PipeTransform } from '@angular/core';
import { formatPln } from '../../core/formatting/format';

@Pipe({ name: 'pln' })
export class PlnPipe implements PipeTransform {
  transform(value: number | null | undefined, locale: string): string {
    return value === null || value === undefined ? '' : formatPln(value, locale);
  }
}
