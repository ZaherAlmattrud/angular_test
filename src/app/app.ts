import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouteTransitionLoader } from './services/route-transition-loader';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouteTransitionLoader],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  constructor() {
    inject(ThemeService);
  }
}
