import { motion } from 'framer-motion';
import { LoaderCircle } from 'lucide-react';

export function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`glass-panel ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="font-display text-lg font-semibold text-white">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, icon: Icon, delay = 0 }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} className="glass-panel stat-card">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        {Icon && <Icon className="h-5 w-5 text-jarvis-cyan" />}
      </div>
      <div className="mt-4 font-display text-3xl font-semibold text-white">{value ?? '—'}</div>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </motion.div>
  );
}

export function Button({ children, variant = 'primary', loading, className = '', disabled, ...props }) {
  return (
    <button
      className={`btn-${variant} ${className}`}
      disabled={loading || disabled}
      {...props}
    >
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <label className="block text-sm text-slate-300">
      <span className="mb-2 block font-medium">{label}</span>
      <input className="form-input" {...props} />
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, children, ...props }) {
  return (
    <label className="block text-sm text-slate-300">
      <span className="mb-2 block font-medium">{label}</span>
      <select className="form-input" {...props}>{children}</select>
    </label>
  );
}

export function TextAreaField({ label, className = '', ...props }) {
  return (
    <label className="block text-sm text-slate-300">
      <span className="mb-2 block font-medium">{label}</span>
      <textarea className={`form-input min-h-24 ${className}`} {...props} />
    </label>
  );
}

export function ErrorMessage({ error }) {
  if (!error) return null;
  return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error.message || error}</div>;
}

export function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && <Icon className="mb-4 h-8 w-8 text-slate-600" />}
      <h3 className="font-medium text-slate-200">{title}</h3>
      {description && <p className="mt-2 max-w-sm text-sm text-slate-500">{description}</p>}
    </div>
  );
}
