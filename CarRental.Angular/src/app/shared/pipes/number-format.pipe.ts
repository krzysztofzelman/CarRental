import { Pipe, PipeTransform } from '@angular/core';
import { formatNumber } from '../../core/formatting/format';

@Pipe({ name: 'appNumber' })
export class NumberFormatPipe implements PipeTransform {
  transform(value: number | null | undefined, locale: string): string {
    return value === null || value === undefined ? '' : formatNumber(value, locale);
  }
}
