import clsx from "clsx";
import { Sparkles, KanbanSquare, UserRound } from "lucide-react";
import { StepIndicator } from "./StepIndicator";
import { useAppStore } from "../../store/appStore";
import { useApplicationsStore } from "../../store/applicationsStore";
import wideLogoUrl from "../../assets/wide-logo.png";

function NavButton({ active, disabled, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        active
          ? "bg-(--accent-primary)/20 border-(--accent-primary)/50 text-(--text-primary)"
          : "bg-white/5 border-white/10 text-(--text-secondary) hover:text-(--text-primary) hover:bg-white/10"
      )}
    >
      {children}
    </button>
  );
}

export function Header() {
  const currentStep = useAppStore((s) => s.currentStep);
  const screen = useAppStore((s) => s.screen);
  const setScreen = useAppStore((s) => s.setScreen);
  const count = useApplicationsStore((s) => s.items.length);

  if (currentStep === 1 && screen === "wizard") return null;

  // Leaving the processing screen would cancel the run, so the other screens wait until it's done.
  const busy = screen === "wizard" && currentStep === 4;
  const busyTitle = busy ? "Available when the optimization finishes" : undefined;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-white/5 backdrop-blur-2xl shadow-lg">
      <div className="max-w-[1600px] 2xl:max-w-[2000px] mx-auto px-4 xl:px-8 2xl:px-16 pt-6 pb-3 desktop:pt-3">
        <div className="flex flex-col md:flex-row items-center gap-3 md:gap-8">
          <div className="flex items-center gap-2.5 shrink-0 z-50 relative">
            <div className="h-10 flex items-center justify-center">
              <img
                src={wideLogoUrl}
                alt="ResRescue"
                className="h-full w-auto object-contain scale-[2] sm:scale-[2.2] origin-left drop-shadow-[0_15px_15px_rgba(0,0,0,0.6)]"
              />
            </div>
          </div>

          <div className="flex-1 flex justify-center">{screen === "wizard" && currentStep > 1 && <StepIndicator />}</div>

          <nav aria-label="Main" className="flex items-center gap-2 shrink-0">
            <NavButton active={screen === "wizard"} onClick={() => setScreen("wizard")}>
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Optimize
            </NavButton>
            <NavButton active={screen === "applications"} disabled={busy} title={busyTitle} onClick={() => setScreen("applications")}>
              <KanbanSquare className="w-3.5 h-3.5" aria-hidden="true" /> Applications
              {count > 0 && (
                <span className="rounded-full bg-(--accent-primary) px-1.5 text-[10px] text-white" aria-label={`${count} saved`}>
                  {count}
                </span>
              )}
            </NavButton>
            <NavButton active={screen === "profile"} disabled={busy} title={busyTitle} onClick={() => setScreen("profile")}>
              <UserRound className="w-3.5 h-3.5" aria-hidden="true" /> Profile
            </NavButton>
          </nav>
        </div>
      </div>
    </header>
  );
}
