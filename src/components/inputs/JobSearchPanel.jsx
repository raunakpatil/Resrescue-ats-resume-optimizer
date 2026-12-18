import { useId, useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import { Search, Globe, Zap, Loader2, ExternalLink, CheckCircle2 } from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { MIN_JD_LENGTH } from "../../utils/constants";
import { GlassCard } from "../ui/glass/GlassCard";
import { UploadResumeButton } from "./UploadResumeButton";

const SITES = ["linkedin", "indeed", "glassdoor", "zip_recruiter"];
const fieldClass =
  "w-full pl-9 pr-3 py-3 rounded-xl bg-(--bg-primary) border border-(--glass-border) text-[14px] text-(--text-primary) outline-hidden focus:border-purple-500/50 focus-visible:ring-2 focus-visible:ring-purple-500/40 transition-all shadow-inner";
const pillClass = (on) =>
  clsx(
    "px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-purple-400",
    on
      ? "bg-purple-500/20 border-purple-500/50 text-purple-400"
      : "bg-(--bg-primary) border-(--glass-border) text-(--text-secondary) hover:text-(--text-primary)"
  );

/** Job search through the bundled JobSpy scraper (desktop app), with a compact resume box beside the results. */
export function JobSearchPanel({ onJobChosen }) {
  const id = useId();
  const { setJD, setJobUrl, setResume } = useAppStore.getState();
  const currentJD = useAppStore((s) => s.jobDescription);
  const currentResume = useAppStore((s) => s.resumeText);
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [searching, setSearching] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [isRemote, setIsRemote] = useState(false);
  const [easyApply, setEasyApply] = useState(false);
  const [jobType, setJobType] = useState("any");
  const [hoursOld, setHoursOld] = useState("any");
  const [sites, setSites] = useState({ linkedin: true, indeed: true, glassdoor: false, zip_recruiter: false });

  const search = async (e) => {
    e?.preventDefault();
    if (!role) return;
    if (!window.electronAPI?.scrapeJobs) {
      toast.error("Job search runs in the desktop app.");
      return;
    }
    setSearching(true);
    try {
      toast.info("Searching job boards…", { id: "scraping" });
      const selected = SITES.filter((site) => sites[site]);
      const found = await window.electronAPI.scrapeJobs({
        role,
        location,
        is_remote: isRemote,
        easy_apply: easyApply,
        job_type: jobType === "any" ? "" : jobType,
        hours_old: hoursOld === "any" ? "" : hoursOld,
        sites: selected.length > 0 ? selected : ["linkedin", "indeed"],
      });
      setJobs(found);
      if (found.length === 0) toast.error("No jobs found with these filters.", { id: "scraping" });
      else toast.success(`Found ${found.length} jobs`, { id: "scraping" });
    } catch (err) {
      toast.error(err?.message || "The job search failed", { id: "scraping" });
    } finally {
      setSearching(false);
    }
  };

  const choose = (job) => {
    if (job.url) setJobUrl(job.url);
    setJD(job.description || "");
    if (!job.description || job.description.trim().length < MIN_JD_LENGTH) {
      toast.warning("This board hid the job description. Open the job, copy its description and paste it in.", { duration: 6000 });
      if (job.url) window.open(job.url, "_blank", "noopener,noreferrer");
    } else {
      toast.success("Job selected. Don't forget your resume.");
    }
    onJobChosen?.();
  };

  return (
    <div className="flex flex-col flex-1 w-full gap-6 mb-8">
      <GlassCard className="p-6 relative overflow-visible border-purple-500/20 bg-linear-to-b from-purple-500/5 to-transparent" hoverEffect={false}>
        <form onSubmit={search} className="flex flex-col gap-4" role="search" aria-label="Job search">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <label htmlFor={`${id}-role`} className="sr-only">
                Role
              </label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-(--text-secondary)" aria-hidden="true" />
              <input id={`${id}-role`} type="text" placeholder="Role (e.g. Data Scientist, Frontend)" value={role} onChange={(e) => setRole(e.target.value)} className={fieldClass} />
            </div>
            <div className="relative w-1/3">
              <label htmlFor={`${id}-location`} className="sr-only">
                Location
              </label>
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-(--text-secondary)" aria-hidden="true" />
              <input id={`${id}-location`} type="text" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} className={fieldClass} />
            </div>
            <button
              type="submit"
              disabled={searching || !role}
              className="px-8 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(147,51,234,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400"
            >
              {searching ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
              Search
            </button>
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <button type="button" aria-pressed={isRemote} onClick={() => setIsRemote((v) => !v)} className={pillClass(isRemote)}>
              <Globe className="w-3.5 h-3.5" aria-hidden="true" /> Remote Only
            </button>
            <button type="button" aria-pressed={easyApply} onClick={() => setEasyApply((v) => !v)} className={pillClass(easyApply)}>
              <Zap className="w-3.5 h-3.5" aria-hidden="true" /> Easy Apply
            </button>
            <div className="w-px h-6 bg-(--glass-border) mx-1" />
            <label htmlFor={`${id}-age`} className="sr-only">
              Posted within
            </label>
            <select id={`${id}-age`} value={hoursOld} onChange={(e) => setHoursOld(e.target.value)} className="px-3 py-1.5 rounded-full text-[12px] font-medium border bg-(--bg-primary) border-(--glass-border) text-(--text-primary) focus-visible:outline-2 focus-visible:outline-purple-400">
              <option value="any">Any Time</option>
              <option value="24">Past 24 Hours</option>
              <option value="72">Past 3 Days</option>
              <option value="168">Past 1 Week</option>
            </select>
            <label htmlFor={`${id}-type`} className="sr-only">
              Job type
            </label>
            <select id={`${id}-type`} value={jobType} onChange={(e) => setJobType(e.target.value)} className="px-3 py-1.5 rounded-full text-[12px] font-medium border bg-(--bg-primary) border-(--glass-border) text-(--text-primary) focus-visible:outline-2 focus-visible:outline-purple-400">
              <option value="any">Any Job Type</option>
              <option value="fulltime">Full-Time</option>
              <option value="parttime">Part-Time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
            </select>
            <div className="w-px h-6 bg-(--glass-border) mx-1" />
            <fieldset className="flex items-center gap-2 text-[12px]">
              <legend className="sr-only">Job boards</legend>
              <span className="text-(--text-secondary) font-medium" aria-hidden="true">
                Boards:
              </span>
              {SITES.map((site) => (
                <label key={site} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={sites[site]} onChange={() => setSites((prev) => ({ ...prev, [site]: !prev[site] }))} className="accent-purple-500" />
                  <span className="text-(--text-primary) capitalize">{site.replace("_", " ")}</span>
                </label>
              ))}
            </fieldset>
          </div>
        </form>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 h-[400px]">
        <section className="lg:col-span-2 flex flex-col bg-(--bg-primary) rounded-2xl border border-(--glass-border) overflow-hidden" aria-labelledby={`${id}-results`}>
          <div className="p-4 border-b border-(--glass-border) bg-(--bg-secondary) flex justify-between items-center">
            <h3 id={`${id}-results`} className="font-bold text-[14px] text-(--text-primary)">
              Search Results
            </h3>
            <span className="text-[12px] text-(--text-secondary)" role="status">
              {jobs.length} jobs found
            </span>
          </div>
          <ul className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
            {jobs.length === 0 && !searching && (
              <li className="flex flex-col items-center justify-center h-full text-(--text-secondary)">
                <Search className="w-10 h-10 mb-3 opacity-20" aria-hidden="true" />
                <p className="text-[14px]">Run a search to see jobs here</p>
              </li>
            )}
            {jobs.map((job, idx) => {
              const selected = currentJD && currentJD === job.description;
              return (
                <li key={idx} className="relative group">
                  <button
                    type="button"
                    onClick={() => choose(job)}
                    aria-pressed={Boolean(selected)}
                    className={clsx(
                      "w-full text-left p-4 rounded-xl border-2 transition-all focus-visible:outline-2 focus-visible:outline-purple-400",
                      selected ? "bg-purple-500/10 border-purple-500 shadow-md" : "bg-(--bg-secondary) border-(--glass-border) hover:border-purple-500/30"
                    )}
                  >
                    <span className="flex items-center gap-2 mb-1 pr-10">
                      <span className="text-[15px] font-bold text-(--text-primary)">{job.title}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-purple-500" aria-label="Selected" />}
                    </span>
                    <span className="block text-[13px] text-(--text-secondary) mb-2">
                      {job.company} • {job.location}
                    </span>
                    <span className="block text-[11px] text-(--text-secondary) line-clamp-2 opacity-80">{job.description}</span>
                  </button>
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute top-4 right-4 p-2 rounded-lg bg-(--bg-primary) border border-(--glass-border) text-(--text-secondary) hover:text-purple-400 hover:border-purple-500/50 transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Open ${job.title} at ${job.company} on the job board`}
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col bg-(--bg-primary) rounded-2xl border border-(--glass-border) overflow-hidden" aria-labelledby={`${id}-resume-title`}>
          <div className="p-4 border-b border-(--glass-border) bg-(--bg-secondary) flex items-center justify-between gap-2">
            <h3 id={`${id}-resume-title`} className="font-bold text-[14px] text-(--text-primary)">
              <label htmlFor={`${id}-resume`}>Your Resume</label>
            </h3>
            <UploadResumeButton onText={setResume} variant="solid" />
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <textarea
              id={`${id}-resume`}
              value={currentResume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume as plain text here…"
              className="textarea-field flex-1 h-full text-[12px]"
              spellCheck={false}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
