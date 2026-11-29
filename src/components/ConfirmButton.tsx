"use client";

export function ConfirmButton({ message, className, children, title, form }: {
  message: string;
  className?: string;
  title?: string;
  form?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      className={className}
      title={title}
      form={form}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
