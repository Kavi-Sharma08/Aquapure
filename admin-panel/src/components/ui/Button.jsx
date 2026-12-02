const VARIANTS = {
  primary: 'bg-[#0F3D5E] hover:bg-[#0B2E47] text-white border border-transparent',
  secondary: 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-300',
  danger: 'bg-rose-600 hover:bg-rose-700 text-white border border-transparent',
  dangerOutline: 'bg-white hover:bg-rose-50 text-rose-700 border border-rose-200',
  ghost: 'bg-transparent hover:bg-gray-100 text-gray-600 border border-transparent',
};

const SIZES = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-10 px-4 text-sm',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
