import type { ComponentProps, ReactNode } from 'react';

/** Piezas de diseño compartidas por todas las pantallas. */

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-semibold text-slate-900">{children}</h1>;
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      {title && <h2 className="mb-3 text-lg font-medium text-slate-900">{title}</h2>}
      {children}
    </section>
  );
}

const BUTTON_STYLES = {
  primary: 'bg-blue-800 text-white hover:bg-blue-900',
  secondary: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof BUTTON_STYLES }) {
  return (
    <button
      type={type}
      className={`rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

// text-base en celular evita que iOS haga zoom al enfocar el campo.
const CONTROL =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-700 focus:outline-2 focus:outline-blue-700 sm:text-sm';

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export function Input({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <Labeled label={label}>
      <input className={CONTROL} {...props} />
    </Labeled>
  );
}

export function Select({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  return (
    <Labeled label={label}>
      <select className={CONTROL} {...props} />
    </Labeled>
  );
}

export function TextArea({ label, ...props }: ComponentProps<'textarea'> & { label: string }) {
  return (
    <Labeled label={label}>
      <textarea className={CONTROL} rows={4} {...props} />
    </Labeled>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}

export function SuccessMessage({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <p role="status" className="text-sm text-slate-500">
      Cargando…
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-sm text-slate-500">{children}</p>;
}

/** Tabla que en pantallas angostas se desplaza de lado en lugar de romper el diseño. */
export function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm [&_td]:border-t [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-2">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-2 py-2 font-medium text-slate-600">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
