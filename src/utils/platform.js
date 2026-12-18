/** Where the app is running: the Windows desktop app (Electron, with its preload API) or a web browser. */
export const isDesktopApp = () => typeof window !== "undefined" && Boolean(window.electronAPI);

/** Job board search runs the bundled JobSpy scraper, which only the desktop app has. */
export const canSearchJobs = () => typeof window !== "undefined" && Boolean(window.electronAPI?.scrapeJobs);
