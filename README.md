# Machines Manager

This is a React and Vite machine journal application.

## Local development

```bash
npm install
npm run dev
```

## Deploy to Vercel

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Vercel, choose **Add New Project** and import the repository.
3. Use the `Vite` framework preset, `npm run build` as the build command, and `dist` as the output directory.
4. Add these Production environment variables:
	- `VITE_SUPABASE_URL`: your Supabase project URL
	- `VITE_SUPABASE_ANON_KEY`: your Supabase anon/public key
5. Deploy.

The included `vercel.json` keeps the React app working when a page is refreshed.

Use [.env.example](.env.example) as the environment variable template. Do not commit a real `.env` file or private keys.

## Supabase

The app expects these tables:

- `machines`
- `users`
- `machine_events`

Configure Row Level Security policies before exposing the app publicly. For production authentication, use Supabase Auth instead of storing real passwords in a public table.

## Scripts

```bash
npm test -- --run
npm run build
npm run preview
```

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
