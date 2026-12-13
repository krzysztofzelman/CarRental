import { Component, effect, inject, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { filter, map } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';

const MOBILE_QUERY = '(max-width: 1024px)';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, MatSidenavModule, SidebarComponent, TopbarComponent],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent {
  private readonly breakpoint = inject(BreakpointObserver);
  private readonly router = inject(Router);

  private readonly initialMobile =
    typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches;

  readonly isMobile = toSignal(
    this.breakpoint.observe(MOBILE_QUERY).pipe(map((result) => result.matches)),
    { initialValue: this.initialMobile },
  );

  readonly sidenavOpen = signal(!this.initialMobile);
  readonly sectionTitleKey = signal('nav.dashboard');

  constructor() {
    effect(() => {
      this.sidenavOpen.set(!this.isMobile());
    });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.updateSectionTitle();
        if (this.isMobile()) {
          this.sidenavOpen.set(false);
        }
      });

    this.updateSectionTitle();
  }

  toggleSidenav(): void {
    this.sidenavOpen.update((open) => !open);
  }

  closeSidenav(): void {
    this.sidenavOpen.set(false);
  }

  onNavigate(): void {
    if (this.isMobile()) {
      this.closeSidenav();
    }
  }

  private updateSectionTitle(): void {
    let route = this.router.routerState.snapshot.root;
    let titleKey: string | undefined;

    while (route.firstChild !== null) {
      route = route.firstChild;
      const candidate = (route.data as Record<string, unknown>)['titleKey'];
      if (typeof candidate === 'string') {
        titleKey = candidate;
      }
    }

    this.sectionTitleKey.set(titleKey ?? 'nav.dashboard');
  }
}
