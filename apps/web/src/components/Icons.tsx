/** Minimal inline icons (no icon library). */
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const HomeIcon = () => (
  <svg {...base} aria-hidden><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
);
export const CameraIcon = () => (
  <svg {...base} aria-hidden><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13.5" r="3.5" /></svg>
);
export const CalendarIcon = () => (
  <svg {...base} aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
);
export const BagIcon = () => (
  <svg {...base} aria-hidden><path d="M5 8h14l-1 13H6z" /><path d="M9 8a3 3 0 0 1 6 0" /></svg>
);
export const ChatIcon = () => (
  <svg {...base} aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
);
export const HeartIcon = () => (
  <svg {...base} aria-hidden><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /><path d="M7 12h2l1.5-2 2 4 1.5-2h3" /></svg>
);
export const UserIcon = () => (
  <svg {...base} aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
);
export const ImageIcon = () => (
  <svg {...base} aria-hidden><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>
);
export const PencilIcon = () => (
  <svg {...base} aria-hidden><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>
);
export const PlugIcon = () => (
  <svg {...base} aria-hidden><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" /></svg>
);
export const TrophyIcon = () => (
  <svg {...base} aria-hidden><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z" /></svg>
);
export const FamilyIcon = () => (
  <svg {...base} aria-hidden><circle cx="8" cy="7" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M2 20a6 6 0 0 1 12 0M13.5 20a4.5 4.5 0 0 1 8.5-2" /></svg>
);
export const UsersIcon = () => (
  <svg {...base} aria-hidden><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></svg>
);
export const MicIcon = () => (
  <svg {...base} aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
);
export const SearchIcon = () => (
  <svg {...base} aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
);
