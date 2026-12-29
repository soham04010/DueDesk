# DueDesk

**Client document & onboarding portals that run on Claude via MCP — with zero AI inside the app.**

Built for Volopay's Product & Tech (Founder's Office) assignment.

## What DueDesk does
1. **Claude does the thinking** (on the customer's own Claude plan): Paste a messy email, call transcript, or brief into Claude. It figures out every document/question/confirmation needed and calls DueDesk's remote MCP server.
2. **DueDesk does everything else** (zero AI, $0 inference cost): Stores the checklist, gives the firm an **Owner Edit & Review Dashboard**, gives the client a **private no-login portal link**, tracks `Pending → Submitted → Approved / Needs Fix`, generates copy-paste WhatsApp/Email follow-up reminders from pure templates, and keeps an activity audit log.

## Zero AI Guarantee
- No OpenAI, Anthropic, Gemini, or LLM SDKs anywhere in `package.json` or source code.
- No AI API keys in environment variables.
- Inference cost per customer: **$0.00**.

## Run locally
```bash
npm install
npm run dev
```
Open:
- Owner Dashboard: http://localhost:3000
- Connect to Claude (MCP setup): http://localhost:3000/connect
- Health check: http://localhost:3000/api/health
- Remote MCP endpoint: http://localhost:3000/api/mcp

When `DATABASE_URL` is unset, DueDesk persists data locally to `data/duedesk.json` with realistic sample portals pre-seeded.

## Deploy live in 5 minutes (Vercel + Free Neon Postgres)
1. Push this folder to a GitHub repo.
2. Import the repo into **Vercel**.
3. Create a free **Neon** Postgres database (via Vercel Storage tab or neon.tech) and set `DATABASE_URL` in Vercel Environment Variables.
4. *(Optional)* Set `NEXT_PUBLIC_APP_URL` to your production domain (otherwise DueDesk auto-detects it from request headers).
5. Deploy! DueDesk automatically creates tables and seeds 2 realistic sample portals on first request.

## Connect your live MCP endpoint to Claude
- **Claude.ai Connectors:** Settings → Connectors → Add custom connector → paste `https://<your-domain>/api/mcp`
- **Claude Desktop:** Add this to `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "duedesk": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://<your-domain>/api/mcp"]
    }
  }
}
```

## Verify MCP endpoint end-to-end
```bash
npm run test:mcp -- https://<your-domain>/api/mcp
```
