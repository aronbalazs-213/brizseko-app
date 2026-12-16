const BASE = "https://api.mozello.com/v1";

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra }
  });

const text = (value, max = 200) => String(value ?? "").trim().slice(0, max);

function tools() {
  return [
    {
      name: "mozello_list_products",
      description: "Read the Brizséko Mozello store products, prices, stock and visibility.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false }
    },
    {
      name: "mozello_update_product_price",
      description: "Change one Mozello product's price. Requires confirm=true after the user explicitly requested the exact change.",
      inputSchema: {
        type: "object",
        properties: {
          handle: { type: "string", minLength: 1, maxLength: 120 },
          price: { type: "number", minimum: 0 },
          confirm: { type: "boolean", description: "Must be true only after explicit user confirmation of this exact price change." }
        },
        required: ["handle", "price", "confirm"],
        additionalProperties: false
      }
    },
    {
      name: "mozello_update_product_stock",
      description: "Change one Mozello product's stock. Requires confirm=true after the user explicitly requested the exact change.",
      inputSchema: {
        type: "object",
        properties: {
          handle: { type: "string", minLength: 1, maxLength: 120 },
          stock: { type: "integer", minimum: 0 },
          confirm: { type: "boolean", description: "Must be true only after explicit user confirmation of this exact stock change." }
        },
        required: ["handle", "stock", "confirm"],
        additionalProperties: false
      }
    },
    {
      name: "mozello_list_orders",
      description: "Read recent Mozello orders. Returns only order number, date, payment status and total; buyer contact and address data are deliberately excluded.",
      inputSchema: {
        type: "object",
        properties: { limit: { type: "integer", minimum: 1, maximum: 20 } },
        additionalProperties: false
      }
    }
  ];
}

async function mozello(env, path, options = {}) {
  if (!env.MOZZELLO_API_KEY) throw new Error("A MOZELLO_API_KEY szerveroldali titok nincs beállítva.");
  const response = await fetch(BASE + path, {
    ...options,
    headers: {
      "Authorization": "ApiKey " + env.MOZZELLO_API_KEY,
      "Accept": "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error === true) {
    const message = text(data.error_message || data.message || ("Mozello API hiba: " + response.status), 300);
    throw new Error(message);
  }
  return data;
}

function result(content, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(content) }], ...(isError ? { isError: true } : {}) };
}

async function callTool(name, args, env) {
  if (name === "mozello_list_products") {
    const data = await mozello(env, "/store/products/?page_size=50");
    return result((data.products || []).map(p => ({
      handle: p.handle,
      title: p.title,
      price: p.price,
      sale_price: p.sale_price ?? null,
      stock: p.stock ?? null,
      sku: p.sku ?? null,
      visible: p.visible
    })));
  }

  if (name === "mozello_update_product_price" || name === "mozello_update_product_stock") {
    if (args.confirm !== true) throw new Error("A módosításhoz előbb kérj egyértelmű felhasználói jóváhagyást.");
    const handle = text(args.handle, 120);
    if (!handle || !/^[a-zA-Z0-9_-]+$/.test(handle)) throw new Error("Érvénytelen termékazonosító.");
    let product;
    if (name === "mozello_update_product_price") {
      const price = Number(args.price);
      if (!Number.isFinite(price) || price < 0 || price > 1000000) throw new Error("Érvénytelen ár.");
      product = { handle, price };
    } else {
      const stock = Number(args.stock);
      if (!Number.isInteger(stock) || stock < 0 || stock > 10000000) throw new Error("Érvénytelen készlet.");
      product = { handle, stock };
    }
    const data = await mozello(env, "/store/product/" + encodeURIComponent(handle) + "/", {
      method: "PUT",
      body: JSON.stringify({ product })
    });
    return result({ ok: true, handle, changed: name.endsWith("price") ? { price: product.price } : { stock: product.stock }, response: data });
  }

  if (name === "mozello_list_orders") {
    const limit = Math.max(1, Math.min(20, Number(args.limit) || 10));
    const data = await mozello(env, "/store/orders/?page_size=" + limit + "&desc=1");
    return result((data.orders || []).map(o => ({
      order_no: o.order_no || o.order_id,
      created_at: o.created_at || o.created,
      payment_status: o.payment_status,
      total: o.total,
      currency: o.currency
    })));
  }
  throw new Error("Ismeretlen eszköz.");
}

async function handleRpc(request, env) {
  const key = request.headers.get("x-brizseko-bridge-key") || "";
  if (!env.BRIDGE_ACCESS_KEY || key !== env.BRIDGE_ACCESS_KEY) {
    return json({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" }, id: null }, 401);
  }

  let body;
  try { body = await request.json(); } catch {
    return json({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null }, 400);
  }
  if (!body || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return json({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid Request" }, id: body?.id ?? null }, 400);
  }
  const id = body.id ?? null;
  if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
  if (body.method === "initialize") {
    return json({ jsonrpc: "2.0", id, result: {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "brizseko-mozello-bridge", version: "0.1.0" }
    }});
  }
  if (body.method === "ping") return json({ jsonrpc: "2.0", id, result: {} });
  if (body.method === "tools/list") return json({ jsonrpc: "2.0", id, result: { tools: tools() } });
  if (body.method === "tools/call") {
    try {
      const value = await callTool(text(body.params?.name, 100), body.params?.arguments || {}, env);
      return json({ jsonrpc: "2.0", id, result: value });
    } catch (error) {
      return json({ jsonrpc: "2.0", id, result: result({ error: text(error.message, 300) }, true) });
    }
  }
  if (id === null) return new Response(null, { status: 202 });
  return json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": "https://chatgpt.com",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, x-brizseko-bridge-key, mcp-session-id, mcp-protocol-version",
        "Access-Control-Max-Age": "86400"
      }});
    }
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "Brizséko Mozello Bridge" });
    if (url.pathname !== "/mcp" || request.method !== "POST") return json({ error: "Not found" }, 404);
    const response = await handleRpc(request, env);
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", "https://chatgpt.com");
    headers.set("Vary", "Origin");
    return new Response(response.body, { status: response.status, headers });
  }
};
