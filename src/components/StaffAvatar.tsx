interface StaffAvatarProps {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textClass?: string;
}

export function getStaffInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function StaffAvatar({
  name,
  photoUrl,
  sizeClass = 'h-12 w-12',
  textClass = 'text-base',
}: StaffAvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={`Foto profil ${name}`}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover shrink-0 shadow-sm border`}
        style={{ borderColor: 'var(--ks-line)' }}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold ${textClass} shrink-0 shadow-sm`}
      style={{ backgroundColor: '#d9ecc0', color: '#1b3d28' }}
    >
      {getStaffInitials(name)}
    </div>
  );
}
