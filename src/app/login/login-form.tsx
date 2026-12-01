"use client";

import { useState } from "react";
import { signInAction } from "./actions";

export function LoginForm({ disabled = false }: { disabled?: boolean }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={signInAction} className="auth-form" noValidate>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        required
        maxLength={254}
        placeholder="nama@domain.com"
      />
      <label htmlFor="password">Kata sandi</label>
      <div className="auth-password-field">
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          maxLength={256}
          placeholder="Kata sandi akun"
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((value) => !value)}
        >
          {showPassword ? "Sembunyikan" : "Tampilkan"}
        </button>
      </div>
      <button type="submit" disabled={disabled}>Masuk ke dashboard</button>
    </form>
  );
}
