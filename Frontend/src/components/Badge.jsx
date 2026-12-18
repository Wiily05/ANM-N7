export function Badge({ variant = 'info', icon, children, className = '' }) {
  const styles = {
    success: 'bg-success-container text-on-success-container',
    warning: 'bg-warning-container text-on-warning-container',
    info: 'bg-info-container text-on-info-container',
    error: 'bg-light-error-container text-light-on-error-container',
    neutral: 'bg-light-surface-container text-light-on-surface-variant',
  };

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
        styles[variant] || styles.info
      } ${className}`}
    >
      {icon && (
        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
