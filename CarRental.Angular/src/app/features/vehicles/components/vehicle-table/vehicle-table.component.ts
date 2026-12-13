import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';
import { Car } from '../../../../core/models/car';
import { AppIconComponent } from '../../../../shared/components/icon/app-icon.component';
import { StatusPillComponent } from '../../../../shared/components/status-pill/status-pill.component';
import { PlnPipe } from '../../../../shared/pipes/pln.pipe';

@Component({
  selector: 'app-vehicle-table',
  imports: [
    MatTableModule,
    MatButtonModule,
    MatTooltipModule,
    TranslocoDirective,
    AppIconComponent,
    StatusPillComponent,
    PlnPipe,
  ],
  templateUrl: './vehicle-table.component.html',
  styleUrl: './vehicle-table.component.scss',
})
export class VehicleTableComponent implements OnDestroy {
  readonly cars = input.required<Car[]>();
  readonly locale = input.required<string>();
  readonly actionsDisabled = input(false);

  readonly details = output<Car>();
  readonly edit = output<Car>();
  readonly delete = output<Car>();
  /** True only while the table actually overflows its container. */
  readonly overflowChange = output<boolean>();

  readonly columns = ['id', 'brand', 'model', 'dailyPrice', 'status', 'actions'];

  private readonly scroll = viewChild.required<ElementRef<HTMLElement>>('scroll');
  private readonly overflowing = signal(false);
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    const host = inject(ElementRef<HTMLElement>);

    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(host.nativeElement);
    });

    afterRenderEffect(() => {
      this.cars();
      this.measure();
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private measure(): void {
    const element = this.scroll().nativeElement;
    const overflowing = element.scrollWidth > element.clientWidth + 1;
    if (overflowing !== this.overflowing()) {
      this.overflowing.set(overflowing);
      this.overflowChange.emit(overflowing);
    }
  }
}
