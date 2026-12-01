# RehearseIt

A code-based AI mock interview workspace for developers who want to practise explaining their own projects.

**Live application:** [rehearseit.duckdns.org](https://rehearseit.duckdns.org)

## The problem

Building a project and explaining it in an interview are different skills. Generic interview questions often miss the features and decisions a developer actually wants to discuss. RehearseIt imports selected files from a public GitHub repository and uses the saved code to generate beginner-friendly project questions, answer feedback, and optional follow-ups.

## Features

- A public homepage explaining the application, with signup and login links.
- Signup, login, and logout with password hashing and server-side sessions stored in MySQL.
- A dashboard for managing multiple projects.
- Public GitHub repository previews with selectable supported files.
- Selected-file imports saved transactionally as repository snapshots pinned to an exact commit.
- Saved snapshot history showing repository details, file paths, and sizes, with snapshot selection for interviews.
- Five beginner-friendly questions based on the selected snapshot, with supporting file and line references.
- Saved answers and AI feedback on strengths, gaps, and ways to improve an explanation.
- At most one optional follow-up per main question, which users can answer or skip.
- Reattempts during an active interview, preserving previous answers and feedback.
- Resumable interviews and expandable reviews of completed interviews.
- An alternative notes/README workflow with source history, editable AI summaries, and summary-based interviews.

## How it works

1. Create an account and add a project with a name and description.
2. Paste a public GitHub repository root URL and preview its supported files.
3. Select relevant source files and documentation, then import them into a saved snapshot.
4. Select a snapshot and start a code interview; no generated summary is required.
5. Answer five questions and review feedback based on the same saved code. Answer or skip any offered follow-up, and generate feedback for answered follow-ups.
6. Reattempt questions as needed, then finish and review the saved interview.

Each code interview references a repository snapshot containing the selected files' paths, contents, blob SHAs, and sizes, along with the repository commit SHA. Later GitHub changes or new imports do not replace the code used by an earlier interview. Generation reads the saved files from MySQL rather than fetching the latest repository again.

The alternative summary workflow remains available: save notes or README text, generate and edit a summary, then start a summary interview. That interview retains a summary version reference and a copy of its text.

**Grounding boundary:** Code interviews use only the imported selection, not necessarily the whole repository. File paths and line ranges returned with main questions are checked against the supplied files, but these checks do not establish the correctness of the AI's interpretation. The application reads source code; it does not execute imported projects. Summary interviews use user descriptions rather than code evidence. AI feedback is practice guidance, not an objective hiring assessment.

### Import and AI context limits

| Limit | Current value |
| --- | --- |
| Repository access | Public GitHub repositories; no GitHub sign-in or token required |
| Repository preview | Up to 5,000 tree entries and 200 supported files; truncated trees are rejected |
| Files per import | 1–20 unique selected paths |
| Individual file size | Up to 100 KiB |
| Total imported file size | Up to 500 KiB per snapshot |
| Code context for an interview | Up to 60 KiB of serialized repository context, including numbered source and metadata |
| Visible snapshot history | 20 most recent imports per project |

Supported extensions are `.js`, `.cjs`, `.mjs`, `.jsx`, `.ts`, `.tsx`, `.json`, `.md`, `.txt`, `.html`, `.css`, and `.sql`. Imports accept non-empty UTF-8 text files. Dependency/build directories, symlinks, submodules, `.env`-prefixed filenames, selected lockfiles, and minified JavaScript/CSS are excluded.

The storage limit and AI input limit are separate: a successful import can still be too large for question generation. Oversized code context is rejected rather than silently truncated; import a smaller selection to practise with it. The byte limit is an application budget, not a model token limit or a guarantee of provider acceptance.

Selected code is stored in MySQL and sent to OpenRouter for questions and feedback. Review files before importing; filename filters do not detect every embedded credential or sensitive value. This version does not deduplicate repeated successful imports: importing again creates a new snapshot.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript, Axios |
| Backend | Node.js, Express, CommonJS |
| Database | MySQL, Sequelize, Sequelize CLI migrations |
| Authentication | bcrypt, express-session, express-mysql-session |
| AI integration | OpenRouter chat completions API through backend requests |
| Repository integration | GitHub REST API through backend Axios requests |
| Deployment | AWS EC2, Amazon RDS for MySQL, PM2, Nginx |
| Domain and HTTPS | DuckDNS, Let's Encrypt, Certbot |

HTML files are served from `views` using Express. CSS and browser JavaScript are served from `public`. No frontend framework or HTML templating engine is required.

## Run locally

### Prerequisites

- Node.js 24 and npm. The deployed application uses Node.js 24.
- A running MySQL server, preferably MySQL 8.4 to match the deployed database.
- An OpenRouter API key and an accessible text-generation model.
- Git.

### 1. Download and install

```bash
git clone https://github.com/DeepainSaini/project-interview.git
cd project-interview
npm ci --include=dev
```

### 2. Create a database

Using a MySQL client, create the database:

```sql
CREATE DATABASE projectinterview CHARACTER SET utf8mb4;
```

Use a MySQL account that can access this database and create the tables required by migrations.

### 3. Configure environment variables

Create a `.env` file in the project root:

```dotenv
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_NAME=projectinterview
DB_USER=your_mysql_username
DB_PASSWORD="your_mysql_password"
SESSION_SECRET=replace_with_a_long_random_secret
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=your_openrouter_model_id
```

Replace every placeholder with your own value. To generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Keep each environment variable defined only once. Do not commit `.env`, API keys, session secrets, or database passwords. Model availability, rate limits, and pricing depend on the selected OpenRouter model and provider.

Use `NODE_ENV=development` for local HTTP access. Production session cookies require HTTPS and the configured trusted reverse proxy.

### 4. Apply migrations

```bash
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:status
```

All migrations should show `up`. They create the application tables and the session-store table, including repository snapshots/files and the nullable summary fields needed for code interviews. Apply all migrations, including the correction that allows a null interview summary ID. The session table is used by `express-mysql-session`; it does not require a Sequelize model.

### 5. Start the application

```bash
npm start
```

For development with automatic restarts:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Signed-out visitors see the public homepage; signed-in visitors are redirected to `/dashboard`. Login is available at `/api/auth`, and `/api/auth?mode=signup` opens the signup form. Create a new account to use the application; no seeded account is required. Port 3000 is currently configured in `app.js`.

Local and production databases are separate. Accounts, imported snapshots, and interview history created locally do not automatically appear in the deployed application.

## Project structure

```text
app.js          Express setup and server startup
config/         Database and session configuration
controllers/    Request handling and application logic
routes/         Page and API routes
middlewares/    Authentication checks
models/         Sequelize models and associations
migrations/     Versioned database schema changes
util/           GitHub client, saved-code context builder, and AI helpers
views/          HTML pages
public/css/     Page styles
public/js/      Browser logic and Axios requests
```

## Data and authentication

The main models are `User`, `Project`, `RepositorySnapshot`, `RepositoryFile`, `ProjectSourceVersion`, `SummaryVersion`, `Interview`, `InterviewQuestion`, `AnswerAttempt`, and `InterviewFollowUp`.

- Projects belong to users; project operations check ownership on the backend.
- Repository snapshots belong to projects; each snapshot has multiple file rows with complete text contents.
- Import validates selected paths against GitHub's tree at the requested commit, downloads verified blobs, then saves the snapshot and files in one database transaction.
- Starting an interview requires exactly one source: a summary version or a repository snapshot belonging to the project.
- Source versions preserve saved notes and README inputs.
- AI summary generation creates a new summary row; editing updates an existing summary.
- Code interviews retain a snapshot reference; summary interviews retain their original summary text. Feedback and follow-ups load the corresponding saved source.
- Answer attempts preserve revision history. A follow-up references the specific attempt it was generated from.
- The browser holds a session ID cookie; session data is stored in MySQL.
- Cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` in production.

## Deployment design

```text
Browser --HTTPS--> Nginx --> Express on EC2 --> RDS MySQL
                              |
                              +--> OpenRouter API
                              +--> GitHub REST API (preview/import)

PM2 manages the Express process.
```

Nginx receives public web requests and forwards them to Express on port 3000. PM2 manages the Node.js process and is configured to restore it after a server restart. RDS stores application and session data. Certbot configures and renews the HTTPS certificate. A scheduled DuckDNS update keeps the domain pointed at EC2's public IPv4 address.

The deployed environment uses `NODE_ENV=production`. Express trusts the local Nginx proxy through `app.set('trust proxy', 'loopback')`, allowing secure session cookies when HTTPS terminates at Nginx. The database connection is configured separately through the server's private `.env` file.

For updates on the existing EC2 instance, pull the latest code, install dependencies with `npm ci --include=dev`, and run `NODE_ENV=production npx sequelize-cli db:migrate` before restarting the app. Confirm migration success, then restart with `NODE_ENV=production pm2 restart project-interview --update-env` and run `pm2 save`. Keep the server's existing production `.env` file.

## Limitations and future improvements

- AI requests currently run within Express request handlers. Provider delays, rate limits, or outages can interrupt generation. A future BullMQ/Redis worker could move this work to background jobs with controlled retries.
- GitHub integration currently supports public repositories only. Private-repository authorization, ZIP uploads, and executing imported code are not implemented. Unauthenticated GitHub API rate limits can interrupt preview or import.
- Code interviews use a bounded selection of files rather than whole-repository analysis. Retrieval of relevant snippets, configurable difficulty, and broader repository support are future improvements.
- The alternative summary workflow loads source history into its prompt; unlike code context, this path does not yet enforce the same explicit context-size budget.
- The current deployment uses one application instance and a Single-AZ database. It does not provide application-level failover; scaling would require additional instances and a reviewed shared-session and networking setup.
- AI output can contain inaccuracies. Users should review questions, summaries, and feedback against their own implementation.
- Voice answers, configurable interview lengths, and structured evaluation rubrics are future work.

## Troubleshooting

| Issue | Check |
| --- | --- |
| Database connection refused | Confirm MySQL is running and `DB_HOST`/`DB_PORT` point to the intended server. |
| Database access denied | Check the database username, password, permissions, and duplicate `.env` entries. |
| Missing tables or session-store errors | Apply migrations against the same database used by the app. |
| Login does not persist locally | Use development mode for local HTTP; production secure cookies require HTTPS. |
| AI generation fails | Check the API key, model ID, provider availability, and rate limits. Keep saved answers and retry feedback where offered. |
| GitHub preview fails for an old repository URL | Use the current repository root URL. The GitHub client does not follow redirects for renamed or moved repositories. |
| GitHub denies preview/import | Confirm the repository is public and retry later if GitHub's rate limit was reached. |
| Snapshot imports but question generation rejects its size | Import fewer or smaller files; the 60 KiB serialized AI context limit is lower than the 500 KiB storage limit. |
| Code interview fails because a summary ID cannot be null | Apply every migration, including `allow-null-interview-summary-id`, against the app's configured database. |
| `Cannot GET /signup` | Open `/api/auth`, which serves the combined login/signup page. |
