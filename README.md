# 🚀 Raunak's ResRescue (ATS Resume Optimizer) v1.8.3

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Build Status](https://img.shields.io/github/actions/workflow/status/raunakpatil/Resrescue-ats-resume-optimizer/ci.yml)
![Version](https://img.shields.io/github/package-json/v/raunakpatil/Resrescue-ats-resume-optimizer)
![Node Version](https://img.shields.io/badge/node-18%2B-brightgreen.svg)

Welcome to **Raunak's ResRescue**, a next-generation desktop application designed to beat Applicant Tracking Systems (ATS) and help you land interviews. Built with a stunning liquid-glass user interface, this tool leverages the power of the Google Gemini API to analyze, restructure, and supercharge your resume against any target Job Description (JD).

![Raunak's ResRescue UI](src/assets/wide-logo.png)

## 📸 Application Showcase

Experience the seamless 5-step optimization workflow wrapped in a liquid-glass aesthetic:

| Step 1: Secure API Key | Step 2: Upload Details |
| :---: | :---: |
| <img src="screenshots/step1.png" alt="Step 1 - API Key" width="100%"> | <img src="screenshots/step2.png" alt="Step 2 - Inputs" width="100%"> |

| Step 3: Choose Template | Step 4: AI Processing |
| :---: | :---: |
| <img src="screenshots/step3.png" alt="Step 3 - Templates" width="100%"> | <img src="screenshots/step4.png" alt="Step 4 - Processing" width="100%"> |

### Step 5: Optimization Results & Instant Export
<img src="screenshots/step5.png" alt="Step 5 - Results" width="100%">

## ✨ Core Features

*   **🕵️‍♂️ JobSpy Auto-Search**: Don't have a specific JD yet? Use the built-in JobSpy web scraper to find highly-relevant, remote-only, or easy-apply jobs directly from LinkedIn, Indeed, Glassdoor, and ZipRecruiter from within the app.
*   **📊 Deep ATS Analysis**: Get an ATS score out of 100 computed from exact JD keyword matches, before and after optimization. Uncover hidden requirements, identify "hard gaps" vs "soft gaps", see where every JD keyword landed in your resume, and confirm the exported PDF and DOCX can actually be read.
*   **🔄 AI-Powered Resume Rewrite**: Automatically rewrite your bullet points to match the JD's exact phrasing. Uses aggressive structural rewriting (extracting action/tool/outcome) to rebuild bullets from scratch without fabricating experience.
*   **✍️ Review & Edit**: Every change sits next to what your resume said before. Keep it, undo it, or write your own; dropped bullets can be restored and skills added or removed. The ATS score and PDF preview update as you go, and your edits are saved with the application.
*   **👑 Intelligent God Mode Titles**: Dynamically bridges the gap between your real past job titles and the target JD title, maximizing ATS relevance while remaining truthful.
*   **🛡️ Strict Project Preservation**: Never lose your hard-earned technical details. The AI is strictly constrained to preserve original impact metrics and prevent generic one-line summaries.
*   **🎨 Multi-Template Exports**: Export to **PDF** and **DOCX** with 5 templates (Classic, Modern, Executive, Tech and Creative), on **A4 or US Letter** paper, with dates written the way your country expects (Jan 2024, January 2024, 01/2024 or 2024-01). Every template prints every field the ATS score counts.
*   **✉️ Cover Letter (PDF) & Recruiter Emails**: Instantly generate targeted cover letters (now downloadable as beautifully formatted PDFs) and highly-optimized "cold emails" for recruiters with concrete, professional next steps.
*   **💡 Project Suggestions**: Lacking experience? The AI acts as a Senior Tech Lead to suggest 3 highly relevant side projects (including tech stacks and strategic reasoning) to bridge the gap.
*   **🎯 Interview Prep**: Prepare for the battle. Generates behavioral, technical, and situational interview questions based specifically on your newly optimized resume.
*   **🎯 Seamless "Apply Now" Pipeline**: Auto-searched jobs track their original URL so you can instantly submit your optimized resume via the "Apply Now" button at the end.
*   **🗂️ Applications Board**: Every tailored resume becomes a card that moves from Saved to Applied, Interview, Offer or Closed, with notes, search and one-click PDF/DOCX downloads. Older versions' history is imported automatically.
*   **👤 Career Profile**: Save your full work history once and start each application from it, without uploading your resume again. Its parsed version is reused, so each run skips the parsing step.
*   **🗄️ Local Storage & Privacy**: There's no ResRescue server: your resume and the job description go only to Google's Gemini API. Applications, your profile and finished PDFs are saved in `Documents/ResRescue` on your computer.

## 🏗️ How It Works

The optimization pipeline runs 6 specialized AI agents sequentially to rebuild your resume and outreach strategy:

```text
Upload PDF ──► ATS Audit ──► Gap Analysis ──► Experience Rewrite ──► Template Engine ──► PDF / DOCX
                                  │
                                  └──► Project Suggestions & Recruiter Outreach
```

| Phase | Agent / Module | What it does |
|---|---|---|
| **1 · Parse & Audit** | `atsScorer.js` | Scores the resume by exact, whole-term JD keyword matches computed in code (weighted by tier), on your uploaded text and on the optimized resume. The AI only writes the review notes. |
| **2 · Gap Analysis** | `gapAnalyzer.js` | Identifies missing Tier-1 keywords, "hard gaps" (missing skills), and "soft gaps" (poorly framed skills). |
| **3 · Rewrite** | `experienceRewriter.js` | Reframes existing bullet points to naturally integrate missing keywords without fabricating data. |
| **4 · Suggestions** | `projectSuggestions.js` | Acts as a Senior Tech Lead to suggest 3 high-impact portfolio projects to bridge your "hard gaps". |
| **5 · Outreach** | `coverLetterAgent.js` | Generates a tailored cover letter and a punchy, targeted cold email for the hiring manager. |
| **6 · Export** | `resumeExport.js` | Injects the optimized data into React-PDF templates (A4 or Letter) and DOCX to render the resume locally. |

## 🛠️ Technology Stack

*   **Frontend UI**: React 19, Vite 8, Tailwind CSS 4
*   **Animations**: Framer Motion (Liquid Glassmorphism Design System)
*   **Desktop Framework**: Electron 45, electron-builder
*   **Web Scraping**: Python, JobSpy (bundled as a standalone Windows executable)
*   **Document Generation**: `@react-pdf/renderer` (PDFs), `docx` (Word Documents)
*   **PDF Reading**: Mozilla pdf.js (`pdfjs-dist`) for uploaded resumes and the export check
*   **AI Engine**: `@google/generative-ai` (Gemini Flash / Flash-Lite models with automatic fallback)
*   **Icons**: Lucide React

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
    Build the React app and launch it inside Electron:
    ```bash
    npm run electron:dev
    ```
    *`npm run dev` starts only the Vite server in a browser. PDF parsing and job search need Electron, so they won't work there.*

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
    Compile the React app and package it into a standalone Windows `.exe` installer:
    ```bash
    npm run electron:build
    ```
    *The generated installer will be located in the `release/` directory.*

## 💎 Design Philosophy

ResRescue is built around Apple's latest Human Interface Design principles, specifically mimicking a "Liquid Glass" aesthetic. It features real-time background blurs, frosted glass panels, subtle refractions, and fluid micro-interactions, ensuring that the desktop application feels incredibly premium and native.

## 🤝 Contributing

Contributions, issues, and feature requests are always welcome! Feel free to check the issues page or submit a Pull Request. Please read our [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## 🧪 Testing
Run `npm test` (Vitest). The suite covers the keyword matcher, God mode keyword injection and locking, the ATS scorer, and an end-to-end export check that renders the PDF and DOCX and reads their text back to confirm every JD keyword is still readable.

## ⚠️ Troubleshooting & Known Issues

If you run into issues, here are a few common gotchas:
*   **Image-based PDFs**: This tool uses `pdf-parse` to read text. Scanned resumes or image-based PDFs cannot be parsed. Please upload text-searchable PDFs.
*   **Electron Packaging / GPU Errors**: If you encounter `gpu_diag` errors or unpack issues during `npm run electron:build`, ensure you have the latest version of Node installed, and verify that `electron-builder` has permissions to write to your `release/` directory.
*   **Gemini Rate Limits**: The free tier of the Google Gemini API has rate limits. If the app stalls on Step 4, wait a minute and try again.
*   **OS Compatibility**: While `package.json` uses `--win` for `electron-builder` by default to create a `.exe`, this application is built on web technologies and is fully **cross-platform compatible** for Mac and Linux. You simply need to adjust the `electron-builder` target arguments.

A special thanks to [Mekhala Saxena](https://github.com/MekhalaSaxena97) for her extensive Testing and Quality Assurance!

## 📝 License

This project is open-source and free to use. 

---

<div align="center">
  <em>built with ❤️ by <a href="https://github.com/raunakpatil">raunakpatil</a></em>
</div>
