// 1. Definimos la estructura de la autenticación
interface OdooAuthData {
  uid: number;
  sid: string | null;
}

// 2. Inicializamos la variable con el tipo correcto o null
let cachedAuth: OdooAuthData | null = null;

export async function odooAuthenticate(): Promise<OdooAuthData> {
  // Si ya tenemos la sesión en caché, la devolvemos
  if (cachedAuth) {
    return cachedAuth;
  }

  const odooUrl = process.env.NEXT_PUBLIC_ODOO;
  const odooPassword = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

  if (!odooUrl || !odooPassword) {
    throw new Error("Faltan variables de entorno de Odoo (URL o Password)");
  }

  // Ajustamos la URL para el endpoint de autenticación

  const response = await fetch(odooUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      params: {
        db: "renasur_test",
        login: "usuario_api",
        password: odooPassword,
      },
    }),
  });

  const data = await response.json();

  if (data.error) {
    console.error("Detalle error Odoo:", data.error.data);
    throw new Error(data.error.data?.message || data.error.message);
  }

  // 3. Guardamos los datos tipados en la caché
  cachedAuth = {
    uid: data.result.uid,
    sid: response.headers.get("set-cookie"),
  };

  console.log("Nueva sesión de Odoo iniciada y guardada en caché.");
  return cachedAuth;
}
