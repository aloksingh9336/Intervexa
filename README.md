# Intervexa

A local career preparation studio for students. Create a profile, compare your resume to a job description, practise interview questions and track progress across four categories.

## Windows quick start

Install Node.js 24.2 or newer. In PowerShell from the repository root run

```powershell
node --test
node server.js
```

Open http://127.0.0.1:3000 and choose Register. No package installation, API key or shared demo password is required. Stop with Ctrl+C. If the port is busy set `$env:PORT="3100"` first.

## Practice and coaching

- Enter skills separated by commas. Roadmap compares them against the selected role checklist. Edit the profile as you progress.
- Resume checks education, experience, projects, skills, quantified impact and each distinct non-filtered target term. Paste plain text. Scores estimate coverage only.
- Interview checks four patterns per prompt. Listen uses browser speech synthesis where available. Coding checks pseudocode patterns without running submissions. Aptitude checks the exact numeric answer.
- Each report rounds the percentage of checks met. The dashboard averages the latest score per category within 100 attempts. Missing scores count as zero.
- Optional local generative coaching on Roadmap requires Ollama running with an installed model. Set `$env:OLLAMA_MODEL="llama3.2"` before starting Node if that model is installed. The question and target role go to the local model. This integration has not been exercised here.

## Architecture and privacy

Browser UI (index.html, style.css, app.js) → same-origin JSON POST /api (server.js) → practice.js and SQLite. The users table owns sessions and attempts by foreign key with cascading deletion. Profiles and reports are stored locally in intervexa.db. Use Profile to delete an account. Protect the database file. Never upload it. Raw answers are discarded after evaluation, though reports may contain job keywords.

Local demonstration only. The server binds to loopback, uses scrypt password hashes and one-day HTTP-only sessions. The request limit is shared by the local instance. Do not expose it publicly. Tests use an isolated in-memory database and exercise the request handler directly.

## Project scope

See DEVELOPMENT_STATUS.md for the implementation plan and remaining work.
