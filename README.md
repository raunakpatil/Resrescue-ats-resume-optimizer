# 🚀 Raunak's ResRescue (ATS Resume Optimizer) v2.0.1

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Build Status](https://img.shields.io/github/actions/workflow/status/raunakpatil/Resrescue-ats-resume-optimizer/ci.yml)
![Version](https://img.shields.io/github/package-json/v/raunakpatil/Resrescue-ats-resume-optimizer)
![Node Version](https://img.shields.io/badge/node-22.12%2B-brightgreen.svg)

Welcome to **Raunak's ResRescue**, a free resume optimizer that tailors your resume to any job description so it gets past Applicant Tracking Systems (ATS) and in front of a recruiter. It uses your own Google Gemini API key, runs as a **Windows app** or **in your browser**, and is wrapped in a liquid-glass interface.

![Raunak's ResRescue UI](src/assets/wide-logo.png)

## ⚡ Try It

| | |
|---|---|
| 🌐 **Web version** | Open **[raunakpatil.com/resrescue](https://raunakpatil.com/resrescue/)**. Nothing to install. |
| 🪟 **Windows app** | Download `Raunaks-ResRescue-Setup-2.0.1.exe` from the **[latest release](https://github.com/raunakpatil/Resrescue-ats-resume-optimizer/releases/latest)**. Adds job board search and saves everything in your Documents folder. |

Both need a free Gemini API key from [Google AI Studio](https://aistudio.google.com).

## 🆕 What's New in v2.0

*   **✍️ Review & Edit**: every change the AI made sits next to what your resume said. Keep it, undo it, write your own, or restore a bullet the AI dropped. The ATS score and PDF preview update as you edit.
*   **🗂️ Applications Board**: each tailored resume becomes a card you move from Saved to Applied, Interview, Offer or Closed, with notes, search, downloads, and backup files.
*   **👤 Career Profile**: save your full work history once and start every application from it.
*   **🎨 All 5 Templates Work**: Modern, Executive, Tech and Creative join Classic, with real bold fonts, on **A4 or US Letter**, with your choice of date format.
*   **🎯 Honest, Exact ATS Score**: computed in code from exact JD keyword matches, before and after, and checked against the text read back out of the exported PDF and DOCX.
*   **⚡ Faster, Sturdier Pipeline**: agents run in parallel where they can, a run can be cancelled, and failed AI replies are retried or repaired.
*   **🌐 Web Version**: the same app in the browser at [raunakpatil.com/resrescue](https://raunakpatil.com/resrescue/).
*   **🔒 Safer Desktop App**: your API key is stored encrypted, the window is locked down with a Content Security Policy, and every request from the window is checked.
*   **🧰 Up to Date**: Electron 45, React 19, Vite 8, Tailwind CSS 4 and pdf.js 6.
*   **🩹 v2.0.1 Layout Fixes**: the line under your name in Classic no longer runs through it, and bullets and contact lines print cleanly in every template.

## 📸 Application Showcase

| Step 1: Secure API Key | Step 2: Upload Details |
| :---: | :---: |
| <img src="screenshots/step1.png" alt="Step 1 - API Key" width="100%"> | <img src="screenshots/step2.png" alt="Step 2 - Inputs" width="100%"> |

| Step 3: Choose Mode | Step 4: AI Processing |
| :---: | :---: |
| <img src="screenshots/step3.png" alt="Step 3 - Mode" width="100%"> | <img src="screenshots/step4.png" alt="Step 4 - Processing" width="100%"> |

### Step 5: Results & Instant Export
<img src="screenshots/step5.png" alt="Step 5 - Results" width="100%">

| Review & Edit | Applications Board |
| :---: | :---: |
| <img src="screenshots/review-edit.jpg" alt="Review and edit each change with a live score" width="100%"> | <img src="screenshots/applications.jpg" alt="Applications board" width="100%"> |

## ✨ Features

### Tailoring
*   **👑 God Mode**: aggressive ATS targeting. Puts the JD's exact keywords in a Core Competencies block, aligns your header title with the target job, and rewrites every bullet around the JD's language. Its keywords are locked: if a later agent drops one, it's put back.
*   **🛠️ Pro Mode**: a lighter touch that adds missing keywords where they fit naturally.
*   **🔄 Structural Rewrites**: bullets are rebuilt from your real action, tool and outcome, without inventing experience. Project details and metrics are preserved.
*   **📊 Exact-Match ATS Score**: the share of the JD's keywords (weighted critical, important and bonus) found word for word in what the PDF shows. "Java" doesn't count for "JavaScript". The same check runs on your original resume, so the before and after scores compare like for like.

### Reviewing & Editing
*   **✍️ Review & Edit**: each rewritten bullet is matched to the bullet it came from, so you can compare and choose. Edit the header title, summary, job titles, project descriptions and skills. The score card tells you which JD keywords an edit removes.
*   **🔍 Keyword Report**: every JD keyword, its tier, and the sections where it appears.
*   **✅ Export Check**: generates the PDF and DOCX, reads their text back the way an ATS would, and confirms every keyword is still readable.

### Exporting
*   **🎨 5 Templates**: Classic, Modern, Executive, Tech and Creative. Each prints every field the ATS score counts.
*   **📄 PDF, DOCX and Plain Text**, on **A4 or US Letter** (picked from your region, changeable), with dates written as Jan 2024, January 2024, 01/2024 or 2024-01.
*   **✉️ Cover Letter & Recruiter Message**: a tailored cover letter (editable, downloadable as PDF) and a cold email for the hiring manager.
*   **💡 Project Suggestions & 🎯 Interview Prep**: side projects that close your skill gaps, and likely interview questions for the role.

### Job Hunting
*   **🗂️ Applications Board**: Saved, Applied, Interview, Offer and Closed columns. Move cards by drag or menu, add notes, search, reopen a resume with your edits, and download it again any time.
*   **👤 Career Profile**: your full history saved once; its parsed version is reused, so each run skips a step.
*   **💾 Backup & Restore**: download all applications and your profile as one file, and restore them on another computer or browser.
*   **🕵️‍♂️ JobSpy Search** *(Windows app)*: find jobs on LinkedIn, Indeed, Glassdoor and ZipRecruiter, with remote, easy-apply, job type and date filters, then tailor to one in a click and use **Apply Now** at the end.

### Privacy, Security & Accessibility
*   **🗄️ Your Data Stays With You**: there's no ResRescue server. Your resume and the job description go only to Google's Gemini API. The Windows app saves applications, your profile and finished PDFs in `Documents/ResRescue`; the web version keeps them in your browser (IndexedDB).
*   **🔑 API Key**: stored encrypted by Windows in the desktop app. In the browser, kept on your device, or only until you close the tab if you untick "Remember".
*   **♿ Accessible**: full keyboard navigation, screen-reader labels, visible focus, and reduced motion when your system asks for it.

## 🏗️ How It Works

Specialized AI agents rebuild your resume. Each starts as soon as the agents it depends on finish, so independent ones run in parallel:

```text
                ┌─► JD Analysis ────┐
Resume + JD ────┼─► Resume Parsing ─┼─► Gap Analysis ─┬─► Summary ───────┐
                └─► GitHub Lookup ──┘                 ├─► Experience ────┤
                                                      ├─► Projects ──────┼─► Assemble ─► Page Fit ─► QA ─┬─► ATS Score
                                                      └─► Skills ────────┘                               ├─► Cover Letter
                                                                                                         └─► Interview Prep
```

Project suggestions and the recruiter message are written alongside, as soon as the JD and your resume have been analyzed.

| Stage | Module | What it does |
|---|---|---|
| **Analyze** | `jdAnalyzer.js`, `resumeParser.js` | Pulls the JD's requirements and weighted keywords, and structures your resume (reused from your career profile when it's unchanged). |
| **Plan** | `gapAnalyzer.js` | Finds missing keywords, hard gaps (missing skills) and soft gaps (skills that are there but poorly framed). |
| **Rewrite** | `summaryWriter.js`, `experienceRewriter.js`, `projectsRewriter.js`, `skillsCurator.js` | Rewrites each section around the JD, in God or Pro mode. |
| **Assemble** | `orchestrator.js`, `keywordLock.js` | Builds the resume and, in God mode, the Core Competencies block, then locks those keywords in place. |
| **Fit & Check** | `pageFitterAgent.js`, `qaAgent.js` | Fits one A4 or Letter page and checks for consistency without dropping locked keywords. |
| **Score** | `atsScorer.js`, `keywordMatcher.js` | Computes the exact-match ATS score; the AI only writes the review notes. |
| **Export** | `resumeExport.js`, `templates/` | Renders PDF (5 templates), DOCX and plain text on your computer. |

## 🛠️ Technology Stack

*   **Frontend UI**: React 19, Vite 8, Tailwind CSS 4, zustand
*   **Animations**: Framer Motion (Liquid Glassmorphism Design System)
*   **Desktop Framework**: Electron 45, electron-builder
*   **Web Version**: the same build as a static site (GitHub Pages), with IndexedDB storage
*   **Web Scraping**: Python, JobSpy (bundled as a standalone Windows executable)
*   **Document Generation**: `@react-pdf/renderer` (PDFs), `docx` (Word Documents)
*   **PDF Reading**: Mozilla pdf.js (`pdfjs-dist`), in the desktop app's main process or a browser web worker
*   **AI Engine**: `@google/generative-ai` (Gemini Flash / Flash-Lite models with automatic fallback)
*   **Tests**: Vitest (with pdf.js and mammoth reading the exported files back)

## 🚀 Getting Started

### Prerequisites
*   Node.js v22.12 or newer (v24 recommended)
*   A Google Gemini API Key (Grab one for free from Google AI Studio)

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/raunakpatil/Resrescue-ats-resume-optimizer.git
    cd Resrescue-ats-resume-optimizer
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Run in Development Mode**
    In the browser (everything except job search):
    ```bash
    npm run dev
    ```
    Or build and launch it inside Electron:
    ```bash
    npm run electron:dev
    ```
    Your Gemini API key is entered in the app on first launch; no `.env` file is needed.

    *Optional — Job Search:* the JobSpy search uses `bin/scraper.exe`, built from `scripts/scraper.py`:
    ```bash
    pip install python-jobspy pyinstaller
    pyinstaller --onefile --collect-all jobspy --collect-all tls_client --distpath bin scripts/scraper.py
    ```

4.  **Lint and Test**
    ```bash
    npm run lint
    npm test
    ```

5.  **Build for Production**
    *   **Windows installer**: `npm run electron:build` creates the `.exe` in `release/`.
    *   **Web version**: `npm run build` creates a static site in `dist/`. It uses relative paths, so it works from any folder of any static host (the live copy is in the `resrescue/` folder of the site's GitHub Pages repo).

## 💎 Design Philosophy

ResRescue is built around Apple's latest Human Interface Design principles, specifically mimicking a "Liquid Glass" aesthetic. It features real-time background blurs, frosted glass panels, subtle refractions, and fluid micro-interactions, ensuring that the application feels incredibly premium and native.

## 🤝 Contributing

Contributions, issues, and feature requests are always welcome! Feel free to check the issues page or submit a Pull Request. Please read our [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## 🧪 Testing
Run `npm test` (Vitest). The suite covers the keyword matcher and exact-match scoring, God mode keyword injection and locking, the agent pipeline (with a scripted fake Gemini client), the review and rescoring logic, application and profile storage (files and IndexedDB), and the desktop app's security checks. An export test renders every template on A4 and Letter and reads the PDF and DOCX text back, to confirm each field the score counts is printed and every JD keyword is readable.

## ⚠️ Troubleshooting & Known Issues

If you run into issues, here are a few common gotchas:
*   **Image-based PDFs**: ResRescue reads text with pdf.js. Scanned resumes or image-only PDFs have no text to read; please upload text-searchable PDFs (or DOCX/TXT).
*   **Web version storage**: your applications and profile live in your browser. Clearing site data removes them, so use **Back up** on the Applications board now and then.
*   **Windows SmartScreen**: the installer isn't code-signed, so Windows may warn before running it. Choose **More info → Run anyway**.
*   **Gemini Rate Limits**: the free tier of the Google Gemini API has rate limits. ResRescue spaces its requests and retries, but if a run stalls, wait a minute and try again.
*   **Electron Packaging / GPU Errors**: if you encounter `gpu_diag` errors or unpack issues during `npm run electron:build`, make sure you're on Node 22.12 or newer and that `electron-builder` can write to your `release/` directory.
*   **OS Compatibility**: `electron-builder` targets Windows (`--win`) by default. The app is built on web technologies, so Mac and Linux builds only need different `electron-builder` targets (job search needs the scraper built for that OS).

A special thanks to [Mekhala Saxena](https://github.com/MekhalaSaxena97) for her extensive Testing and Quality Assurance!

## 📝 License

This project is open-source and free to use. 

---

<div align="center">
  <em>built with ❤️ by <a href="https://github.com/raunakpatil">raunakpatil</a></em>
</div>
