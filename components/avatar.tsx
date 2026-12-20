// Avatar con iniciales y un color estable derivado del nombre (estilo chat).

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #7C3AED, #DB2777)",
  "linear-gradient(135deg, #2563EB, #7C3AED)",
  "linear-gradient(135deg, #0E7490, #2563EB)",
  "linear-gradient(135deg, #047857, #0E7490)",
  "linear-gradient(135deg, #C2410C, #BE123C)",
  "linear-gradient(135deg, #A16207, #C2410C)",
  "linear-gradient(135deg, #BE185D, #7C3AED)",
];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getInitials(label: string): string {
  const parts = label.replace(/@.*/, "").trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

interface AvatarProps {
  label: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
};

export default function Avatar({ label, size = "md", className = "" }: AvatarProps) {
  const background = AVATAR_GRADIENTS[hashString(label) % AVATAR_GRADIENTS.length];
  return (
    <span
      aria-hidden="true"
      style={{ backgroundImage: background }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white shadow-card ${SIZES[size]} ${className}`}
    >
      {getInitials(label)}
    </span>
  );
}
