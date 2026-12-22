import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { LOGO_SRC } from '../data/clinicData';

interface LoginModalProps {
  onLogin: (userInput: string, passwordInput: string) => boolean;
}

export function LoginModal({ onLogin }: LoginModalProps) {
  const [userInput, setUserInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = onLogin(userInput.trim(), passwordInput.trim());
    if (!ok) {
      setError('User atau sandi salah.');
    } else {
      setError('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(14, 10, 22, 0.78)' }}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 sm:p-7 shadow-2xl border"
        style={{
          backgroundColor: 'var(--ks-card)',
          borderColor: 'var(--ks-line)',
          color: 'var(--ks-ink)',
        }}
      >
        <div className="flex flex-col items-center text-center mb-5">
          <div className="h-18 w-18 rounded-xl bg-white p-1.5 border border-[var(--ks-line)] shadow-sm mb-3 flex items-center justify-center overflow-hidden">
            <img
              src={LOGO_SRC}
              alt="Logo Klinik Sidogiri"
              className="h-full w-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <h2
            className="font-display font-semibold text-[1.65rem] leading-tight tracking-[0.02em]"
            style={{ color: 'var(--ks-accent)' }}
          >
            Masuk Absensi
          </h2>
          <p className="mt-1 text-xs" style={{ color: 'var(--ks-mut)' }}>
            Klinik Pratama Sidogiri · Kraton, Pasuruan
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="login-user"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ks-mut)' }}
            >
              User
            </label>
            <div className="relative">
              <User
                className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ks-mut)' }}
              />
              <input
                id="login-user"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                placeholder="Nomor user"
                value={userInput}
                onChange={(e) => {
                  setUserInput(e.target.value);
                  if (error) setError('');
                }}
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/40 transition-colors"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-pass"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ks-mut)' }}
            >
              Sandi
            </label>
            <div className="relative">
              <Lock
                className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ks-mut)' }}
              />
              <input
                id="login-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Sandi"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (error) setError('');
                }}
                className="w-full min-h-[44px] pl-10 pr-11 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/40 transition-colors"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                className="h-10 w-10 flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 cursor-pointer"
                style={{ color: 'var(--ks-mut)' }}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div
            className="min-h-[20px] text-xs font-medium text-center"
            style={{ color: 'var(--ks-err)' }}
            role="alert"
          >
            {error}
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-95 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ks-gold)]"
            style={{ backgroundColor: 'var(--ks-accent)' }}
          >
            Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
