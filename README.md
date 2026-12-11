# Param Computers — Student Management & Admissions System

A desktop application built with Electron, React, TypeScript, and Supabase for educational computer institutes. Manage student admissions, courses, batches, installment payments, PDF receipts, financial reports, and typing and programming examinations.

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Architecture Overview](#architecture-overview)
4. [Prerequisites](#prerequisites)
5. [Quick Start Installation](#quick-start-installation)
6. [Complete Supabase Setup Guide](#complete-supabase-setup-guide)
7. [Environment Variables Configuration](#environment-variables-configuration)
8. [Running the Application](#running-the-application)
9. [Packaging and Distribution](#packaging-and-distribution)
10. [Troubleshooting](#troubleshooting)
11. [Security and Privacy](#security-and-privacy)
12. [Contributing](#contributing)
13. [License](#license)

---

## Features

- 🎓 **Student Admissions Management**: Student enrollment forms, photo and ID document uploads, automatically generated admission numbers, search, status filtering, and bulk deletion with storage cleanup.
- 💳 **Fee and Payment Tracking**: Installment ledger, payment method tracking, pending balance calculations, PDF receipt generation, and native Electron printing.
- 📚 **Courses and Batches**: Create and manage courses and batches, including capacity, start dates, schedules, and enrollment checks.
- 📊 **Reports and Financial Analytics**: Revenue summaries, course-wise admission statistics, date filters, and pending fee reports.
- ⚡ **Live Examination Monitoring**: Supabase Realtime-powered examination monitoring for instructors.
- 💻 **Typing Examinations**: Passage-based typing tests supporting English and Marathi Devanagari text, with WPM and accuracy tracking.
- 🧑‍💻 **Programming Examinations**: Programming questions, starter code, test cases, and optional automated evaluation using Judge0.
- 🔔 **In-App Notifications**: Notifications for admissions, payments, and application updates.
- ⚙️ **Institute Settings**: Configure institute branding, contact information, and receipt preferences.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Desktop Shell | Electron 30 |
| Frontend | React 18, TypeScript 5 |
| Build Tool | Vite 5 |
| Styling | Tailwind CSS 3, PostCSS |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime |
| File Storage | Supabase Storage |
| PDF Generation | pdf-lib |
| Desktop Packaging | electron-builder |
| Programming Evaluation | Judge0 (optional) |

---

## Architecture Overview

```text
param-admissions/
├── electron/
│   ├── main.js
│   └── preload.js
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── features/
│   │   └── exams/
│   ├── hooks/
│   ├── lib/
│   ├── pages/
│   └── types/
├── supabase/
│   ├── 00_full_database_setup.sql
│   ├── 01_core_schema.sql
│   ├── 02_exams_schema.sql
│   ├── 03_security_and_storage.sql
│   ├── functions/
│   └── README.md
├── .env.example
├── electron-builder.yml
└── package.json
```

### Supabase SQL Files

| File | Purpose |
|---|---|
| `00_full_database_setup.sql` | Complete database setup script |
| `01_core_schema.sql` | Core tables and application data |
| `02_exams_schema.sql` | Examination tables, views, and related functions |
| `03_security_and_storage.sql` | RLS policies and storage configuration |
| `supabase/README.md` | Additional database setup documentation |

**Important:** Use either the complete setup script or the modular scripts. Do not run both approaches on an already initialized database unless you have checked whether the scripts are safe to rerun.

---

## Prerequisites

Install the following before starting:

- **Node.js:** Version 18 or later
- **npm:** Included with Node.js
- **Git:** For cloning the repository
- **Supabase Account:** Required for backend services
- **Supabase CLI:** Required only for deploying Edge Functions

Useful links:

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)
- [Supabase](https://supabase.com/)
- [Supabase CLI Documentation](https://supabase.com/docs/guides/cli)

---

## Quick Start Installation

### Step 1: Clone the Repository

```bash
git clone https://github.com/jayghoshgudale/param-admissions.git
cd param-admissions
```

### Step 2: Install Dependencies

```bash
npm install
```

---

## Complete Supabase Setup Guide

The application requires your own Supabase project for its database, authentication, Realtime functionality, and private file storage.

### Step 1: Create a Supabase Project

1. Visit the [Supabase Dashboard](https://supabase.com/dashboard).
2. Create a new project.
3. Choose an organization.
4. Enter a project name and a strong database password.
5. Select an appropriate region.
6. Wait for the project to finish provisioning.

Keep your database password private.

### Step 2: Initialize the Database

1. Open your Supabase project.
2. Navigate to **SQL Editor**.
3. Create a new SQL query.
4. Open `supabase/00_full_database_setup.sql` in this repository.
5. Copy its contents into the SQL Editor.
6. Review the script and execute it.

The setup scripts configure the application's database structures and related functionality.

The database includes tables for:

- Courses
- Batches
- Students
- Payments
- Institute settings
- Notifications
- Examination passages
- Examination templates
- Examination sessions
- Examination participants

The scripts also configure relevant database functions, security policies, storage buckets, and Realtime publication settings.

**Alternative: Modular Setup**

If you prefer to initialize the database using separate scripts, execute these in numerical order:

1. `01_core_schema.sql`
2. `02_exams_schema.sql`
3. `03_security_and_storage.sql`

Do not execute the complete setup script afterward unless you have reviewed its compatibility with the existing database.

For additional details, see [`supabase/README.md`](supabase/README.md).

### Step 3: Disable Public Signups & Create an Administrator Account

> ⚠️ **Security Warning:** By default, new Supabase projects allow anyone with your public `anon` key to register a new account. Because all authenticated users in this application have full administrative access to student, payment, and exam records, you **must disable public signups** so unauthorized users cannot create an account and gain admin access.

1. In the Supabase Dashboard, open **Authentication → Sign In / Providers** (or **Authentication → Settings**).
2. Turn **OFF** **Allow new users to sign up** and save your changes.
3. Open **Authentication → Users**.
4. Select **Add user → Create user**.
5. Enter your administrator email and password.
6. Confirm the user if required (e.g., toggle **Auto Confirm User?** to **Yes**).
7. Create the account.
8. Add the user to the **`public.staff_users`** allowlist in **SQL Editor** (required for `is_staff()` RLS and storage/PIN access):

   ```sql
   insert into public.staff_users (user_id, email, role)
   select id, email, 'admin'
   from auth.users
   where email = 'your-admin@example.com';
   ```

Use these credentials to sign in to the desktop application.

### Step 4: Obtain Supabase API Credentials

1. Open your Supabase project.
2. Navigate to **Project Settings → API**.
3. Find your project URL.
4. Find your public `anon` key (also referred to as the publishable key in newer Supabase interfaces).

You will need these values for the frontend environment configuration.

**Never put a Supabase service role key or database password in frontend environment variables.**

### Step 5: Configure Programming Exam Evaluation (Optional)

Programming examinations can use Judge0 for automated code execution.

This integration requires a Judge0-compatible API service and its credentials.

#### Install Supabase CLI

```bash
npm install -g supabase
```

#### Authenticate and Link Your Project

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

Replace `YOUR_PROJECT_REF` with your actual Supabase project reference.

#### Configure Judge0 Secrets

Obtain your Judge0 API credentials from your chosen Judge0 provider.

For example:

```bash
supabase secrets set JUDGE0_API_KEY=your_judge0_api_key
supabase secrets set JUDGE0_API_HOST=your_judge0_api_host
```

Use the host specified by your Judge0 provider.

#### Deploy the Grading Function

```bash
supabase functions deploy grade-submission --no-verify-jwt
```

**Security note:** This deployment option disables Supabase's automatic JWT verification for the function. The function must perform its own participant-token authentication, authorization, expiry checks, and server-side validation. Do not deploy it without reviewing that implementation.

Also review Judge0 API quotas and usage limits before enabling programming examinations.

---

## Environment Variables Configuration

### Step 1: Create Your Environment File

Copy `.env.example` to `.env`.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

### Step 2: Configure Supabase Credentials

Open `.env` and enter your own project details:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-public-anon-key
```

Replace the example values with your actual Supabase project URL and public key.

### Important Security Rules

- Never commit your real `.env` file.
- Never expose your Supabase service role key in frontend code.
- Never share your database password.
- Keep API credentials for Judge0 in Supabase Edge Function secrets, not frontend environment variables.
- Do not upload real student information to a public repository.

The `.env` file should be excluded through `.gitignore`.

---

## Running the Application

### Development Mode

To start the Electron desktop application:

```bash
npm run dev
```

### React Development Preview

To start the frontend development server:

```bash
npm run dev:react
```

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

---

## Packaging and Distribution

To build the application for Windows:

### Step 1: Build the React Application

```bash
npm run build:react
```

### Step 2: Generate the Windows Installer

```bash
npm run dist
```

The installer is expected to be generated in the `dist-installer/` directory, depending on the configured electron-builder output settings.

Check `package.json` and `electron-builder.yml` if your output directory differs.

---

## Troubleshooting

### 1. Supabase URL or Anon Key Is Missing

**Possible cause:** The `.env` file is missing or contains incorrect values.

**Solution:**

1. Check that `.env` exists in the project root.
2. Verify `VITE_SUPABASE_URL`.
3. Verify `VITE_SUPABASE_ANON_KEY`.
4. Restart the development server.

### 2. Invalid Login Credentials

**Possible cause:** The administrator account does not exist, is unconfirmed, or the credentials are incorrect.

**Solution:**

Check the user under **Supabase Dashboard → Authentication → Users**.

### 3. Row-Level Security Errors

**Possible cause:** Required database policies or SQL functions have not been installed correctly.

**Solution:**

Review the SQL setup scripts and check whether the required policies and functions exist.

Relevant files:

- [`00_full_database_setup.sql`](supabase/00_full_database_setup.sql)
- [`03_security_and_storage.sql`](supabase/03_security_and_storage.sql)

Do not blindly rerun database scripts on a database containing real records.

### 4. Student Photos or Documents Fail to Upload

**Possible cause:** Storage buckets or their access policies are missing or incorrectly configured.

**Solution:**

1. Open **Supabase Dashboard → Storage**.
2. Check that the required buckets exist.
3. Review the storage policies.
4. Check the browser or application console for errors.

### 5. Programming Evaluation Does Not Work

**Possible causes:**

- The Edge Function has not been deployed.
- Judge0 credentials are missing or incorrect.
- The configured Judge0 API host is incorrect.
- The Judge0 service has reached its usage limit.
- Participant authentication or grading validation failed.

**Solution:**

Review the Supabase Edge Function logs and verify your Judge0 configuration.

---

## Security and Privacy

This application handles potentially sensitive student and institute information. Configure and test your own backend before using real records.

### Environment Variables

The frontend uses the Supabase project URL and public API key through environment variables.

Never place service role keys, database passwords, or private API credentials in frontend code.

### Database Security

Database access is controlled through Supabase Row Level Security policies and database functions.

Review the SQL policies and test permissions using different user roles before deployment.

### Student Examination Authentication

The examination kiosk uses student PIN verification and participant bearer tokens.

Examination access and submission operations are intended to be handled through server-side validation and database functions.

### Private Storage

Student photos and documents are intended to use private Supabase Storage buckets with controlled access.

Review storage policies and signed URL handling before storing actual student documents.

### File Upload Handling

Images are compressed client-side to reduce file size and storage usage.

Client-side compression is not a security boundary and does not guarantee that uploaded files are safe. Validate uploaded content on the server where appropriate.

### Programming Code Execution

Programming submissions are processed through an external Judge0 execution service.

Review execution limits, provider quotas, API credentials, and grading permissions before enabling this functionality.

### Deployment Testing

This repository should be tested with your own Supabase project before production use.

In particular, verify:

- Authentication and authorization.
- Database RLS policies.
- Storage access permissions.
- Examination participant token validation.
- Examination submission and grading.
- Judge0 execution limits and error handling.

No software can be guaranteed completely secure. Do not assume that passing local tests alone proves a production deployment is secure.

### Reporting Security Vulnerabilities

Please do not publish sensitive security vulnerabilities in public issues.

Use GitHub's private vulnerability reporting feature if it is enabled for this repository, or contact the repository maintainer privately.

---

## Contributing

Contributions, bug reports, and feature requests are welcome.

1. Fork this repository.
2. Create a feature branch:

```bash
git checkout -b feature/your-feature-name
```

3. Make your changes.
4. Test your changes.
5. Commit:

```bash
git commit -m "Describe your changes"
```

6. Push your branch:

```bash
git push origin feature/your-feature-name
```

7. Open a Pull Request.

Please avoid including private credentials, real student records, or institute documents in pull requests.

---

## License

This project currently does not have a public open-source license attached.

Unless a license is added by the repository owner, all rights are reserved by the copyright holder. Public availability of this repository does not automatically grant permission to reuse, modify, or redistribute its code.

Contact the repository owner for permission to use or distribute this software.

---

## Maintainer

**Param Computers**

Repository: `param-admissions`

For questions, bug reports, and project discussions, use the repository's GitHub issue or contact options.