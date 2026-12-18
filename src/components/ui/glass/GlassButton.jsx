import { motion } from "framer-motion";

export function GlassButton({ children, variant = "primary", className = "", ...props }) {
  // Keyboard focus shows an outline (the glass shadow would hide a ring); a mouse click doesn't
  const baseClasses =
    "relative overflow-hidden rounded-xl font-medium flex items-center justify-center gap-2 transition-colors duration-200 outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary) disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-(--accent-primary) text-white shadow-[0_4px_15px_rgba(99,102,241,0.3)] hover:bg-(--accent-primary-hover) px-5 py-2.5 text-sm",
    secondary: "bg-(--glass-surface) border border-(--glass-border) text-(--text-primary) hover:bg-(--glass-surface-hover) shadow-[inset_0_1px_0_var(--glass-highlight),var(--glass-shadow)] px-5 py-2.5 text-sm",
    ghost: "bg-transparent text-(--text-secondary) hover:bg-(--glass-surface) hover:text-(--text-primary) px-4 py-2 text-sm"
  };

  return (
    <motion.button
      type="button"
      className={`${baseClasses} ${variants[variant]} ${className}`}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      {...props}
    >
      {/* Inner highlight for 3D effect */}
      {variant !== 'ghost' && (
        <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/20 pointer-events-none" aria-hidden="true" />
      )}
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </motion.button>
  );
}
