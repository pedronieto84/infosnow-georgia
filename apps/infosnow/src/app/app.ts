import { Component } from '@angular/core';
import { InfoSnowShellComponent } from './layout/infosnow-shell.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [InfoSnowShellComponent],
  templateUrl: './app.html',
})
export class App {
  title = 'InfoSnow Georgia';
}
