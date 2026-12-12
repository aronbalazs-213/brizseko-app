const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });

const clean = (value, max = 300) => String(value ?? "").trim().slice(0, max);
const id = () => crypto.randomUUID();

function authorized(request, env) {
  const header = request.headers.get("authorization") || "";
  return Boolean(env.ADMIN_TOKEN) && header === `Bearer ${env.ADMIN_TOKEN}`;
}

async function admin(request, env, pathname) {
  if (!authorized(request, env)) return json({ error: "Nincs jogosultság." }, 401);

  if (request.method === "GET" && pathname === "/api/admin/products") {
    const { results } = await env.DB.prepare(
      "SELECT id, name, price_uah, stock, active FROM products ORDER BY name"
    ).all();
    return json({ products: results });
  }

  if (request.method === "GET" && pathname === "/api/admin/orders") {
    const { results } = await env.DB.prepare(
      "SELECT * FROM orders ORDER BY created_at DESC LIMIT 100"
    ).all();
    for (const order of results) {
      const items = await env.DB.prepare(
        "SELECT product_name, quantity, unit_price_uah FROM order_items WHERE order_id = ?"
      ).bind(order.id).all();
      order.items = items.results;
    }
    return json({ orders: results });
  }

  if (request.method === "PUT" && pathname.startsWith("/api/admin/products/")) {
    const productId = pathname.split("/").pop();
    let body;
    try { body = await request.json(); } catch { return json({ error: "Hibás adatok." }, 400); }
    const price = Number(body.price_uah);
    const stock = Number(body.stock);
    const active = body.active === false ? 0 : 1;
    if (!Number.isInteger(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      return json({ error: "Az ár és a készlet nemnegatív egész szám legyen." }, 400);
    }
    const result = await env.DB.prepare(
      "UPDATE products SET price_uah = ?, stock = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).bind(price, stock, active, productId).run();
    if (!result.meta.changes) return json({ error: "A termék nem található." }, 404);
    return json({ ok: true });
  }

  if (request.method === "PATCH" && pathname.startsWith("/api/admin/orders/")) {
    const orderId = pathname.split("/").pop();
    let body;
    try { body = await request.json(); } catch { return json({ error: "Hibás adatok." }, 400); }
    const allowed = ["Új", "Feldolgozás alatt", "Teljesítve", "Lemondva"];
    if (!allowed.includes(body.status)) return json({ error: "Ismeretlen rendelési állapot." }, 400);
    const result = await env.DB.prepare("UPDATE orders SET status = ? WHERE id = ?")
      .bind(body.status, orderId).run();
    if (!result.meta.changes) return json({ error: "A rendelés nem található." }, 404);
    return json({ ok: true });
  }

  return json({ error: "Nincs ilyen admin végpont." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path.startsWith("/api/admin/")) return await admin(request, env, path);

      if (request.method === "GET" && path === "/api/products") {
        const { results } = await env.DB.prepare(
          "SELECT id, name, price_uah FROM products WHERE active = 1 ORDER BY name"
        ).all();
        return json({ products: results });
      }

      if (request.method === "POST" && path === "/api/orders") {
        let body;
        try { body = await request.json(); } catch { return json({ error: "Hibás rendelési adatok." }, 400); }
        const customer = clean(body.customer_name, 100);
        const phone = clean(body.phone, 40);
        const address = clean(body.delivery_address, 300);
        const note = clean(body.note, 500);
        const requested = Array.isArray(body.items) ? body.items : [];
        if (!customer || !phone || !address || requested.length < 1 || requested.length > 20) {
          return json({ error: "Töltsd ki a nevet, telefonszámot, címet és válassz terméket." }, 400);
        }

        const items = [];
        let total = 0;
        for (const entry of requested) {
          const productId = clean(entry.id, 80);
          const quantity = Number(entry.quantity);
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            return json({ error: "Érvénytelen mennyiség." }, 400);
          }
          const product = await env.DB.prepare(
            "SELECT id, name, price_uah, stock FROM products WHERE id = ? AND active = 1"
          ).bind(productId).first();
          if (!product) return json({ error: "Egy kiválasztott termék már nem elérhető." }, 400);
          if (product.stock < quantity) return json({ error: `Nincs elegendő készlet ebből: ${product.name}.` }, 409);
          items.push({ ...product, quantity });
          total += product.price_uah * quantity;
        }

        const orderId = id();
        const statements = [
          env.DB.prepare(
            "INSERT INTO orders (id, customer_name, phone, delivery_address, note, total_uah) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(orderId, customer, phone, address, note, total),
          ...items.map(item => env.DB.prepare(
            "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?"
          ).bind(item.quantity, item.id, item.quantity)),
          ...items.map(item => env.DB.prepare(
            "INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_uah) VALUES (?, ?, ?, ?, ?)"
          ).bind(orderId, item.id, item.name, item.quantity, item.price_uah))
        ];
        await env.DB.batch(statements);
        return json({ ok: true, order_id: orderId, total_uah: total }, 201);
      }

      if (path.startsWith("/api/")) return json({ error: "Nincs ilyen végpont." }, 404);
      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({ error: "Szerverhiba. Próbáld újra később." }, 500);
    }
  }
};
