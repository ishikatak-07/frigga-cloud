import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { loginSchema } from '../lib/validators';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState(null);

  const from = location.state?.from?.pathname || '/rooms';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values) {
    setFormError(null);
    try {
      await login(values);
      toast.success('Signed in');
      navigate(from, { replace: true });
    } catch (err) {
      const parsed = parseApiError(err);
      applyFieldErrors(parsed.fieldErrors, setError);
      setFormError(parsed.message);
    }
  }

  return (
    <div className="min-h-screen bg-canvas grid lg:grid-cols-12">
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-border bg-surface-muted p-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-white">
            <span className="font-display text-lg font-semibold leading-none">R</span>
          </div>
          <span className="font-display text-xl font-medium text-ink">Roomline</span>
        </div>

        <div className="space-y-4 max-w-sm">
          <h1 className="text-4xl font-medium leading-[1.15] text-ink">
            Shared rooms, scheduled without friction.
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Check live 30-minute availability across every floor, reserve a slot in seconds, and adjust plans when meetings move.
          </p>
        </div>

        <p className="font-mono text-xs text-ink-muted tabular-nums">
          UTC-synced slots · 30-min intervals
        </p>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 mb-6 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-white">
                <span className="font-display text-lg font-semibold leading-none">R</span>
              </div>
              <span className="font-display text-xl font-medium text-ink">Roomline</span>
            </div>
            <h2 className="text-3xl font-medium text-ink">Sign in</h2>
            <p className="text-sm text-ink-muted">
              Enter your workspace credentials to manage bookings.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-sm border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {formError}
              </div>
            )}

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" loading={isSubmitting} className="w-full mt-2">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="text-sm text-ink-muted">
            Need an account?{' '}
            <Link to="/register" className="font-medium text-accent hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
