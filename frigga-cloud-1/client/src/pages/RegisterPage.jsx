import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { registerSchema } from '../lib/validators';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  async function onSubmit(values) {
    setFormError(null);
    try {
      await registerUser(values);
      toast.success('Account created');
      navigate('/rooms', { replace: true });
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
            Book meeting space with clarity.
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Create an account to view open rooms, inspect daily timelines, and reserve conflict-free slots.
          </p>
        </div>

        <p className="font-mono text-xs text-ink-muted tabular-nums">
          Instant confirmation · No double bookings
        </p>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <h2 className="text-3xl font-medium text-ink">Create account</h2>
            <p className="text-sm text-ink-muted">
              Register with your work email to get started.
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
              label="Full name"
              autoComplete="name"
              placeholder="Avery Patel"
              error={errors.name?.message}
              {...register('name')}
            />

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
              autoComplete="new-password"
              placeholder="At least 8 characters"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" loading={isSubmitting} className="w-full mt-2">
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>

          <p className="text-sm text-ink-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
