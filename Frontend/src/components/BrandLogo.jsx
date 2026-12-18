// Logo thương hiệu ANM Mail theo bảng nhận diện (#0B192C, #1D4ED8, #F8FAFC)
export function BrandLogo({ size = 'md', showSubtitle = false, darkSurface = false }) {
  const iconSize = size === 'lg' ? 40 : 32;
  const textClass = size === 'lg' ? 'text-headline-md font-bold' : 'text-headline-md font-bold';

  return (
    <div className="inline-flex items-center gap-gutter-sm select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer Shield */}
        <path
          d="M32 4L8 14V31C8 46.5 18.2 58.6 32 62C45.8 58.6 56 46.5 56 31V14L32 4Z"
          fill={darkSurface ? '#1E3A5F' : '#0B192C'}
          stroke={darkSurface ? '#60A5FA' : '#0B192C'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Inner Shield Background */}
        <path
          d="M32 8.5L12.5 16.6V30.8C12.5 43.8 20.9 54 32 57.2C43.1 54 51.5 43.8 51.5 30.8V16.6L32 8.5Z"
          fill="#F8FAFC"
        />
        {/* Blue Envelope Side/Top Flaps */}
        <path
          d="M12.5 21L32 34L51.5 21V30.8C51.5 34.5 50.6 38 49.1 41.2L37.5 31.5L32 35.5L26.5 31.5L14.9 41.2C13.4 38 12.5 34.5 12.5 30.8V21Z"
          fill={darkSurface ? '#38BDF8' : '#1D4ED8'}
        />
        {/* Top White Envelope Triangle */}
        <path d="M14 17.5L32 30.5L50 17.5L32 10L14 17.5Z" fill="#E9EEF6" />
        {/* Bottom White Triangle with Keyhole */}
        <path
          d="M16.5 43.5L32 32.5L47.5 43.5C43.6 50.2 38.2 54.8 32 56.8C25.8 54.8 20.4 50.2 16.5 43.5Z"
          fill="#F8FAFC"
        />
        {/* Keyhole */}
        <circle cx="32" cy="42.5" r="2.6" fill="#0B192C" />
        <path d="M30.6 44.2H33.4L34.2 49.5H29.8L30.6 44.2Z" fill="#0B192C" />
      </svg>

      <div className="flex flex-col leading-none">
        <span className={`font-headline tracking-tight ${textClass}`}>
          <span className={darkSurface ? 'text-white' : 'text-[#0B192C] dark:text-white'}>ANM </span>
          <span className={darkSurface ? 'text-[#38BDF8]' : 'text-[#1D4ED8] dark:text-[#60A5FA]'}>Mail</span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] tracking-[0.2em] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 font-label">
            SECURE EMAIL
          </span>
        )}
      </div>
    </div>
  );
}
