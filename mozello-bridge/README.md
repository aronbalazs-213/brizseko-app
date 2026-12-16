# Brizséko Mozello ↔ ChatGPT bridge

This is a separate Cloudflare Worker that exposes a small, authenticated MCP server for the Brizséko Mozello store. It does not change the existing shop Worker or the existing local D1 shop database.

## What it exposes to ChatGPT

- Read product names, handles, prices and stock.
- Change a product price, only with `confirm: true`.
- Change product stock, only with `confirm: true`.
- Read recent order number, date, payment state and total. Buyer names, phone numbers and addresses are deliberately not returned.

## Important

- The Mozello API secret and the bridge access key must be stored as Cloudflare Worker secrets. Never put either value in GitHub, source code, or a ChatGPT message.
- The bridge access key is a separate long random secret used by the ChatGPT MCP connection.
- The API calls use Mozello's documented base URL `https://api.mozello.com/v1/` and `Authorization: ApiKey ...` header.
- This worker is source code only until it is deployed and configured. It does not grant ChatGPT access to Mozello by itself.
- The Mozello account owner should verify the API feature is enabled on the current subscription and that API calls are authorized before use.

## Deploy

1. Create a separate Cloudflare Worker named `brizseko-mozello-bridge`.
2. Set its entry file to `worker.js` (or deploy this folder with Wrangler).
3. Add two Worker secrets using the Cloudflare dashboard or Wrangler secret prompt:
   - `MOZZELLO_API_KEY` — the Mozello API secret.
   - `BRIDGE_ACCESS_KEY` — a new, long, random secret created for this bridge.
4. Deploy the Worker.
5. Check `https://YOUR-WORKER.workers.dev/health`. It should return `{"ok":true,...}`.
6. The MCP endpoint is `https://YOUR-WORKER.workers.dev/mcp`.

## Connect it to ChatGPT

After deployment, create a private ChatGPT plugin with a remote MCP server using:
- transport: `streamable-http`
- URL: the exact deployed `/mcp` URL
- authentication: API key in custom header `X-Brizseko-Bridge-Key`

Do not create the ChatGPT plugin until the Worker is deployed and its exact URL is known.

## Test safely

First call `mozello_list_products`. Only after confirming the correct product handle and the exact new value should a price/stock update be run. Do not use this bridge to mark payments as received or to cancel customer orders automatically.
