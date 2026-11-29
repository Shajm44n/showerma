/**
 * FitEat's icon set: one consistent line style (24px grid, 1.8 stroke, round caps), no icon
 * library. Every icon takes an optional size and className and is hidden from screen readers
 * (labels belong on the button or link around it).
 */
import type { MealSlot } from "@fiteat/core";
import type { ReactNode } from "react";

type IconProps = { size?: number; className?: string; strokeWidth?: number };

function icon(paths: ReactNode, fill = false) {
  function Icon({ size = 24, className, strokeWidth = 1.8 }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={fill ? "currentColor" : "none"}
        stroke={fill ? "none" : "currentColor"}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
      >
        {paths}
      </svg>
    );
  }
  return Icon;
}

// Navigation
export const HomeIcon = icon(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />);
export const CalendarIcon = icon(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>);
export const CameraIcon = icon(<><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13.5" r="3.5" /></>);
export const TrophyIcon = icon(<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z" />);
export const ChatIcon = icon(<path d="M4 5h16v11H9l-5 4z" />);
export const BagIcon = icon(<><path d="M5 8h14l-1 13H6z" /><path d="M9 8a3 3 0 0 1 6 0" /></>);
export const HeartIcon = icon(<><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /><path d="M7 12h2l1.5-2 2 4 1.5-2h3" /></>);
export const UserIcon = icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>);
export const FamilyIcon = icon(<><circle cx="8" cy="7" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M2 20a6 6 0 0 1 12 0M13.5 20a4.5 4.5 0 0 1 8.5-2" /></>);
export const UsersIcon = icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>);
export const PlugIcon = icon(<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />);

// Actions
export const ImageIcon = icon(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>);
export const PencilIcon = icon(<path d="M4 20h4L19 9l-4-4L4 16z" />);
export const MicIcon = icon(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>);
export const SearchIcon = icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const TrashIcon = icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />);
export const ChevronRightIcon = icon(<path d="m9 5 7 7-7 7" />);
export const ChevronLeftIcon = icon(<path d="m15 5-7 7 7 7" />);
export const ShareIcon = icon(<><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" /></>);
export const RefreshIcon = icon(<path d="M20 11a8 8 0 0 0-14.9-3.5M4 4v4h4M4 13a8 8 0 0 0 14.9 3.5M20 20v-4h-4" />);
export const VolumeIcon = icon(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>);
export const VolumeOffIcon = icon(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="m17 9 5 5M22 9l-5 5" /></>);
export const SparklesIcon = icon(<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8zM5 15l.6 1.4L7 17l-1.4.6L5 19l-.6-1.4L3 17l1.4-.6z" />);
export const EyeIcon = icon(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const LogoutIcon = icon(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5M5 12h11" /></>);
export const LockIcon = icon(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const BellIcon = icon(<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />);
export const InfoIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>);
export const AlertIcon = icon(<><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17v.5" /></>);
export const LightbulbIcon = icon(<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />);
export const ClockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const TimerIcon = icon(<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></>);
export const WifiOffIcon = icon(<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.4-1.8M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11-3.7M12 20h.01" />);

// Health, goals, money
export const FlameIcon = icon(<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6.5-4.5-9.5-.7 2.4-2 3.8-3.5 4.5.2-2.2-.6-4.6-2.5-7C8 7 5 9.5 5 15a7 7 0 0 0 7 7z" />);
export const StarIcon = icon(<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />);
export const AwardIcon = icon(<><circle cx="12" cy="9" r="6" /><path d="m8.5 14.2-1.5 7.3 5-2.5 5 2.5-1.5-7.3" /></>);
export const TargetIcon = icon(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>);
export const ScaleIcon = icon(<><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M8 9a4 4 0 0 1 8 0zM12 9l1.5-2" /></>);
export const DumbbellIcon = icon(<path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12" />);
export const WalletIcon = icon(<><path d="M4 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3" /><circle cx="16.5" cy="13.5" r="1.2" /></>);
export const StethoscopeIcon = icon(<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2M20 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />);
export const PillIcon = icon(<><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" /><path d="m9.5 9.5 5 5" /></>);
export const DropletIcon = icon(<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />);
export const GiftIcon = icon(<><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3 8 4s0 4 4 4c4 0 6.5-3 4-4s-4 4-4 4" /></>);
export const SproutIcon = icon(<path d="M12 21v-9M12 12c0-4 2.5-7 7-7 0 4.5-3 7-7 7zM12 14c0-3-2-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z" />);
export const ThumbsUpIcon = icon(<path d="M7 10v11H4V10zM7 10l4-7c1.5 0 2.5 1 2.5 2.5V9h5.5a2 2 0 0 1 2 2.3l-1.3 7.5A2.5 2.5 0 0 1 17.2 21H7" />);

// Food and cooking
export const UtensilsIcon = icon(<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-4 4.5-4 8h4" />);
export const ChefHatIcon = icon(<path d="M7 17h10v4H7zM7 17v-4.5A4 4 0 0 1 6 5a4.5 4.5 0 0 1 6-1.5A4.5 4.5 0 0 1 18 5a4 4 0 0 1-1 7.5V17" />);
export const CartIcon = icon(<><path d="M3 4h2l2.4 11h10.4L20 7H6.2" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></>);
export const StoreIcon = icon(<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5" />);
export const ScooterIcon = icon(<><circle cx="6" cy="17" r="2.5" /><circle cx="18" cy="17" r="2.5" /><path d="M8.5 17H14l2-7h-3M16 10l2 7M5 13h6" /><path d="M3 9h6v4H3z" /></>);
export const LeafIcon = icon(<path d="M5 19c0-8 5-14 15-15 0 10-6 15-14 15zM5 19l8-8" />);
export const FishIcon = icon(<><path d="M3 12c3-4.5 7-6 11-6 3.5 0 6 3 7 6-1 3-3.5 6-7 6-4 0-8-1.5-11-6zM3 12l-1-3.5M3 12l-1 3.5" /><circle cx="16.5" cy="10.5" r=".8" /></>);
export const WheatIcon = icon(<path d="M12 21V8M12 8c-2-1-3-3-3-5 2 0 3 2 3 5zm0 0c2-1 3-3 3-5-2 0-3 2-3 5zM12 13c-2.5-.5-4-2.5-4-4.5 2.5 0 4 2 4 4.5zm0 0c2.5-.5 4-2.5 4-4.5-2.5 0-4 2-4 4.5zM12 18c-2.5-.5-4-2.5-4-4.5 2.5 0 4 2 4 4.5zm0 0c2.5-.5 4-2.5 4-4.5-2.5 0-4 2-4 4.5z" />);
export const MilkIcon = icon(<path d="M8 3h8M9 3v3L7 9v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9l-2-3V3M7 13h10" />);
export const BeanIcon = icon(<path d="M16 3c3 0 5 2.5 5 6 0 6-6 12-12 12-3 0-6-2-6-5.5 0-4 4-4.5 6-6.5S11 3 16 3zM12 9c1.5 0 2.5-1 3-2" />);
export const AppleIcon = icon(<path d="M12 7c-2-2-7-1.5-7 4 0 5 3 9 5 9 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-9 0-5.5-5-6-7-4zM12 7c0-2 1-3.5 3-4" />);
export const CoconutIcon = icon(<><circle cx="12" cy="13" r="8" /><circle cx="9.5" cy="11" r=".8" /><circle cx="14.5" cy="11" r=".8" /><circle cx="12" cy="15" r=".8" /></>);
export const SaltIcon = icon(<path d="M8 9h8l1 12H7zM9 9V6a3 3 0 0 1 6 0v3M11 5.5h.01M13 5.5h.01M12 4h.01" />);

// Meal times
export const SunriseIcon = icon(<path d="M12 3v4M5.6 7.6l1.5 1.5M18.4 7.6l-1.5 1.5M3 15h2M19 15h2M7 15a5 5 0 0 1 10 0M2 19h20" />);
export const SunIcon = icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
export const CupIcon = icon(<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v2M12 3v2" />);
export const MoonIcon = icon(<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />);

const SLOT_ICON: Record<MealSlot, ReturnType<typeof icon>> = { breakfast: SunriseIcon, lunch: SunIcon, snack: CupIcon, dinner: MoonIcon, mid_morning: AppleIcon, late_night: StarIcon };
const SLOT_TONE: Record<MealSlot, string> = {
  breakfast: "bg-amber-50 text-amber-600",
  lunch: "bg-orange-50 text-orange-600",
  snack: "bg-rose-50 text-rose-500",
  dinner: "bg-indigo-50 text-indigo-600",
  mid_morning: "bg-lime-50 text-lime-700",
  late_night: "bg-slate-100 text-slate-600",
};

/** Meal-time icon in a soft tinted tile (used in lists and pickers). */
export function SlotIcon({ slot, size = 44, tile = true, className = "" }: { slot: MealSlot; size?: number; tile?: boolean; className?: string }) {
  const I = SLOT_ICON[slot] ?? SunIcon;
  if (!tile) return <I size={Math.round(size * 0.55)} className={className} />;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-2xl ${SLOT_TONE[slot] ?? "bg-stone-100 text-stone-600"} ${className}`} style={{ width: size, height: size }} aria-hidden>
      <I size={Math.round(size * 0.5)} />
    </span>
  );
}

/** Icon in a tinted circle/tile, for section headers and empty states. */
export function IconTile({ children, tone = "bg-brand-50 text-brand-700", size = 40, round = false }: { children: ReactNode; tone?: string; size?: number; round?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${round ? "rounded-full" : "rounded-xl"} ${tone}`} style={{ width: size, height: size }} aria-hidden>
      {children}
    </span>
  );
}

/** The FitEat mark (same artwork as the app icon). */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="fe-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#039855" />
          <stop offset="1" stopColor="#14b8a6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#fe-g)" />
      <path d="M14 34h36a18 18 0 0 1-36 0z" fill="#fff" />
      <path d="M33 30c0-9 6-15 15-16-1 9-6 15-15 16z" fill="#bbf7d0" />
      <path d="M30 30c-1-7-6-11-12-12 0 7 5 11 12 12z" fill="#fde68a" />
    </svg>
  );
}
