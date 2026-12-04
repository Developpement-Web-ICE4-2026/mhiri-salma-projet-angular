import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {

  email = '';
  password = '';

  constructor(private router: Router) {}

  login(): void {
    if (!this.email || !this.password) {
      alert('Please enter your email and password.');
      return;
    }

    // Temporary frontend navigation.
    this.router.navigate(['/dashboard']);
  }
}